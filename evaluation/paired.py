"""Paired benchmark for two release workers from evaluation/ports/resources.
Usage: python3 evaluation/paired.py old/worker new/worker >dist/paired.json
"""
from hashlib import sha256
from pathlib import Path
import json, os, random, statistics, struct, subprocess, sys

def digest(data):
    return sha256(data).hexdigest()

def quantile(xs,q):
    return sorted(xs)[round((len(xs)-1)*q)]

def pair(inputs, rounds=15):
    encoded=[s.encode() for s in inputs]
    blob=b''.join(struct.pack('<I',len(s))+s for s in encoded)
    def worker(idx, *args):
        return subprocess.run([sys.argv[idx+1],*args],input=blob,capture_output=True,check=True,timeout=60).stdout
    output=worker(0,'--verify')
    if not output or worker(1,'--verify')!=output:
        raise ValueError('Changed output')
    pos=0
    for _ in inputs:
        size=struct.unpack_from('<I',output,pos)[0]
        pos+=4
        if not output[pos:pos+size].startswith(b'<svg ') or not output[pos:pos+size].endswith(b'</svg>'):
            raise ValueError('Partial SVG')
        pos+=size
    if pos!=len(output):
        raise ValueError('Incomplete verification')
    def sample(idx):
        data=json.loads(worker(idx))
        if data['bytes']!=len(output)-len(inputs)*4 or len(data['times'])!=7:
            raise ValueError('Wrong work')
        return statistics.median(data['times'])
    rng=random.Random(424242)
    rows=[]
    for i in range(rounds):
        order=[0,1,2]
        rng.shuffle(order)
        results={k:sample(k%2) for k in order}
        rows.append([*order,results[0],results[1],results[2]])
    def compare(k):
        ratios=[r[k]/r[3] for r in rows]
        boot=[statistics.median(rng.choices(ratios,k=len(rows))) for _ in range(3000)]
        return dict(ms=statistics.median(r[k] for r in rows),p95=quantile([r[k] for r in rows],.95),
                    wins=sum(x<1 for x in ratios),medianRatio=statistics.median(ratios),
                    bootstrap95=[quantile(boot,.025),quantile(boot,.975)])
    return dict(count=len(inputs),inputs=digest(blob),outputs=digest(output),base=compare(3),candidate=compare(4),
                control=compare(5),orderAndMedians=rows)

docs=[d for file in sorted((Path(os.environ['PELE'])/'tests/corpus').glob('*-docs.json')) for d in json.loads(file.read_bytes())]
wide=['flowchart TD\n'+'\n'.join('A-->N%d\nN%d-->Z'%(i,i) for i in range(n)) for n in [24,48,72,96,140]]
flow=[src for src in docs if src.lstrip().startswith(('flowchart','graph '))]
print(json.dumps(dict(workers=[digest(Path(f).read_bytes()) for f in sys.argv[1:]],documentation=pair(docs),
                      flowcharts=pair(flow),wide=pair(wide)),indent=2))
