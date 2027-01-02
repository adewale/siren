"""Reproduce the direct SVG writer and size-optimized native worker comparison.

From the Siren root, check the archive without building or timing anything:
    python3 -B evaluation/native-boost.py --check
Add --pele /path/to/pinned/pele to verify every input and shuffle. To rerun:
    TZ=UTC python3 -B evaluation/native-boost.py --pele "$PELE" --out /tmp/native.json

Use a full Git checkout, Linux x86-64, Python 3.12, tar, strip, cc, Blood
0.0.30 and Clang 19. The old worker was also stripped explicitly. Keep it
and the old --opt s control in the rotation to preserve the recorded order.
The two allocation workers use the compiler defaults and only count a
single render pass per batch. Cumulative heap bytes are distinct from the
timed workers' process peaks (Linux wait4 ru_maxrss in KiB).
"""
import argparse
import json
import math
import os
import platform
import runpy
import subprocess
import tempfile
from pathlib import Path
from statistics import median

from ports.resources.measure import (DATA, HERE, NOW, SEED, canonical, digest,
    exact_hash, framed, load, measure_panel, payload_info, shuffled, verified_outputs)

ARCHIVE = DATA/'boost/native.json'
PIN = load(DATA/'resources-all.json')
BASE = '3e464065666b92ffcfdc476757422762369e6061'
DOC = '454e7d6fd8fab37b93238d4de1950981b4375c0e'
ARMS = dict(prior='35b6d48544a2497739641a7cceec4fb613b715fa',
            base=BASE, doc=DOC, small=BASE, docsmall=DOC)
FLAGS = {k: ['--release'] + (['--opt', 's'] if k.endswith('small') else []) for k in ARMS}
COUNTS = ('svgBytes', 'heapAllocs', 'heapBytes', 'bufferCopies')
WORKER = (HERE/'siren.blood.in').read_bytes()
HOOK = b'    let times=Vec.new<str>()'
COUNTERS = runpy.run_path('evaluation/output-allocations/measure.py')['COUNTERS']
COUNTER = WORKER.replace(HOOK, COUNTERS + HOOK)
OUTPUTS = {'247': PIN['engines']['Blood']['outputHashes'],
           '522': 'f71fb25147f95f48ad85167d0ecc0f05514e9fd900c55d752846997bb836f9b0'}


def inputs(pele):
    docs = {}
    for path in sorted((pele/'tests/corpus').glob('*-docs.json')):
        for i, text in enumerate(load(path)):
            raw = text.encode()
            key = f'{path.name.removesuffix("-docs.json")}-{i}-{digest(raw)[:12]}'
            docs[key] = (key, digest(raw), raw)
    assert len(docs) == 522 and len(set(PIN['ids'])) == 247
    return docs


def batches(docs):
    return {'247': framed(docs, shuffled(PIN['ids'], SEED)), '522': framed(docs, list(docs))}


