"""Zebra's native public render vs opt-in RenderCache, using the uncached.py deck.

Linux from the Siren root, with PELE, TZ=UTC, rustc and cc configured.
Reuse the build directory from evaluation/ports/resources/rust/zebra.sh.
For a new build, run that script once in an empty directory:
    export SIREN="$PWD" Z="$(mktemp -d)"
    (cd "$Z" && bash "$SIREN/evaluation/ports/resources/rust/zebra.sh")
Then run:
    python3 -B evaluation/zebra-cache.py --zebra "$Z" --verify-only
    python3 -B evaluation/zebra-cache.py --zebra "$Z" --out dist/zebra-cache.json
    python3 -B evaluation/zebra-cache.py --check dist/zebra-cache.json

The library implements separate LRUs for parses and complete results. Each
gets 1,024 slots and an 8 MiB nominal budget. It charges keys and finished
SVG bytes, excluding parsed object storage. The Arc returned by the cache
permits immutable sharing. No JS serialization or owned SVG copy is timed.
The clock shim freezes wall time and leaves Rust's monotonic timer alone.
"""
import argparse
import math
import os
import platform
import subprocess
import tempfile
from pathlib import Path
from statistics import median

from uncached import (HERE, LOCK, NOW, PIN, SEED, canonical, command, digest,
    exact_hash, framed, inputs, load, measure_panel, payload_info, shuffled, verified_outputs)

REV = 'a003fd7b6a2b03b84546fd2296f7d53e6ad407c3'
ARCHIVE = 'c56e3518fad9057033654fff69ece591974398f6d3a071cc9f5eeacb5ac14eab'
# Canonical SHA-256 of the first 522 SVG hashes in the verified Zebra
# extension replay. All 522 agreed with the original Pele oracle.
OUTPUT = '1235860eb4d39a5f8a60f10dd3c686c7932ae488b2bfd648c571ff47b73f350e'
WORKER = Path(__file__).with_suffix('.rs')
CLOCK = HERE.parent/'extra-clock.c'
ARMS = ['direct', 'cached']
FIELDS = ['parseHits', 'parseMisses', 'renderHits', 'renderMisses', 'uncacheable']


def driver():
    return {f.name: digest(f.read_bytes()) for f in
            [Path(__file__), WORKER, CLOCK, HERE/'peak.c', HERE/'measure.py', WORKER.with_name('uncached.py')]}


def run(root, stage, docs, verify_only):
    archive = root/'zebra.tgz'
    if not archive.exists():
        archive = root/'entropysniper-app.tgz'
    assert digest(archive.read_bytes()) == ARCHIVE
    target = root/'target/release'
    lib = target/'libzebra_mermaid.rlib'
    assert 'zebra-mermaid-'+REV+'/crates/zebra-mermaid/src/cache.rs' in lib.with_suffix('.d').read_text()
    library = digest(lib.read_bytes())
    scripts = driver()
    binary = stage/'zebra-cache'
    log = stage/'counts'
    subprocess.run(['cc', '-O2', '-c', CLOCK, '-o', stage/'clock.o'], check=True)
    subprocess.run(['cc', '-O2', HERE/'peak.c', '-o', stage/'peak'], check=True)
    subprocess.run(['rustc', '--edition=2021', '-Copt-level=3', '-Cpanic=abort', '-Cstrip=symbols',
        '-L', f'dependency={target}/deps', '--extern', f'zebra_mermaid={lib}',
        f'-Clink-arg={stage}/clock.o', '-Clink-arg=-Wl,--wrap=clock_gettime', WORKER, '-o', binary], check=True)
    programs = {arm: [binary, arm, log] for arm in ARMS}
    meta = {}
    for arm, cmd in programs.items():
        total, hashes = verified_outputs(cmd, docs, list(docs))
        assert digest(canonical(hashes)) == OUTPUT
        meta[arm] = dict(svgBytes=total, outputHashes=OUTPUT)
        print(arm, 'verified', len(hashes), 'drawings,', total, 'bytes')
    if verify_only:
        return
    payload = payload_info([binary], 'native')
    for arm in ARMS:
        meta[arm]['gzip9'] = payload['gzip9']
    rounds = measure_panel(programs, meta, docs, list(docs), stage/'peak', paired=True)
    for row, line in zip(rounds, log.read_text().splitlines(), strict=True):
        row['samples']['cached']['cache'] = dict(zip(FIELDS, map(int, line.split()), strict=True))
    assert scripts == driver() and library == digest(lib.read_bytes())
    return dict(reference=LOCK['commit'], zebra=REV, archiveSha256=ARCHIVE, librarySha256=library,
        driver=scripts, compiler=command('rustc', '-V'), worker=payload,
        clockMs=NOW, entriesPerLayer=1024, bytesPerLayer=8<<20, documents=len(docs),
        inputSha256=PIN['allocationInputs']['522'], warmups=3, batches=7, engines=meta, rounds=rounds)


def check(data, docs):
    assert data['zebra'] == REV and data['archiveSha256'] == ARCHIVE and data['driver'] == driver()
    assert exact_hash(data['librarySha256']) and exact_hash(data['worker']['files'][0]['sha256'])
    assert data['reference'] == LOCK['commit'] and data['clockMs'] == NOW
    assert data['documents'] == 522 and data['inputSha256'] == PIN['allocationInputs']['522']
    assert data['entriesPerLayer'] == 1024 and data['bytesPerLayer'] == 8 << 20
    assert data['warmups'] == 3 and data['batches'] == 7
    assert list(data['engines']) == ARMS and len(data['rounds']) == 8
    for r, row in enumerate(data['rounds']):
        order = shuffled(ARMS, 2*SEED+r//2)
        assert row['order'] == (order[::-1] if r%2 else order)
        assert row['seed'] == SEED+r and list(row['samples']) == row['order']
        assert row['inputSha256'] == digest(framed(docs, shuffled(list(docs), SEED+r)))
        assert row['samples']['cached']['cache'] == dict(zip(FIELDS, [4698,522,4698,522,0]))
    for arm, meta in data['engines'].items():
        assert meta['outputHashes'] == OUTPUT and meta['svgBytes'] == 1764643
        assert meta['gzip9'] == data['worker']['gzip9']
        samples = [r['samples'][arm] for r in data['rounds']]
        for sample in samples:
            assert len(sample['timesMs']) == 7 and sample['peakKiB'] > 0
            assert all(x > 0 and math.isfinite(x) for x in sample['timesMs'])
        times = [median(s['timesMs']) for s in samples]
        assert median(times) == meta['medianMs'] and [min(times), max(times)] == meta['rangeMs']
        assert median(s['peakKiB'] for s in samples) == meta['peakKiB']


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    cli.add_argument('--zebra', type=Path)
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
        print('Verified native Zebra cache counts, pins, schedules and summaries.')
    else:
        if not args.zebra or platform.system() != 'Linux' or os.environ.get('TZ') != 'UTC':
            cli.error('Supply --zebra with TZ=UTC on Linux')
        with tempfile.TemporaryDirectory() as stage:
            result = run(args.zebra.resolve(), Path(stage).resolve(), documents, args.verify_only)
        if args.out:
            check(result, documents)
            args.out.write_bytes(canonical(result))
