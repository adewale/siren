"""Persistent native Blood and Node WebAssembly renderers without document reuse.

Run after npm run build on Linux with Blood, cc and Node in PATH. Supply PELE
or use the default pinned checkout. From the repository root:

    TZ=UTC python3 -B evaluation/uncached.py --out dist/uncached.json
    python3 -B evaluation/uncached.py --check dist/uncached.json

--verify-only builds and checks the same workers without timing anything.
All arms receive the same 522 distinct UTF-8 documents and fixed clock. Each
fresh process runs one renderer through three warm-up and seven timed passes
over its permutation. We verify every SVG digest separately before timing.
Timed passes consume UTF-8 output bytes and check the aggregate length.
Process creation, input decoding, module initialization and result transport
are outside the timer. Peak RSS covers the whole process, including setup.
The separate single-document wall clock starts before spawning the child
and stops on exit. It includes setup, input, first render, output and
shutdown. Verification has already read the files, so disk caches are warm.
Native calls render_at directly. Node includes public validation, JS/Wasm
transfer and the render result object. Compare these boundaries separately.
"""
import argparse
import json
import math
import os
import platform
import subprocess
import tempfile
import time
from pathlib import Path
from statistics import median

from ports.resources.measure import (DATA, HERE, NOW, NUMBER, SEED, canonical, digest,
    exact_hash, framed, load, measure_panel, payload_info, shuffled, verified_outputs)

PIN = load(DATA/'boost/native.json')
LOCK = load(Path('upstream.lock'))
NODE = Path(__file__).with_name('uncached-worker.mjs')
ASSETS = {'embedded': [Path('dist/index.js')],
          'external': [Path('dist/node.js'), Path('dist/siren-web.wasm')]}
ARMS = ['native', *ASSETS]
# Fixed agentflow-0 result in the reviewed 522-document panel.
FIRST_SVG = 'fce5770e06421aa4380f5af4604d91004c95666b20c73fd707496270b17070a7'


def command(*args):
    return subprocess.check_output(args, text=True).strip()


def inputs():
    # Also bind the actual framed bytes so an edited file or an extra
    # fixture cannot silently change the workload under the pinned commit.
    assert LOCK['commit'] == PIN['reference']
    pele = Path(os.environ.get('PELE') or '.cache/pele-'+LOCK['commit'])
    assert command('git', '-C', pele, 'rev-parse', 'HEAD') == LOCK['commit']
    docs = {}
    for file in sorted((pele/'tests/corpus').glob('*-docs.json')):
        for i, text in enumerate(load(file)):
            data = text.encode()
            sha = digest(data)
            key = f'{file.name.removesuffix("-docs.json")}-{i}-{sha[:12]}'
            docs[key] = (key, sha, data)
    assert list(docs) == list(load(Path('tests/coverage.json')))
    assert len(docs) == len({d[1] for d in docs.values()}) == 522
    assert digest(framed(docs, docs)) == PIN['allocationInputs']['522']
    return docs


def build(stage, revision):
    archive = subprocess.check_output(['git', 'archive', revision, 'src', 'package.blood'])
    subprocess.run(['tar', '-xf', '-'], cwd=stage, input=archive, check=True)
    entry = (HERE/'siren.blood.in').read_bytes()
    assert digest(entry) == PIN['workerSha256']
    (stage/'main.blood').write_bytes(entry)
    subprocess.run(['blood', 'build', 'siren.main', '--release', '-o', 'worker'], cwd=stage, check=True)
    subprocess.run(['cc', '-O2', HERE/'peak.c', '-o', stage/'peak'], check=True)
    return stage/'worker'


def fingerprint():
    scripts = [Path(__file__), NODE, HERE/'siren.blood.in', HERE/'peak.c', HERE/'measure.py']
    return {p.name: digest(p.read_bytes()) for p in scripts}


def verify(programs, docs, meta):
    for name, program in programs.items():
        size, hashes = verified_outputs(program, docs, list(docs))
        result = digest(canonical(hashes))
        assert result == PIN['outputHashes']['522'], f'{name}: unreviewed SVGs ({result})'
        assert hashes[0] == FIRST_SVG
        meta[name].update(svgBytes=size, outputHashes=result)
        print(name, len(hashes), 'verified SVGs,', size, 'bytes')


def startup(programs, docs, rounds):
    # Use a fixed first document in all processes. The native --verify
    # entrypoint emits exactly the same frame shape as the JS worker.
    key = next(iter(docs))
    payload = framed(docs, [key])
    values = {k: [] for k in programs}
    for row in rounds:
        for name in row['order']:
            cmd = [*programs[name], '--verify']
            start = time.perf_counter_ns()
            out = subprocess.check_output(cmd, input=payload, timeout=120)
            elapsed = (time.perf_counter_ns()-start)/1e6
            assert NUMBER.unpack_from(out)[0] == len(out)-4 and digest(out[4:]) == FIRST_SVG
            values[name].append(elapsed)
    return dict(id=key, svgSha256=FIRST_SVG, processMs=values,
                medianMs={k: median(times) for k, times in values.items()})


