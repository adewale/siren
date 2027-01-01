"""Isolate the graph writer on its parent. Reproduction and scope in README.md."""
import argparse
import json
import os
from pathlib import Path
import runpy
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent
prior = runpy.run_path(str(HERE.parent / 'rank-storage/measure.py'))
git, digest, alloc = (prior[k] for k in ('git', 'digest', 'alloc'))
BASE = '42fc132bd07e0b8e615e43a883df088e4a91b6b3'
WRITER = '58166faad437ac264058bd88f97cb48f0197f04e'


def measure(build):
    # Reuse the same ordered docs and first shuffled shared batch. Include
    # the graph families separately to isolate the layer assembly path.
    pele, data = prior['batches']()
    pin = json.loads(git('show', BASE + ':upstream.lock'))
    if pin['commit'] != pele:
        raise ValueError('Mismatched corpus revision')
    docs = [s for k, _, s in alloc['inputs'](pin) if k in ('flowchart', 'agentflow', 'swimlane')]
    data['graphs'] = (len(docs), b''.join(map(alloc['frame'], docs)))
    driver = git('show', BASE + ':evaluation/ports/resources/siren.blood.in')
    marker = b'    let times=Vec.new<str>()'
    if driver.count(marker) != 1:
        raise ValueError('Unexpected driver')
    archive = git('archive', BASE, 'package.blood', 'src')
    diff = git('diff', WRITER + '^', WRITER, '--', 'src')
    version = subprocess.check_output(['blood', '--version'], text=True).strip()
    result = {'blood': version, 'base': BASE, 'patch': WRITER, 'pele': pele,
              'now_ms': 1768478400000, 'seed': prior['docs']['SEED'], 'batches': {}}
    refs = {}
    for stage in ('before', 'after'):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            subprocess.run(['tar', '-xf', '-'], cwd=root, input=archive, check=True)
            if stage == 'after':
                subprocess.run(['git', 'apply', '-'], cwd=root, input=diff, check=True)
            (root / 'main.blood').write_bytes(driver.replace(marker, alloc['COUNTERS'] + marker))
            hashes = {str(p.relative_to(root)): digest(p.read_bytes()) for p in root.rglob('*.blood')}
            result[stage] = {'sources_sha256': digest(json.dumps(hashes, sort_keys=True).encode())}
            worker = build(root, stage)
            for name, (count, source) in data.items():
                frames, result[stage][name] = alloc['probe'](worker, source, count, refs.get(name))
                if name not in refs:
                    refs[name] = frames
                    result['batches'][name] = {'count': count, 'framed_input_sha256': digest(source),
                                               'framed_output_sha256': digest(frames)}
    return result


def compile_worker(root, stage):
    subprocess.run(['blood', 'build', 'siren.main', '-o', stage], cwd=root,
                   stdout=subprocess.DEVNULL, check=True)
    return root / stage


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    os.environ['TZ'] = 'UTC'
    actual = measure(compile_worker)
    if args.check:
        if actual != json.loads((HERE / 'results.json').read_bytes()):
            raise SystemExit('Writer evidence changed. Rerun without --check to inspect.')
        print('Both revisions match the pinned sources, SVGs and counters.')
    else:
        print(json.dumps(actual, indent=2))
