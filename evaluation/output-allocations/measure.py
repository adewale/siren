"""Isolate three output patches and count native Blood allocations. See README.md."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import runpy
import shutil
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent
tools = runpy.run_path(str(HERE.parent / 'mermaid.py'))
inputs, frame, run, check = (tools[k] for k in ('inputs', 'frame', 'run', 'check'))
BASE = '29dea3617a1afea5fe308972922b89e948941c34'
# Public cherry-picks. Apply their diffs so unrelated commits stay out.
PATCHES = [
    '628d76c63965559a2a9ac0a63a524b700f75c2e6',
    '0178511b6a48b4600f15ba392ee8449f8d9d4184',
    '3150358cfee5aa8c1f82184644dccee6a75d4b1d',
]
COUNTERS = b'''    if args.len()==1 && args[0]=="--alloc" {
        let a=std.perf.heap_allocs()
        let b=std.perf.heap_bytes()
        let c=std.perf.buffer_copies()
        let length=0u64
        for src in sources { length+=render_at(src,1768478400.0)?.len() }
        let count=std.perf.heap_allocs()-a
        let bytes=std.perf.heap_bytes()-b
        let copies=std.perf.buffer_copies()-c
        std.sys.Stdio.write_out("$length $count $bytes $copies\\n")?
        return
    }
'''


def digest(data):
    return hashlib.sha256(data).hexdigest()


def git(*args):
    return tools['git'](HERE.parent.parent, *args)


def batches():
    pin = json.loads(git('show', BASE + ':upstream.lock'))
    cases = list(inputs(pin))
    shared = json.loads(git('show', BASE + ':evaluation/mermaid/timing.json'))['ids']
    rows = {f'{kind}-{index}': source for kind, index, source in cases}
    groups = {'docs': list(rows), 'shared': shared,
              'sequence': [key for key in rows if key.startswith('sequence-')]}
    if len(cases) != 522 or [len(set(ids)) for ids in groups.values()] != [522, 149, 38]:
        raise ValueError('Unexpected batch membership')
    data = {key: (len(ids), b''.join(frame(rows[i]) for i in ids)) for key, ids in groups.items()}
    return pin['commit'], data


def stages(root):
    archive = git('archive', BASE, 'src', 'package.blood')
    subprocess.run(['tar', '-xf', '-'], cwd=root, input=archive, check=True)
    driver = git('show', BASE + ':evaluation/ports/resources/siren.blood.in')
    marker = b'    let times=Vec.new<str>()'
    if driver.count(marker) != 1:
        raise ValueError('Unexpected benchmark driver')
    (root / 'main.blood').write_bytes(driver.replace(marker, COUNTERS + marker))
    for label, patch in zip(('base', 'sequence', 'groups', 'captions'), [None, *PATCHES]):
        if patch:
            diff = git('diff', patch + '^', patch, '--', 'src')
            subprocess.run(['git', 'apply', '-'], cwd=root, input=diff, check=True)
        tree = sorted(root.rglob('*.blood'))
        hashes = {p.relative_to(root).as_posix(): digest(p.read_bytes()) for p in tree}
        yield label, {'patch': patch, 'sources_sha256': digest(json.dumps(hashes, sort_keys=True).encode())}


def probe(worker, source, count, reference):
    # An independent process emits the complete SVGs. The counted path only
    # consumes their lengths so output framing and stdout do not enter totals.
    outputs = run(worker, ['--verify'], source, count)
    if any(check(svg) != 'svg' for svg in outputs):
        raise ValueError('Expected one valid SVG per example')
    framed = b''.join(frame(svg.encode()) for svg in outputs)
    if reference is not None and framed != reference:
        raise ValueError('Rendered bytes changed')
    values = subprocess.check_output([worker, '--alloc'], input=source, timeout=120)
    size, allocs, total, copies = map(int, values.split())
    if size != len(framed) - 4 * count:
        raise ValueError('Different output size in counted run')
    return framed, {'svg_bytes': size, 'heap_allocs': allocs, 'heap_bytes': total,
                    'buffer_copies': copies}


def measure(compiler, worker_for):
    pele, data = batches()
    result = {'blood': compiler, 'base': BASE, 'pele': pele, 'now_ms': 1768478400000,
              'batches': {}, 'stages': {}}
    refs = {}
    with tempfile.TemporaryDirectory() as temp:
        for label, stage in stages(Path(temp)):
            worker = worker_for(Path(temp), label)
            stage['binary_sha256'] = digest(worker.read_bytes())
            for key, (count, source) in data.items():
                framed, metrics = probe(worker, source, count, refs.get(key))
                if key not in refs:
                    refs[key] = framed
                    result['batches'][key] = {'count': count, 'framed_input_sha256': digest(source),
                                             'framed_output_sha256': digest(framed)}
                stage[key] = metrics
            result['stages'][label] = stage
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--blood', default='blood')
    parser.add_argument('--check', action='store_true', help='compare all data except executable digests')
    args = parser.parse_args()
    compiler = shutil.which(args.blood)
    if not compiler:
        parser.error('Blood missing from PATH')
    compiler = str(Path(compiler).resolve())
    version = subprocess.check_output([compiler, '--version'], text=True).strip()
    if not version.startswith('blood 0.0.30 '):
        parser.error('Blood 0.0.30 required')

    def build(root, label):
        subprocess.run([compiler, 'build', 'siren.main', '-o', label],
                       cwd=root, stdout=subprocess.DEVNULL, check=True)
        return root / label

    os.environ['TZ'] = 'UTC'
    actual = measure(version, build)
    if args.check:
        expected = json.loads((HERE / 'results.json').read_bytes())
        for record in (actual, expected):
            for stage in record['stages'].values():
                del stage['binary_sha256']
        if actual != expected:
            raise SystemExit('Allocation evidence differs. Rerun without --check to inspect.')
        print('All four stages match the recorded corpus, sources, SVGs and counters.')
    else:
        print(json.dumps(actual, indent=2))


if __name__ == '__main__':
    main()
