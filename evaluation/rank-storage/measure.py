"""Rebuild the native layout allocation probe. See README.md."""
import argparse
import json
import os
from pathlib import Path
import runpy
import shutil
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent
alloc = runpy.run_path(str(HERE.parent / 'output-allocations/measure.py'))
docs = runpy.run_path(str(HERE.parent / 'ports/resources/measure.py'))
git, digest, frame = (alloc[k] for k in ('git', 'digest', 'frame'))
BASE = 'f05265968e3b30c4fc766b4b7f81b41e34c55658'
REUSE = '25fd8c8aebad40f5cc4e609b9934e2c4c1faed8a'


def batches():
    pin = json.loads(git('show', BASE + ':upstream.lock'))
    rows = {f'{k}-{i}-{digest(s)[:12]}': s for k, i, s in alloc['inputs'](pin)}
    ids = json.loads(git('show', BASE + ':docs/data/performance/resources-all.json'))['ids']
    shared = docs['shuffled'](ids, docs['SEED'])
    if len(rows) != 522 or len(set(shared)) != 247 or len(shared) != 247:
        raise ValueError('Unexpected corpus size')
    return pin['commit'], {'docs': (len(rows), b''.join(map(frame, rows.values()))),
                           'shared': (len(shared), b''.join(frame(rows[k]) for k in shared))}


def measure(version, build):
    pele, data = batches()
    result = {'blood': version, 'pele': pele, 'now_ms': 1768478400000,
              'seed': docs['SEED'], 'batches': {}, 'stages': {}}
    reference = {}
    with tempfile.TemporaryDirectory() as temp:
        for name, rev in [('base', BASE), ('reuse', REUSE)]:
            root = Path(temp) / name
            root.mkdir()
            archive = git('archive', rev, 'package.blood', 'src')
            subprocess.run(['tar', '-xf', '-'], cwd=root, input=archive, check=True)
            driver = git('show', BASE + ':evaluation/ports/resources/siren.blood.in')
            marker = b'    let times=Vec.new<str>()'
            if driver.count(marker) != 1:
                raise ValueError('Unexpected driver')
            (root / 'main.blood').write_bytes(driver.replace(marker, alloc['COUNTERS'] + marker))
            worker = build(root, name)
            stage = {'commit': rev, 'binary_sha256': digest(worker.read_bytes())}
            result['stages'][name] = stage
            for key, (count, source) in data.items():
                framed, stage[key] = alloc['probe'](worker, source, count, reference.get(key))
                if key not in reference:
                    reference[key] = framed
                    result['batches'][key] = {'count': count, 'framed_input_sha256': digest(source),
                                              'framed_output_sha256': digest(framed)}
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    compiler = shutil.which('blood')
    if not compiler:
        parser.error('Install Blood 0.0.30 on PATH')
    version = subprocess.check_output([compiler, '--version'], text=True).strip()
    if not version.startswith('blood 0.0.30 '):
        parser.error('Use Blood 0.0.30')

    def build(root, name):
        subprocess.run([compiler, 'build', 'siren.main', '-o', name], cwd=root, check=True,
                       stdout=subprocess.DEVNULL)
        return root / name

    os.environ['TZ'] = 'UTC'
    actual = measure(version, build)
    if not args.check:
        print(json.dumps(actual, indent=2))
        return
    expected = json.loads((HERE / 'results.json').read_bytes())
    for record in expected, actual:
        for stage in record['stages'].values():
            del stage['binary_sha256']
    if actual != expected:
        raise SystemExit('Recorded inputs, outputs, compiler or counters differ.')
    print('Both stages match the recorded corpus, SVGs and allocation counters.')


if __name__ == '__main__':
    main()
