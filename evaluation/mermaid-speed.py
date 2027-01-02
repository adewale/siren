"""Paired native timings on frozen common inputs. See evaluation/README.md."""
import argparse
import json
import os
from pathlib import Path
import platform
from statistics import median
import subprocess
import tempfile
import time

from mermaid import verify_peer, HERE, inputs, run, stage, frame, check, balanced, source_digest
from ports.resources.measure import digest, measure_panel, payload_info, verified_outputs, canonical, framed


def timing_source():
    # The two harnesses differ only in the call that returns the SVG.
    src = (HERE / 'mermaid/driver.blood.in').read_text()
    start = src.index('priv fn draw')
    end = src.index('pub fn main')
    return src[:start] + '''priv fn draw(source:str) -> str {
    let value=try mermaid.render_svg(source,mermaid.Style.light())
    match value {
        .Ok(svg) => move svg,
        .Err(_) => "",
    }
}

''' + src[end:]


def measure(workers, cases, indices, peak, expected=None, noise=False):
    programs = {k: [v] for k, v in workers.items()}
    meta = {}
    for name, binary in workers.items():
        meta[name] = payload_info([binary], 'native')
        total, hashes = verified_outputs([binary], cases, indices)
        if expected is not None:
            assert hashes == [expected[name][i] for i in indices]
        meta[name].update(svgBytes=total, outputHashes=digest(canonical(hashes)))
        single = framed(cases, [indices[0]])
        cold = []
        for _ in range(8):
            start = time.monotonic_ns()
            answer, = run(binary, ['--verify'], single, 1)
            cold.append((time.monotonic_ns()-start)/1e6)
            assert digest(answer.encode()) == hashes[0]
        meta[name]['firstProcessMs'] = cold
    rounds = measure_panel(programs, meta, cases, indices, peak, True)
    ratios = [median(r['samples']['siren']['timesMs']) / median(r['samples']['mermaid']['timesMs'])
              for r in rounds]
    result = dict(engines=meta, rounds=rounds, medianPairedRatio=median(ratios),
                  sirenWins=sum(r < 1 for r in ratios),
                  ids=[f'{cases[i][0]}-{cases[i][1]}' for i in indices])
    if noise:
        same = {name: programs['siren'] for name in ('a', 'b')}
        stats = {name: meta['siren'].copy() for name in same}
        result['sameEngine'] = measure_panel(same, stats, cases, indices, peak, True)
    return result


def compare(workers, control, peak, record):
    cases = list(inputs(json.loads((HERE.parent / 'reference/upstream.lock').read_bytes())))
    source = b''.join(frame(doc) for _, _, doc in cases)
    assert digest(source) == record['corpus']['framed_input_sha256']
    expected = {}
    # Don't let a new failure silently shrink the timed sample. The pin
    # captures order as well as membership of the historic 149 examples.
    fixed = json.loads((HERE / 'mermaid/timing.json').read_bytes())['ids']
    assert len(set(fixed)) == len(fixed) == 149
    by_id = {f'{name}-{index}': i for i, (name,index,_) in enumerate(cases)}
    indices = [by_id[name] for name in fixed]
    for key, binary, args in [('siren',workers['siren'],['--verify']), ('mermaid',control,[])]:
        answers = run(binary, args, source, len(cases))
        assert digest(b''.join(frame(doc.encode()) for doc in answers)) == record[key]['framed_output_sha256']
        assert all(check(answers[i]) == 'svg' for i in indices)
        expected[key] = [digest(doc.encode()) for doc in answers]
    report = {'fixed': measure(workers, cases, indices, peak, expected, noise=True)}
    examples, _ = balanced()
    payload = b''.join(frame(doc) for _, _, doc in examples)
    expected = {}
    for key, binary, args in [('siren',workers['siren'],['--verify']), ('mermaid',control,[])]:
        results = run(binary, args, payload, len(examples))
        assert all(check(svg)=='svg' for svg in results)
        expected[key] = [digest(svg.encode()) for svg in results]
    report['balanced'] = measure(workers, examples, list(range(len(examples))), peak, expected, noise=True)
    for family in sorted(set(item[0] for item in examples)):
        selected = [i for i, row in enumerate(examples) if row[0] == family]
        report[family] = measure(workers, examples, selected, peak, expected)
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--blood-src', type=Path, default=Path('.cache/blood-30'))
    parser.add_argument('--peak', type=Path, default=Path('dist/peak'))
    parser.add_argument('--out', type=Path, default=Path('dist/blood-peer/timing.json'))
    parser.add_argument('--results', type=Path, default=Path('dist/blood-peer/results.json'))
    args = parser.parse_args()
    control = args.results.read_bytes()
    record = json.loads(control)
    verify_peer(record)
    revision = record['siren']['revision']
    if not __debug__ or not subprocess.check_output(['blood','--version']).startswith(b'blood 0.0.30 '):
        parser.error('Use Blood 0.0.30 and Python without -O')
    if record['siren']['sourceHash'] != source_digest(revision):
        parser.error('Siren changed since verification. Regenerate results.json first.')
    os.environ['TZ'] = 'UTC'
    with tempfile.TemporaryDirectory() as tmp:
        dirs = stage(Path(tmp), args.blood_src, revision)

        def build(key, file):
            folder, entry = dirs[key]
            subprocess.run(['blood','build',entry,'--release','-o',file], cwd=folder, check=True)
            subprocess.run(['strip',file], cwd=folder, check=True)
            return folder / file
        peer = build('mermaid', 'control')
        (dirs['mermaid'][0] / 'probe/main.blood').write_text(timing_source())
        workers = {'siren':build('siren','siren'), 'mermaid':build('mermaid','timing')}
        save_timings(workers, peer, args.peak.resolve(), args.results, args.out)


def save_timings(workers, peer, peak, results, out):
    control = results.read_bytes()
    record = json.loads(control)
    revision = record['siren']['revision']
    panels = compare(workers, peer, peak, record)
    report = dict(control=digest(control), revision=revision, sourceHash=record['siren']['sourceHash'],
                  cpu=next(s.split(':',1)[1].strip() for s in Path('/proc/cpuinfo').read_text().splitlines()
                           if s.startswith('model name')), arch=platform.machine(), linux=platform.release(),
                  driver=digest(timing_source().encode()), warmups=3, batches=7, panels=panels)
    out.write_text(json.dumps(report,indent=2)+'\n')
    for panel, result in panels.items():
        print(panel, result['medianPairedRatio'], result['sirenWins'], 'wins')


if __name__ == '__main__':
    main()
