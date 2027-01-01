"""Replay additional headless renderers against the original Pele record."""
import argparse
from collections import Counter
import json
import os
from pathlib import Path
import runpy
import subprocess

from measure import (DATA, DIST, HERE, NUMBER, SUITES, canonical, digest, exact_hash,
                     framed, load, payload_info, verify)

KEYS = ('limu', 'elvis', 'imuxin', 'limurs', 'fermaid', 'nexmoe', 'rune', 'typst',
        'zebra', 'zig', 'tnorbye', 'reaziii', 'vijay')
OUT = DIST / 'extension'


def records():
    ref = runpy.run_path(str(HERE.parent / 'extra-check.py'))
    docs, base, suites = [], [], []
    for suite in SUITES:
        traces = load(DIST / (suite + '-Siren.json'))
        for (key, source), row in zip(ref['inputs'](suite), traces, strict=True):
            buf = source.encode()
            assert [key, digest(buf)] == row[:2]
            docs.append((key, row[1], buf))
            base.append(row[:3])
            suites.append(suite)
    assert len(docs) == 5790
    assert digest(canonical(base)) == load(DATA / 'extra-ports.json')['referenceRowsSha256']
    return docs, base, suites


def assets(folder, key):
    if key in ('tnorbye', 'reaziii'):
        root = folder.parent / 'lib' / key
        return payload_info([root / 'renderer.jar', root / 'kotlin-stdlib.jar'], 'JVM')
    return payload_info([folder / key], 'native')


def run(folder, key, docs, base, suites):
    program = [folder / key]
    meta = assets(folder, key)
    obs = subprocess.run([*program, '--corpus'], input=framed(docs, range(len(docs))),
                         capture_output=True, timeout=180, check=False)
    if obs.returncode:
        raise RuntimeError((key, obs.returncode, obs.stderr[:1500]))
    faults = {}
    for line in obs.stderr.splitlines():
        report = json.loads(line)
        index = report['index']
        assert 0 <= index < len(docs) and index not in faults and report['fault']
        faults[index] = {'id': docs[index][0], 'error': report['fault']}
    data = obs.stdout
    rows, good = [], []
    tally = {name: Counter() for name in SUITES}
    pos = 0
    for i, (ref, suite) in enumerate(zip(base, suites, strict=True)):
        size, = NUMBER.unpack_from(data, pos)
        pos += NUMBER.size
        buf = data[pos:pos + size]
        pos += size
        accepted = bool(exact_hash(ref[2]))
        count = tally[suite]
        count['total'] += 1
        count['accepted'] += accepted
        if size:
            assert len(buf) == size and i not in faults
            assert buf.startswith(b'<svg') and buf.rstrip().endswith(b'</svg>'), (key, ref[0], buf[:60], buf[-60:])
            value = digest(buf)
            good.append(i)
            count['drawn'] += 1
            count['exactSvg'] += ref[2] == value
            count['onlyCandidate'] += not accepted
        else:
            value = 'fault' if i in faults else 'rejected'
            count['faults'] += i in faults
            count['onlyPele'] += accepted and i not in faults
            count['bothRejected'] += not accepted and i not in faults
        rows.append([*ref, value])
    assert pos == len(data)
    # Check every successful draw again, without the rejected inputs.
    verify(program, docs, good, [row[3] for row in rows])
    assert all(digest((folder / item['file'] if meta['runtime'] == 'native' else
                       folder.parent / 'lib' / key / item['file']).read_bytes()) == item['sha256']
               for item in meta['files'])
    totals = Counter()
    for counts in tally.values():
        assert counts['drawn'] + counts['bothRejected'] + counts['onlyPele'] + counts['faults'] == counts['total']
        totals.update(counts)
    assert totals['total'] == 5790 and totals['accepted'] == 5634
    encoded = canonical(rows)
    meta.update(rowsSha256=digest(encoded), suites=tally, total=totals, faults=faults)
    (OUT / (key + '.json')).write_bytes(encoded)
    (OUT / (key + '-summary.json')).write_text(json.dumps(meta, indent=2) + '\n')
    print(key, dict(totals), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bin', required=True, type=Path)
    parser.add_argument('keys', nargs='*')
    args = parser.parse_args()
    if not __debug__ or os.environ.get('TZ') != 'UTC':
        raise RuntimeError('Use TZ=UTC and Python without -O')
    os.environ['SIREN'] = str(Path.cwd())
    docs, base, suites = records()
    OUT.mkdir(exist_ok=True)
    for key in args.keys or KEYS:
        assert key in KEYS
        run(args.bin, key, docs, base, suites)


if __name__ == '__main__':
    main()
