"""Compare two local Trident runs while retaining the official admission verdict.

Run in Siren with the original, unmodified Trident artifacts still in place.
Pass 0711abf and the current Fidelity directories. Append --historical for 16bd565 or --seven for cdfb11e.
"""
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import sys

archives = {'--historical': 'current', '--seven': 'seven'}
series = archives[sys.argv.pop()] if sys.argv[-1] in archives else 'four'
if len(sys.argv) != 3:
    sys.exit('Usage: python3 evaluation/fidelity-observations.py PRIOR CURRENT [--historical|--seven]')
prior, out = map(Path, sys.argv[1:])
report = Path('dist/fidelity-raw.json')
report.parent.mkdir(exist_ok=True)
project = 'adewale/siren'
worker = 'adewale%2Fsiren'
pin = json.loads(Path('docs/data/performance/trident-fidelity.json').read_bytes())
old = pin['siren']
candidate = json.loads(Path(f'docs/data/performance/{series}/fidelity-raw.json').read_bytes())['candidate']

def load(path):
    return json.loads(path.read_bytes())

def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()

def digest(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()

def require(condition, detail):
    if not condition:
        raise SystemExit('Fidelity input/receipt mismatch: ' + str(detail))

def artifact(a):
    c = a['candidate']
    require(sha(a['module']) == a['sha256'], a['module'])
    require(sha(c['tarball']) == c['sha256'], c['tarball'])
    require(a['revision'] == c['sourceRevision'] == a['sourceRevision'], 'revision')
    return dict(version=a['version'], revision=a['revision'], moduleSha256=a['sha256'], archiveSha256=c['sha256'])

def receipt(root):
    return {name:sha(root/worker/name) for name in old['evidence']}

require(sha(prior/'results.json') == old['sha256'] and receipt(prior) == old['evidence'], '0711abf receipts')

require(sha(out/'results.json') == candidate['sha256'] and receipt(out) == candidate['evidence'],
        'candidate receipts')

def unique(rows, key):
    result = {}
    for row in rows:
        k = key(row)
        require(k not in result, ('duplicate',k))
        result[k] = row
    return result

def rows(path):
    return (json.loads(line) for line in path.read_text().splitlines() if line.strip())

def message(text):
    return re.split(r'\n\s*at ', text or '', 1)[0]

# Stock reductions intentionally suppress status on unreviewed archives.
# Compare Vitest assertions and audit records directly. ID = upstream
# relative path, full callback name and occurrence, never collection order.
def capture(root, expected):
    data = load(root/'results.json')
    require(data['benchmark']=='Mermaid Fidelity' and not data['blocked'] and not data['notApplicable'], root)
    require(data['controlIdentity']==pin['controlIdentity'] and data['selectedFiles']==352, 'selection')
    targets = unique(data['results'],lambda r:r['project'])
    require(set(targets)=={project,'mermaid-js/mermaid'}, 'targets')
    target = targets[project]
    base = root/worker
    require(not (base/'runner-error.txt').exists(), 'runner fault, inspect '+str(base))
    job = load(base/'job.json')
    require(job['workers']==4 and job['controlIdentity']==data['controlIdentity'], 'job')
    source = job['target']['peer']['artifact']
    identity = artifact(source)
    require(job['target']['entry']==source['module'] and target['revision']==identity['revision']
            and target['version']==identity['version'] and all(identity[k]==expected[k] for k in identity), 'job artifact')
    index = {f['absolute']:f['path'] for f in job['files']}
    native = load(base/'vitest.json')
    suites = unique(native['testResults'],lambda f:index[f['name']])
    env = unique(rows(base/'environments.jsonl'),lambda r:index[r['file']])
    require(len(index)==len(suites)==len(env)==352 and set(suites)==set(env), 'file receipts')
    require(all(e['environment']=='jsdom' for e in env.values()), 'expected jsdom')
    files, statuses, callback = {}, Counter(), {}
    for path,suite in sorted(suites.items()):
        tests, seen = [], Counter()
        for i,t in enumerate(suite['assertionResults']):
            name = t['fullName']
            seen[name] += 1
            tests.append(dict(name=name,occurrence=seen[name],index=i,status=t['status'],
                              messages=list(map(message,t['failureMessages']))))
            callback[(path,i,name)] = tests[-1]
            statuses[t['status']] += 1
        files[path] = dict(status=suite['status'],message=message(suite.get('message')),tests=tests,
                           setup=[],operations=[],environment=env[path],traceSha256=digest([
                           suite.get('message'),[t['failureMessages'] for t in suite['assertionResults']]]))
    require(native['numTotalTests']==sum(statuses.values()), 'assertion count')
    audited = set()
    for row in rows(base/'audit.jsonl'):
        path = index[row.pop('file')]
        if row['protocol']=='setup-refusal-v1':
            files[path]['setup'].append(row)
            continue
        key = (path,row['index'],row['fullName'])
        require(row['protocol']=='native-operations-v2' and key in callback and key not in audited,key)
        audited.add(key)
        callback[key]['audit'] = row
    # Compare the official call counts even for callbacks not collected by Vitest.
    for r in target['cases']:
        files[r['file']]['operations'].append([r['name'],r['calls'],r['rejections'],r.get('surfaces',[])])
    info = dict(**identity,sha256=sha(root/'results.json'),evidence=receipt(root),
                vitestStatuses=dict(statuses),audits=len(audited),callbacks=len(target['cases']),
                missingFiles=sorted(x['path'] for x in target['missingFiles']),
                stockCounts=target['counts'],stockScored=target['scored'])
    return data,targets,files,info

a,ta,fa,ia = capture(prior,old)
b,tb,fb,ib = capture(out,candidate)
for field in ['pin','controlIdentity','referenceMode','environment','scoring','inventory','selection',
              'referenceQualifiedCallbacks','scoredPopulation','inventoryCallbacks','selectedFiles']:
    require(a[field]==b[field],field)
require(ta['mermaid-js/mermaid']==tb['mermaid-js/mermaid'], 'different upstream control cases')
require(fa.keys()==fb.keys(), 'different file IDs')
blocked = [r for r in tb[project]['cases'] if r['status']=='trident-blocked']
reasons = sorted({r['reason'] for r in blocked})
require(len(reasons)==1 and reasons[0].startswith('view not reviewed') and
        len(blocked)==b['referenceQualifiedCallbacks'] and ib['stockScored']['trident-blocked']==b['scoredPopulation'],
        'expected stock unreviewed status; inspect original results')
changed, traces, perFile = [], [], []
for path,x in fa.items():
    y = fb[path]
    fields = [k for k in x if k!='traceSha256' and x[k]!=y[k]]
    if fields: changed.append(path)
    if x['traceSha256']!=y['traceSha256']: traces.append(path)
    row = dict(file=path,changedFields=fields,traceChanged=path in traces,
               beforeDigest=digest(x),afterDigest=digest(y),assertions=[len(x['tests']),len(y['tests'])])
    if fields:
        row['details'] = {k:{'before':x[k],'after':y[k]} for k in fields if k!='tests'}
        forTests = lambda entry: unique(entry['tests'],lambda t:(t['name'],t['occurrence']))
        left,right = forTests(x),forTests(y)
        row['tests'] = [dict(name=k[0],occurrence=k[1],before=left.get(k),after=right.get(k))
                        for k in sorted(left.keys()|right.keys()) if left.get(k)!=right.get(k)]
    perFile.append(row)
summary = dict(kind='Unranked raw observation comparison. No model approval or rescoring.',
               controlIdentity=b['controlIdentity'],pin=b['pin'],selectedFiles=len(fa),stockReason=reasons[0],
               previous=ia,candidate=ib,rawChangedFiles=changed,fullTraceChangedFiles=traces)
result = json.dumps(dict(**summary,files=perFile),indent=2)+'\n'
if report.exists():
    require(report.read_text()==result, 'different report exists, preserved')
else:
    with report.open('x') as f:
        f.write(result)
print(json.dumps(summary,indent=2))
print(report)
