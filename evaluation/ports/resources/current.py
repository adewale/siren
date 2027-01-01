"""Compare two Siren releases and three JS peers on the locked shared workload."""
import argparse
import json
import os
import platform
import subprocess
from pathlib import Path

from measure import (HERE, DATA, NOW, canonical, digest, load, measure_panel,
                     payload_info, verified_outputs)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    for flag in ['pele', 'ondine', 'bezel', 'before', 'native', 'peak']:
        cli.add_argument('--'+flag, required=True, type=Path)
    cli.add_argument('--check', action='store_true')
    args = cli.parse_args()
    if not __debug__ or os.environ.get('TZ') != 'UTC' or platform.system() != 'Linux':
        raise RuntimeError('Use Linux, TZ=UTC and Python without -O')
    pin = load(DATA/'resources-all.json')
    assert pin['reference'] == load(Path('upstream.lock'))['commit']
    assert pin['clockMs'] == NOW and pin['warmups'] == 3 and pin['batches'] == 7
    docs = []
    for case in pin['ids']:
        family, index, fingerprint = case.rsplit('-', 2)
        text = load(args.pele/'tests/corpus'/(family+'-docs.json'))[int(index)].encode()
        assert digest(text)[:12] == fingerprint
        docs.append((case, digest(text), text))
    assert len(docs) == len(set(pin['ids'])) == 247
    indices = list(range(len(docs)))
    ond = args.ondine/'dist'
    assets = {
        'Siren': [Path('dist/index.js')],
        'Previous': [args.before],
        'Pele': [Path('node_modules/pele/dist/pele.js')],
        'Bezel': [args.bezel],
        'Ondine': [ond/p for p in ['compiler/index.js', 'Render.js', 'internal/Wasm.js',
                                   'internal/all.fast.generated.wasm']],
        'Blood': [args.native]
    }
    commands = {k: ['node', HERE/'worker.mjs', k, files[0]] for k, files in assets.items()}
    commands['Blood'] = [args.native.resolve()]

    def snapshot(key):
        return payload_info(assets[key], 'native' if key == 'Blood' else 'Node')

    meta = {}
    for k, program in commands.items():
        baseline = pin['engines']['Siren' if k == 'Previous' else k]
        meta[k] = snapshot(k)
        if k not in ('Blood', 'Siren'):
            assert [f['sha256'] for f in baseline['files']] == [f['sha256'] for f in meta[k]['files']], k
        total, hashes = verified_outputs(program, docs, indices)
        assert total == baseline['svgBytes'] and digest(canonical(hashes)) == baseline['outputHashes'], k
        meta[k].update(svgBytes=total, outputHashes=baseline['outputHashes'])
        print('verified', k, len(hashes), total, flush=True)
    if args.check:
        return
    rounds = measure_panel(commands, meta, docs, indices, args.peak, paired=True)
    for k in commands:
        assert snapshot(k)['files'] == meta[k]['files'], k
    report = dict(
        revision=subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip(),
        reference=pin['reference'], cases=len(docs), clockMs=NOW,
        idsSha256=digest(canonical(pin['ids'])), node=subprocess.check_output(['node','-v'],text=True).strip(),
        linux=platform.release(), arch=platform.machine(), cpu=next(s.split(':',1)[1].strip() for s in
          Path('/proc/cpuinfo').read_text().splitlines() if s.startswith('model name')),
        warmups=3, batches=7, engines=meta, rounds=rounds)
    Path('dist/current.json').write_text(json.dumps(report, indent=2)+'\n')


if __name__ == '__main__':
    main()
