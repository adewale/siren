"""Time compiler variants on the historical 247-document subset.
Use the five stripped workers in docs/PERFORMANCE.md in the original order.
The first two must be identical, to expose same-machine measurement noise.
"""
import argparse
import json
from pathlib import Path
import statistics

from ports.resources.measure import (digest, framed, load, sample, SEED,
                                     shuffled, verify)


def summarize(paths, samples):
    data = {}
    for worker in paths:
        results = samples[str(worker)]
        binary = worker.read_bytes()
        data[worker.name] = dict(bytes=len(binary), sha256=digest(binary), samples=results,
            medianMs=statistics.median(statistics.median(s['timesMs']) for s in results),
            peakKiB=statistics.median(s['peakKiB'] for s in results))
    if len(data) != 5 or data[paths[0].name]['sha256'] != data[paths[1].name]['sha256']:
        raise ValueError('Missing identical control')
    return data


def main():
    p = argparse.ArgumentParser(description=__doc__)
    for arg in ['pele', 'peak', 'documents', 'workers', 'out']:
        p.add_argument('--'+arg, type=Path, required=True)
    args = p.parse_args()
    if not __debug__:
        p.error('Use Python without -O')
    docs = []
    rows = load(args.documents)
    ids = load(Path('docs/data/performance/resources-all.json'))['ids']
    for key, sha, _, _ in rows:
        family, index, _ = key.rsplit('-', 2)
        text = load(args.pele/'tests/corpus'/(family+'-docs.json'))[int(index)].encode()
        assert digest(text) == sha
        docs.append((key, sha, text))
    shared = [i for i, d in enumerate(docs) if d[0] in ids]
    assert len(rows) == 522 and [docs[i][0] for i in shared] == ids
    paths = [args.workers.resolve()/key for key in ['siren','s-3','s-3full','s-sfull','s-zfull']]
    for path in paths:
        for indices in [range(522), shared]:
            total = verify([path], docs, indices, [r[3] for r in rows])
    samples = {str(path): [] for path in paths}
    for i in range(6):
        data = framed(docs, shuffled(shared, SEED+i))
        for path in paths if i % 2 == 0 else reversed(paths):
            samples[str(path)].append(sample(args.peak.resolve(), [path], data, total))
    args.out.write_text(json.dumps(summarize(paths, samples), indent=2)+'\n')


if __name__ == '__main__':
    main()
