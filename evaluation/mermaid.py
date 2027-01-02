"""Untimed 522-example comparison, run from a full Siren checkout.

    git clone --depth 1 --branch v0.0.30 https://github.com/anomalyco/blood.git /tmp/blood-30
    PELE=/path/to/pele python3 evaluation/mermaid.py --blood-src /tmp/blood-30 --out /tmp/results

Use Blood 0.0.30 and Clang on PATH (or --blood /path/to/blood).
Blood and Pele come from pinned Git objects. Siren defaults to the current source tree. Both builders run in scratch
directories and receive the same UTF-8 frames. No header rewrites, fonts
or syntax shims. File names define families, even on rejected inputs.
SVG means well-formed XML with an SVG root, positive finite dimensions
and finite viewBox containing positive extents. This does not test pixels,
correct topology, retained labels, or Pele byte parity. Unexpected worker
failures including any rejection by the Siren control abort the run.
The extra illustrations and text drawing are excluded from the 522 counts.
"""

import argparse
from collections import Counter
from hashlib import sha256
import json
from math import isfinite
import os
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile
from xml.etree import ElementTree

BLOOD = 'c28f09053cb2fdabfd3bd6ee6aa8222ad3614309'
SIREN = 'WORKTREE'
BALANCED = 'e789fb946b126cd922a1c19fd5f454e4d9036887a414f0671c5e45158ed71682'
ERRORS = {'Empty', 'UnsupportedDiagram', 'Syntax', 'LimitExceeded'}
SAMPLE = 'flowchart LR\n  A[Design] --> B[Review] --> C[Ship]'
HERE = Path(__file__).resolve().parent


def git(repo, *args):
    return subprocess.check_output(['git', '-C', repo, *args])


def file_at(revision, path):
    return Path(path).read_bytes() if revision == SIREN else git('.', 'show', revision + ':' + path)


def source_digest(revision, root=Path(".")):
    if revision == SIREN:
        files = sorted(p.relative_to(root).as_posix() for p in (root / 'src').rglob('*.blood'))
    else:
        files = git('.', 'ls-tree', '-r', '--name-only', revision, '--', 'src').decode().splitlines()
        files = sorted(f for f in files if f.endswith('.blood'))
    digest = sha256()
    for name in ['package.blood', *files]:
        digest.update(frame(name.encode()))
        digest.update(frame((root/name).read_bytes() if revision==SIREN else file_at(revision,name)))
    return digest.hexdigest()


def balanced():
    raw = (HERE / 'mermaid/balanced.json').read_bytes()
    if sha256(raw).hexdigest() != BALANCED:
        raise ValueError('Review changes to the balanced native panel')
    groups = json.loads(raw)
    valid, invalid = [], []
    for name, group in groups.items():
        for i, source in enumerate([group['peer'], *group['examples']]):
            valid.append((name, i, source.encode()))
        invalid.append((name, 'invalid', group['invalid'].encode()))
    return valid, invalid


def panel(workers):
    valid, invalid = balanced()
    rows = valid + invalid
    data = b''.join(frame(row[2]) for row in rows)
    report = {'manifest': BALANCED}
    for name, worker in workers.items():
        answers = run(worker, ['--verify'] if name == 'siren' else [], data, len(rows))
        statuses = {}
        for (family, i, _), result in zip(rows, answers, strict=True):
            statuses[f'{family}-{i}'] = (result if result in {'syntax','semantic','limit','unsupported-diagram'}
                                         else check(result))
        report[name] = statuses
    return report


def inputs(pin):
    commit = pin['commit']
    repo = os.environ.get('PELE') or '.cache/pele-' + commit
    tree = commit + ':tests/corpus'
    files = git(repo, 'ls-tree', '--name-only', tree).decode().splitlines()
    for name in sorted(files):
        if name.endswith('-docs.json'):
            family = name.removesuffix('-docs.json')
            for index, text in enumerate(json.loads(git(repo, 'show', tree + '/' + name))):
                yield family, index, text.encode()


def frame(source):
    return struct.pack('<I', len(source)) + source


def run(worker, args, data, count):
    result = subprocess.check_output([worker, *args], input=data, timeout=120)
    pos = 0
    answers = []
    for _ in range(count):
        size, = struct.unpack_from('<I', result, pos)
        pos += 4
        answers.append(result[pos:pos + size].decode())
        pos += size
    if pos != len(result):
        raise ValueError('Extra or truncated output frame')
    return answers


