"""Native comparison of the intersection only. See docs/BLOOD-MERMAID.md."""
import argparse
import json
from pathlib import Path
import platform
import subprocess
import tempfile

from mermaid import verify_peer, HERE, SIREN, git, inputs, run, stage, frame, check
from ports.resources.measure import digest, measure_panel, payload_info, verified_outputs, canonical


def timing_source():
    # Both processes receive the same strings, timer, repeat count, framing
    # and result consumption. Rejections in this common subset are fatal.
    src = git('.', 'show', SIREN + ':evaluation/ports/resources/siren.blood.in').decode()
    return (src.replace('namespace siren', 'namespace probe')
            .replace(', RenderError }', ', mermaid.Error }')
            .replace('fail .Invalid', 'fail mermaid.Error.Empty')
            .replace('render_at(source,1768478400.0)', 'mermaid.render_svg(source,mermaid.Style.light())'))


def measure(workers, control, peak, output, results=HERE / "mermaid/results.json"):
    control_bytes = results.read_bytes()
    record = json.loads(control_bytes)
    verify_peer(record)
    cases = list(inputs(json.loads(git('.', 'show', record['siren']['revision'] + ':upstream.lock'))))
    source = b''.join(frame(doc) for _, _, doc in cases)
    assert digest(source) == record['corpus']['framed_input_sha256']
    # The original probe produces a framed error enum for each rejection.
    # Check all 522 results before using it to select the common inputs.
    shared = set(range(len(cases)))
    expected = {}
    for k, binary, args in [('siren', workers['siren'], ['--verify']), ('mermaid', control, [])]:
        results = run(binary, args, source, len(cases))
        assert digest(b''.join(frame(doc.encode()) for doc in results)) == record[k]['framed_output_sha256']
        shared &= {i for i, svg in enumerate(results) if check(svg) == 'svg'}
        expected[k] = [digest(doc.encode()) for doc in results]
    indices = sorted(shared)
    assert len(indices) == 149
    meta = {}
    for name, binary in workers.items():
        meta[name] = payload_info([binary], 'native')
        total, hashes = verified_outputs([binary], cases, indices)
        assert hashes == [expected[name][i] for i in indices]
        meta[name].update(svgBytes=total, outputHashes=digest(canonical(hashes)))
    rounds = measure_panel({k: [v] for k, v in workers.items()}, meta, cases, indices, peak, True)
    report = dict(control=digest(control_bytes),
                  cpu=next(s.split(':', 1)[1].strip() for s in Path('/proc/cpuinfo').read_text().splitlines()
                           if s.startswith('model name')), arch=platform.machine(), linux=platform.release(),
                  driver=digest(timing_source().encode()), warmups=3, batches=7, engines=meta, rounds=rounds,
                  ids=[f'{cases[i][0]}-{cases[i][1]}' for i in indices])
    output.write_text(json.dumps(report, indent=2)+'\n')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--blood-src', type=Path, required=True)
    parser.add_argument('--peak', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--results', type=Path, default=HERE / 'mermaid/results.json')
    args = parser.parse_args()
    record = json.loads(args.results.read_bytes())
    verify_peer(record)
    revision = record['siren']['revision']
    if not __debug__ or not subprocess.check_output(['blood', '--version']).startswith(b'blood 0.0.30 '):
        parser.error('Use Blood 0.0.30 and Python without -O')
    with tempfile.TemporaryDirectory() as tmp:
        dirs = stage(Path(tmp), args.blood_src, revision)

        def build(key, file):
            folder, entry = dirs[key]
            subprocess.run(['blood', 'build', entry, '--release', '-o', file], cwd=folder, check=True)
            subprocess.run(['strip', file], cwd=folder, check=True)
            return folder / file
        control = build('mermaid', 'control')
        (dirs['mermaid'][0] / 'probe/main.blood').write_text(timing_source())
        workers = {'siren': build('siren', 'siren'), 'mermaid': build('mermaid', 'timing')}
        measure(workers, control, args.peak.resolve(), args.out, args.results)


if __name__ == '__main__':
    main()
