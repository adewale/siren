"""Paired layout scratch experiment. Run from a Siren checkout on Linux."""
import argparse
import json
import math
import os
from pathlib import Path
import platform
import runpy
from statistics import median
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent
BASE = '42fc132bd07e0b8e615e43a883df088e4a91b6b3'
PACKED = 'b7d1d34e805eac7ecd4e8b82a372f8761b2b6bda'
rank = runpy.run_path(str(HERE.parent / 'rank-storage/measure.py'))
alloc, git, docs, digest = (rank[key] for key in ('alloc', 'git', 'docs', 'digest'))


def stage_sources(root, patch, stage):
    subprocess.run(['tar', '-xf', '-'], cwd=root, check=True,
                   input=git('archive', BASE, 'package.blood', 'src'))
    if stage == 'base':
        return
    # Other experiments were integrated around this commit. Only one
    # source file from it belongs in the comparison.
    packed = 'src/layout/layer_align.blood'
    (root / packed).write_bytes(git('show', PACKED + ':' + packed))
    if stage == 'packed':
        return
    subprocess.run(['git', 'apply', '-'], cwd=root, input=patch, check=True)
    if stage == 'fixed':
        # Identical fixed capacities, traversal and scope. Change only
        # scratch allocation sites to heap-backed vectors.
        for file in ('layer_align', 'layer_rank', 'layer_balance'):
            path = root / f'src/layout/{file}.blood'
            path.write_bytes(path.read_bytes().replace(b'std.slice.new<', b'Vec.filled<'))


def prepare(root, patch, stage):
    stage_sources(root, patch, stage)
    driver = git('show', BASE + ':evaluation/ports/resources/siren.blood.in')
    marker = b'    let times=Vec.new<str>()'
    if driver.count(marker) != 1:
        raise ValueError('Unexpected driver')
    (root / 'main.blood').write_bytes(driver.replace(marker, alloc['COUNTERS'] + marker))
    subprocess.run(['blood', 'build', 'siren.main', '--release', '-o', 'render'],
                   cwd=root, check=True, stdout=subprocess.DEVNULL)
    subprocess.run(['strip', 'render'], cwd=root, check=True)
    return root / 'render'