def compare(stage, docs, verify_only):
    revision = command('git', 'rev-parse', 'HEAD')
    driver = fingerprint()
    native = build(stage, revision)
    logs = {k: stage/(k+'.jsonl') for k in ASSETS}
    programs = {'native': [native], **{k: ['node', NODE, v[0], logs[k]] for k, v in ASSETS.items()}}
    files = {'native': [native], **ASSETS}

    def snapshot(k):
        return payload_info(files[k], 'Blood' if k == 'native' else 'Node')

    meta = {k: snapshot(k) for k in programs}
    verify(programs, docs, meta)
    if verify_only:
        return
    rounds = measure_panel(programs, meta, docs, list(docs), stage/'peak', paired=True)
    for k, log in logs.items():
        counters = log.read_text().splitlines()
        assert len(counters) == len(rounds)
        for row, line in zip(rounds, counters):
            row['samples'][k]['cache'] = json.loads(line)
    single = startup(programs, docs, rounds)
    for k in programs:
        assert meta[k]['files'] == snapshot(k)['files'], f'{k} changed during measurement'
    assert driver == fingerprint(), 'The harness changed during measurement'
    return dict(revision=revision, reference=LOCK['commit'], clockMs=NOW, documents=len(docs),
        inputSha256=PIN['allocationInputs']['522'], driver=driver, batches=7, warmups=3,
        host=f'{platform.system()} {platform.release()} {platform.machine()}',
        python=platform.python_version(), node=command('node', '--version'),
        clang=command('clang', '--version').splitlines()[0],
        blood=command('blood', '--version').splitlines()[0], nativeFlags=['--release'],
        engines=meta, rounds=rounds, single=single)


def check(data, docs):
    assert data['driver'] == fingerprint()
    assert data['reference'] == PIN['reference'] and data['clockMs'] == NOW
    assert data['documents'] == 522 and data['inputSha256'] == PIN['allocationInputs']['522']
    assert data['warmups'] == 3 and data['batches'] == 7 and data['nativeFlags'] == ['--release']
    assert list(data['engines']) == ARMS and len(data['rounds']) == 8
    for r, row in enumerate(data['rounds']):
        order = shuffled(ARMS, 2*SEED+r//2)
        assert row['order'] == (order[::-1] if r%2 else order)
        assert row['seed'] == SEED+r and list(row['samples']) == row['order']
        assert row['inputSha256'] == digest(framed(docs, shuffled(list(docs), SEED+r)))
    single = data['single']
    assert single['id'] == next(iter(docs)) and single['svgSha256'] == FIRST_SVG
    assert set(single['processMs']) == set(single['medianMs']) == set(ARMS)
    for name, meta in data['engines'].items():
        cold = single['processMs'][name]
        assert len(cold) == 8 and all(x > 0 and math.isfinite(x) for x in cold)
        assert median(cold) == single['medianMs'][name]
        assert meta['outputHashes'] == PIN['outputHashes']['522'] and meta['svgBytes'] == PIN['allocations']['doc']['522']['svgBytes']
        assert meta['runtime'] == ('Blood' if name == 'native' else 'Node')
        assert [f['file'] for f in meta['files']] == [p.name for p in ASSETS.get(name, [Path('worker')])]
        assert all(exact_hash(f['sha256']) for f in meta['files'])
        for field in ('bytes', 'gzip9'):
            assert meta[field] == sum(f[field] for f in meta['files'])
        samples = [r['samples'][name] for r in data['rounds']]
        for sample in samples:
            if name in ASSETS:
                cache = sample['cache']
                assert cache['enabled'] is False and cache['bypasses'] == 522*10
                assert cache['entries'] == cache['bytes'] == cache['hits'] == cache['misses'] == 0
            assert len(sample['timesMs']) == 7 and sample['peakKiB'] > 0
            assert all(x > 0 and math.isfinite(x) for x in sample['timesMs'])
        times = [median(s['timesMs']) for s in samples]
        assert median(times) == meta['medianMs'] and [min(times), max(times)] == meta['rangeMs']
        assert median(s['peakKiB'] for s in samples) == meta['peakKiB']


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    mode = cli.add_mutually_exclusive_group(required=True)
    mode.add_argument('--check', type=Path)
    mode.add_argument('--out', type=Path)
    mode.add_argument('--verify-only', action='store_true')
    args = cli.parse_args()
    if not __debug__:
        cli.error('Run without -O')
    documents = inputs()
    if args.check:
        check(load(args.check), documents)
        print('Verified pinned inputs, output digests, schedules and summaries.')
    else:
        if platform.system() != 'Linux' or os.environ.get('TZ') != 'UTC':
            cli.error('Use TZ=UTC on Linux')
        with tempfile.TemporaryDirectory() as stage:
            result = compare(Path(stage).resolve(), documents, args.verify_only)
        if args.out:
            check(result, documents)
            args.out.write_bytes(canonical(result))