def check(data, docs=None):
    assert WORKER.count(HOOK) == 1
    assert data['revisions'] == ARMS and data['flags'] == FLAGS
    assert data['reference'] == PIN['reference'] and data['clockMs'] == NOW
    assert data['warmups'] == 3 and data['batches'] == 7
    assert data['workerSha256'] == digest(WORKER) and data['counterSha256'] == digest(COUNTER)
    assert data['outputHashes'] == OUTPUTS
    assert set(data['meta']) == set(ARMS) and len(data['rounds']) == 8
    for i, row in enumerate(data['rounds']):
        order = shuffled(list(ARMS), 2*SEED+i//2)
        assert row['order'] == (order[::-1] if i % 2 else order)
        assert row['seed'] == SEED+i and set(row['samples']) == set(ARMS)
        assert row['inputSha256'] == PIN['rounds'][i]['inputSha256']
        if docs:
            assert row['inputSha256'] == digest(framed(docs, shuffled(PIN['ids'], SEED+i)))
    for name, meta in data['meta'].items():
        samples = [r['samples'][name] for r in data['rounds']]
        for sample in samples:
            assert len(sample['timesMs']) == 7 and sample['peakKiB'] > 0
            assert all(x > 0 and math.isfinite(x) for x in sample['timesMs'])
        times = [median(s['timesMs']) for s in samples]
        assert median(times) == meta['medianMs'] and [min(times), max(times)] == meta['rangeMs']
        assert median(s['peakKiB'] for s in samples) == meta['peakKiB']
        assert meta['svgBytes'] == PIN['engines']['Blood']['svgBytes']
        file, = meta['files']
        assert exact_hash(file['sha256'])
        assert 0 < file['gzip9'] == meta['gzip9'] <= file['bytes'] == meta['bytes']
    assert data['allocationInputs']['247'] == data['rounds'][0]['inputSha256']
    if docs:
        assert data['allocationInputs'] == {k: digest(v) for k, v in batches(docs).items()}
    for name in ('base', 'doc'):
        for batch, size in [('247', 635712), ('522', 1764620)]:
            counts = data['allocations'][name][batch]
            assert counts['svgBytes'] == size and set(counts) == set(COUNTS)
            assert all(type(n) is int and n >= 0 for n in counts.values())


def run(root, docs):
    peak = root/'peak'
    subprocess.run(['cc', '-O2', HERE/'peak.c', '-o', peak], check=True)
    programs, meta, allocations = {}, {}, {}
    payloads = batches(docs)
    for name, revision in ARMS.items():
        stage = root/name
        stage.mkdir()
        archive = subprocess.check_output(['git', 'archive', revision, 'src', 'package.blood'])
        subprocess.run(['tar', '-xf', '-'], input=archive, cwd=stage, check=True)
        (stage/'main.blood').write_bytes(WORKER)
        program = programs[name] = [stage/'worker']
        subprocess.run(['blood', 'build', 'siren.main', *FLAGS[name], '-o', 'worker'], cwd=stage, check=True)
        if name == 'prior':
            subprocess.run(['strip', *program], check=True)
        meta[name] = payload_info(program, 'native')
        for batch, ids in [('247', PIN['ids']), ('522', list(docs))]:
            total, hashes = verified_outputs(program, docs, ids)
            assert digest(canonical(hashes)) == OUTPUTS[batch], (name, batch)
            if batch == '247':
                meta[name]['svgBytes'] = total
        if name in ('base', 'doc'):
            (stage/'main.blood').write_bytes(COUNTER)
            subprocess.run(['blood', 'build', 'siren.main', '-o', 'counter'], cwd=stage, check=True)
            counts = allocations[name] = {}
            for batch, payload in payloads.items():
                raw = subprocess.check_output([stage/'counter', '--alloc'], input=payload, timeout=120)
                counts[batch] = dict(zip(COUNTS, map(int, raw.split()), strict=True))
    rounds = measure_panel(programs, meta, docs, PIN['ids'], peak, paired=True)
    return report(meta, rounds, allocations, payloads)


def report(meta, rounds, allocations, payloads):
    def version(cmd):
        return subprocess.check_output([cmd, '--version'], text=True).splitlines()[0]
    cpu = next((x.split(':', 1)[1].strip() for x in Path('/proc/cpuinfo').read_text().splitlines()
                if x.startswith('model name')), platform.machine())
    return dict(reference=PIN['reference'], clockMs=NOW, warmups=3, batches=7,
        cpu=cpu, host=f'{platform.system()} {platform.release()} {platform.machine()}',
        python=platform.python_version(), blood=version('blood'), clang=version('clang'), cc=version('cc'),
        revisions=ARMS, flags=FLAGS, workerSha256=digest(WORKER), counterSha256=digest(COUNTER),
        outputHashes=OUTPUTS, allocationInputs={k: digest(v) for k, v in payloads.items()},
        allocations=allocations, meta=meta, rounds=rounds)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    cli.add_argument('--pele', type=Path)
    mode = cli.add_mutually_exclusive_group(required=True)
    mode.add_argument('--check', type=Path, nargs='?', const=ARCHIVE)
    mode.add_argument('--out', type=Path)
    args = cli.parse_args()
    if not __debug__:
        cli.error('Run without -O')
    docs = inputs(args.pele) if args.pele else None
    if args.check:
        check(load(args.check), docs)
        print('Checked eight rounds and two allocation batches.')
    else:
        if not docs or platform.system() != 'Linux' or os.environ.get('TZ') != 'UTC':
            cli.error('Use --pele with TZ=UTC on Linux')
        with tempfile.TemporaryDirectory() as temp:
            data = run(Path(temp), docs)
        check(data, docs)
        args.out.write_text(json.dumps(data, indent=2)+'\n')