def compare(temp, version):
    patch = (HERE / 'trial.diff').read_bytes()
    pele, data = rank['batches']()
    if json.loads(git('show', BASE + ':upstream.lock'))['commit'] != pele:
        raise ValueError('Pele pin changed')
    flows = [rank['frame'](source) for family, _, source in alloc['inputs'](json.loads(git('show', BASE + ':upstream.lock')))
             if family == 'flowchart']
    if len(flows) != 114:
        raise ValueError('Unexpected flowchart corpus')
    data['flowchart'] = (len(flows), b''.join(flows))
    result = dict(base=BASE, packed=PACKED, blood=version, pele=pele, now_ms=1768478400000,
                  patch_sha256=digest(patch), warmups=3, repeats=7, seed=docs['SEED'],
                  arch=platform.machine(), kernel=platform.release(), stages={}, batches={})
    peak = temp / 'peak'
    subprocess.run(['cc', '-O2', HERE.parent / 'ports/resources/peak.c', '-o', peak], check=True)
    workers = {}
    refs = {}
    for name in ('base', 'packed', 'fixed', 'arena'):
        root = temp / name
        root.mkdir()
        workers[name] = worker = prepare(root, patch, name)
        stage = dict(binary_sha256=digest(worker.read_bytes()), binary_bytes=worker.stat().st_size)
        result['stages'][name] = stage
        for key, (count, source) in data.items():
            framed, stage[key] = alloc['probe'](worker, source, count, refs.get(key))
            if key not in refs:
                refs[key] = framed
                result['batches'][key] = dict(count=count, framed_input_sha256=digest(source),
                                              framed_output_sha256=digest(framed))
    # Keep process startup, allocation counters and SVG verification outside
    # the clock. The same input order goes to each member of every pair.
    for key, (_, source) in data.items():
        rounds = result['batches'][key]['rounds'] = []
        for i in range(16):
            order = list(workers)
            shift = (i // 2) % len(order)
            order = order[shift:] + order[:shift]
            if i % 2:
                order.reverse()
            rounds.append({name: docs['sample'](peak, [workers[name]], source,
                           result['stages'][name][key]['svg_bytes']) for name in order})
        for name in workers:
            result['stages'][name][key].update(
                median_ms=median(median(r[name]['timesMs']) for r in rounds),
                peak_kib=median(r[name]['peakKiB'] for r in rounds))
    return result


def inspect(result):
    """Check the paired order, raw observations, medians and byte counts."""
    names = ['base', 'packed', 'fixed', 'arena']
    assert result['base'] == BASE and result['packed'] == PACKED
    assert result['patch_sha256'] == digest((HERE / 'trial.diff').read_bytes())
    assert list(result['stages']) == names
    assert result['warmups'] == 3 and result['repeats'] == 7
    counts = {'docs': 522, 'shared': 247, 'flowchart': 114}
    assert {k: v['count'] for k, v in result['batches'].items()} == counts
    for key, batch in result['batches'].items():
        rounds = batch['rounds']
        assert len(rounds) == 16
        assert len({v[key]['svg_bytes'] for v in result['stages'].values()}) == 1
        for i, row in enumerate(rounds):
            shift = i // 2 % 4
            order = names[shift:] + names[:shift]
            assert list(row) == (order[::-1] if i % 2 else order)
            for process in row.values():
                assert len(process['timesMs']) == 7 and process['peakKiB'] > 0
                assert all(math.isfinite(v) and v > 0 for v in process['timesMs'])
        for name in names:
            measured = result['stages'][name][key]
            assert measured['median_ms'] == median(median(r[name]['timesMs']) for r in rounds)
            assert measured['peak_kib'] == median(r[name]['peakKiB'] for r in rounds)
        for x, y in [('packed', 'base'), ('arena', 'fixed')]:
            wins = sum(median(r[x]['timesMs']) < median(r[y]['timesMs']) for r in rounds)
            print(f'{key}: {x} faster than {y} in {wins}/{len(rounds)} rounds')


def deterministic(report):
    for batch in report['batches'].values():
        del batch['rounds']
    for stage in report['stages'].values():
        del stage['binary_sha256'], stage['binary_bytes']
        for batch in stage.values():
            del batch['median_ms'], batch['peak_kib']
    del report['kernel']
    return report


def web(temp):
    data = json.loads((HERE / 'results.json').read_bytes())
    patch = (HERE / 'trial.diff').read_bytes()
    _, groups = rank['batches']()
    _, sources = groups['docs']
    docs_record = data['batches']['docs']
    if digest(patch) != data['patch_sha256'] or digest(sources) != docs_record['framed_input_sha256']:
        raise ValueError('Mismatched web inputs')
    report = {}
    target = 'tools/web-target.mjs'
    for stage in data['stages']:
        root = temp / stage
        root.mkdir()
        stage_sources(root, patch, stage)
        out = root / 'dist'
        out.mkdir()
        (root / 'web-target.mjs').write_bytes(git('show', BASE + ':' + target))
        subprocess.run(['node', 'web-target.mjs'], cwd=root, check=True,
                       stdout=subprocess.DEVNULL)
        wasm = out / 'siren-web.wasm'
        results = subprocess.check_output(['node', HERE / 'web.mjs', wasm], input=sources)
        row = report[stage] = json.loads(results)
        if row['outputs'] != [docs_record['framed_output_sha256']] * 3:
            raise ValueError('Mismatched raw WASM SVGs')
    return report


def tests(root):
    stage_sources(root, (HERE / 'trial.diff').read_bytes(), 'arena')
    subprocess.run(['blood', 'check'], cwd=root, check=True)
    subprocess.run(['blood', 'test', '--engine', 'native', '--seeds', '100',
                    '-k', 'packed alignment', '-k', 'rank scratch', '-k', 'balance keeps',
                    '-k', 'rank incidence', '-k', 'layer medians'], cwd=root, check=True)
    # Reproduce the model's negative control on a private copy only.
    path = root / 'src/layout/layer_align.blood'
    src = path.read_text()
    correct = 'let tail=blocks[keep].tail'
    if src.count(correct) != 1:
        raise ValueError('Alignment mutation anchor changed')
    path.write_text(src.replace(correct, 'let tail=keep'))
    mutant = subprocess.run(['blood', 'test', '--engine', 'native', '--seeds', '0:1',
                             '-k', 'packed alignment'], cwd=root, capture_output=True, text=True)
    error = mutant.stdout + mutant.stderr
    if mutant.returncode != 1 or 'assert failed in siren:siren.packed alignment' not in error:
        raise ValueError('Broken list append did not fail the expected property: ' + error[:500])
    print('The native alignment property caught the head-for-tail mutation at seed zero.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--web', action='store_true', help='verify raw web memory and bytes')
    parser.add_argument('--test', action='store_true', help='check the trial and run native properties')
    parser.add_argument('--report', action='store_true', help='inspect stored timings without rebuilding')
    args = parser.parse_args()
    if not __debug__:
        parser.error('Use Python without -O')
    if args.report:
        return inspect(json.loads((HERE / 'results.json').read_bytes()))
    version = subprocess.check_output(['blood', '--version'], text=True).strip()
    if not version.startswith('blood 0.0.30 '):
        parser.error('Use Blood 0.0.30')
    os.environ['TZ'] = 'UTC'
    with tempfile.TemporaryDirectory() as folder:
        if args.test:
            return tests(Path(folder))
        if args.web:
            result = web(Path(folder))
            if args.check:
                expected = json.loads((HERE / 'web.json').read_bytes())
                if result != expected:
                    raise SystemExit('Raw web module or linear memory fingerprint changed.')
                print('All four web modules match the recorded SVGs and memory sizes.')
            else:
                print(json.dumps(result, indent=2))
            return
        result = compare(Path(folder), version)
    if not args.check:
        print(json.dumps(result, indent=2))
        return
    reference = json.loads((HERE / 'results.json').read_bytes())
    inspect(reference)
    if deterministic(result) != deterministic(reference):
        raise SystemExit('Build identity, corpus, SVGs or allocation counters changed.')
    print('All four workers match the recorded native corpus, SVGs and allocation counters.')


if __name__ == '__main__':
    main()