def check(svg):
    if svg in ERRORS:
        return svg
    try:
        root = ElementTree.fromstring(svg)
        box = [float(x) for x in root.get('viewBox', '').split()]
        dimensions = [float(root.get(k, 'nan')) for k in ('width', 'height')]
    except (ElementTree.ParseError, ValueError):
        return 'InvalidSVG'
    if (root.tag != '{http://www.w3.org/2000/svg}svg' or len(box) != 4
            or not all(map(isfinite, box + dimensions)) or min(box[2:] + dimensions) <= 0):
        return 'InvalidSVG'
    return 'svg'


def compare(workers, out, revision=SIREN):
    pin = json.loads((HERE.parent / 'reference/upstream.lock').read_bytes())
    rows = list(inputs(pin))
    if len(rows) != 522:
        raise ValueError('Expected 522 pinned Pele documentation examples')
    source = b''.join(frame(row[2]) for row in rows)
    report = {
        'corpus': {'pele': pin['commit'], 'examples': len(rows), 'framed_input_sha256': sha256(source).hexdigest()},
        'balanced': panel(workers),
        'siren': {'revision': revision, 'now_ms': 1768478400000},
        'mermaid': {'repository': 'https://github.com/anomalyco/blood', 'revision': BLOOD,
                    'tag': 'v0.0.30', 'package': 'pkg/mermaid', 'entry': 'render_svg(src, Style.light())'},
        'families': {}, 'illustration': {'source': SAMPLE}
    }
    for key, worker in workers.items():
        args = ['--verify'] if key == 'siren' else []
        answers = run(worker, args, source, len(rows))
        total = Counter()
        digest = sha256()
        for (family, index, _), value in zip(rows, answers):
            status = check(value)
            digest.update(frame(value.encode()))
            total[status] += 1
            group = report['families'].setdefault(family, {})
            group.setdefault(key, Counter())[status] += 1
            if status != 'svg':
                report[key].setdefault('non_svg', {}).setdefault(status, []).append(f'{family}-{index}')
        report[key].update(total=total, framed_output_sha256=digest.hexdigest())
        sample, = run(worker, args, frame(SAMPLE.encode()), 1)
        if check(sample) != 'svg' or not all(label in sample for label in ('Design', 'Review', 'Ship')):
            raise ValueError('Invalid illustration from ' + key)
        (out / (key + '.svg')).write_text(sample, encoding='utf-8')
        for example in ('review', 'cache'):
            text = file_at(revision, 'docs/examples/' + example + '.mmd')
            drawing, = run(worker, args, frame(text), 1)
            if check(drawing) != 'svg':
                raise ValueError('Invalid ' + example + ' drawing from ' + key)
            (out / f'{key}-{example}.svg').write_text(drawing, encoding='utf-8')
    text, = run(workers['mermaid'], ['--text'], frame(SAMPLE.encode()), 1)
    if not all(label in text for label in ('Design', 'Review', 'Ship')):
        raise ValueError('Missing labels in Unicode output')
    report['illustration']['mermaid_text'] = text
    return report


def stage(folder, repo, revision=SIREN):
    if git(repo, 'rev-parse', 'v0.0.30^{commit}').decode().strip() != BLOOD:
        raise ValueError('The Blood source tag differs from the pinned commit')
    packages = folder / 'mermaid'
    (packages / 'probe').mkdir(parents=True)
    files = git(repo, 'ls-tree', '-r', '--name-only', BLOOD, '--', 'pkg/mermaid', 'pkg/color', 'pkg/xml')
    for path in files.decode().splitlines():
        dest = packages / path
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(git(repo, 'show', BLOOD + ':' + path))
    (packages / 'workspace.blood').write_text(
        'Workspace { toolchain: "0.0.30", members: ["pkg/color","pkg/xml","pkg/mermaid","probe"] }\n')
    (packages / 'probe/package.blood').write_text(
        'Package { name: "probe", deps: [Dep { name: "mermaid" }], entry: "probe.main" }\n')
    shutil.copyfile(HERE / 'mermaid.blood.in', packages / 'probe/main.blood')
    native = folder / 'siren'
    (native / 'probe').mkdir(parents=True)
    if revision == SIREN:
        shutil.copytree('src', native / 'src')
        shutil.copyfile('package.blood', native / 'package.blood')
    else:
        subprocess.run(['tar', '-xf', '-'], input=git('.', 'archive', revision, 'package.blood', 'src'),
                       cwd=native, check=True)
    (native / 'workspace.blood').write_text(
        'Workspace { toolchain: "0.0.30", members: [".","probe"] }\n')
    (native / 'probe/package.blood').write_text(
        'Package { name: "probe", deps: [Dep { name: "siren" }], entry: "probe.main" }\n')
    shutil.copyfile(HERE / 'mermaid/driver.blood.in', native / 'probe/main.blood')
    return {'siren': (native, 'probe.main'), 'mermaid': (packages, 'probe.main')}


def save(report, compiler, out):
    report['blood'] = compiler
    for key in ('siren', 'mermaid'):
        totals = report[key]['total']
        for status in ['svg', *sorted(ERRORS), 'InvalidSVG']:
            totals.setdefault(status, 0)
        for family in report['families'].values():
            family[key].setdefault('svg', 0)
            if sum(family[key].values()) != sum(family['siren'].values()):
                raise ValueError('Family denominators differ')
        if sum(totals.values()) != report['corpus']['examples']:
            raise ValueError('Missing result')
        print(key, dict(totals))
    (out / 'results.json').write_text(json.dumps(report, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--blood-src', type=Path, default=Path('.cache/blood-30'))
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--blood', default='blood')
    parser.add_argument('--measure', type=Path, metavar='PEAK', help='Run timings immediately using the same staged libraries')
    parser.add_argument('--revision', default=SIREN, help='Siren revision or WORKTREE')
    args = parser.parse_args()
    if args.measure and not __debug__:
        parser.error('Run timings without Python -O')
    revision = SIREN if args.revision == SIREN else git('.', 'rev-parse', '--verify', args.revision + '^{commit}').decode().strip()
    compiler = Path(shutil.which(args.blood) or args.blood).resolve(strict=True)
    args.out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='siren-mermaid-') as directory:
        root = Path(directory).resolve()
        os.environ.update(TMPDIR=str(root), XDG_CACHE_HOME=str(root / 'cache'), TZ='UTC')
        version = subprocess.check_output([compiler, '--version'], cwd=root, text=True).strip()
        if not version.startswith('blood 0.0.30 '):
            parser.error('Use Blood 0.0.30')
        # Digest the actual staged input rather than later working tree edits.
        workers = {}
        for name, (folder, entry) in stage(root, args.blood_src, revision).items():
            subprocess.run([compiler, 'build', entry, '--release', '-o', 'worker'], cwd=folder, check=True)
            workers[name] = folder / 'worker'
        report = compare(workers, args.out, revision)
        report['siren']['sourceHash'] = source_digest(SIREN, root / 'siren')
        save(report, version, args.out)
        verify_peer(report)
        if args.measure:
            import importlib.util
            spec = importlib.util.spec_from_file_location('speed', HERE / 'mermaid-speed.py')
            speed = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(speed)
            control = workers['mermaid']
            packages = control.parent
            (packages / 'probe/main.blood').write_text(speed.timing_source())
            subprocess.run([compiler,'build','probe.main','--release','-o','timing'],cwd=packages,check=True)
            timing = {'siren':workers['siren'],'mermaid':packages/'timing'}
            for binary in timing.values():
                subprocess.run(['strip',binary],check=True)
            speed.save_timings(timing, control, args.measure.resolve(), args.out/'results.json', args.out/'timing.json')


def verify_peer(report):
    # Bind the entire sequence of drawings and errors to the pinned controls.
    expected = json.loads((HERE / 'mermaid/results.json').read_bytes())
    for key in ('corpus', 'families', 'mermaid', 'illustration'):
        if report[key] != expected[key]:
            raise ValueError('Blood Mermaid control changed: ' + key)
    # New Siren SVGs may differ. Keep the old peer stream, exact input order
    # and all 522 valid outputs as controls. The speed pass checks both hashes.
    if report['siren']['total'] != expected['siren']['total']:
        raise ValueError('Siren coverage changed')
    if report['balanced']['manifest'] != BALANCED:
        raise ValueError('Balanced fixture set changed')
    for engine in ('siren','mermaid'):
        for name, result in report['balanced'][engine].items():
            if name.endswith('-invalid'):
                if result not in {'syntax','semantic','Syntax'}:
                    raise ValueError(f'{engine} invalid decision on {name}: {result}')
            elif result != 'svg':
                raise ValueError(f'{engine} failed {name}: {result}')
    print('Verified all 522 docs, 25 balanced examples and 5 malformed controls per renderer')


if __name__ == '__main__':
    main()
