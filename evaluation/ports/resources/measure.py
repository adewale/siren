"""Measure the common successful documents across the pinned port adapters.

Run from the Siren root. See README.md. A verification run checks every
rendered SVG against its port's existing hash before any timing starts.
"""
import argparse
from collections import Counter
import gzip
import hashlib
import json
import math
import os
from pathlib import Path
import platform
import re
import statistics
import struct
import subprocess
import time

HERE = Path(__file__).resolve().parent
DATA = Path('docs/data/performance')
DIST = Path('dist/ports')
SUITES = ('documents', 'drawing', 'trident', 'mermaid13')
NUMBER = struct.Struct('<I')
NOW = 1768478400000
SEED = 424242
RUST = {'Pelers':'pelers', 'PelagoRaw':'pelagoraw', 'Hexuria':'pele'}
RELEASE = {'MoonBit':'plugin.wasm', 'Nimaki':'nimaki.js'}
NATIVE = {'Blood':'siren', 'Go':'go', 'Rust':'rust', 'Hexuria':'hexuria',
          'PelagoRaw':'pelago', 'Pelers':'pelers', 'Dart':'dart'}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def canonical(items):
    return (json.dumps(items, ensure_ascii=False, separators=(',', ':'))+'\n').encode()


def load(path):
    return json.loads(path.read_bytes())


def exact_hash(value):
    return isinstance(value, str) and re.fullmatch(r'[0-9a-f]{64}', value)


def observations(args, ports, extra):
    # Preserve duplicates and order. Check every ID and source digest, then
    # derive eligibility from the previously recorded headless runs.
    assert load(DIST/'summary.json') == ports
    assert ports['now'] == extra['now'] == NOW
    assert ports['reference'] == extra['reference'] == load(Path('upstream.lock'))['commit']
    docs = []
    for file in sorted((args.pele/'tests/corpus').glob('*-docs.json')):
        for i, text in enumerate(load(file)):
            data = text.encode()
            sha = digest(data)
            docs.append((f'{file.name.removesuffix("-docs.json")}-{i}-{sha[:12]}',sha,data))
    def traces(root,key):
        return [row for s in SUITES for row in load(root/(s+'-'+key+'.json'))]
    base = [r[:3] for r in traces(DIST,'Siren')]
    assert digest(canonical(base)) == extra['referenceRowsSha256']
    assert len(docs)==522
    assert [r[:2] for r in base[:522]] == [[i,h] for i,h,_ in docs]
    expected = {'Pele':[r[2] for r in base[:522]]}
    for key in [*ports['suites']['documents']['ports'], *RELEASE, *RUST]:
        if key in RUST:
            rows=load(args.rust/(RUST[key]+'.json'))
        else:
            rows=traces(args.release if key in RELEASE else DIST,key)
        assert [r[:3] for r in rows]==base,key
        if key in extra['results']:
            assert digest(canonical(rows))==extra['results'][key]['rowsSha256'],key
        expected[key]=[r[3] for r in rows[:522]]
    expected['Blood']=expected['Addon']=expected['Siren']
    if args.wide:
        del expected['Rust']
    common=[i for i in range(len(docs)) if all(exact_hash(v[i]) for v in expected.values())]
    assert len(common)==(521 if args.wide else 247)
    return docs,common,expected


def payload_info(files, runtime):
    payload=[]
    for file in files:
        buf=file.read_bytes()
        payload.append(dict(file=file.name,sha256=digest(buf),bytes=len(buf),
                            gzip9=len(gzip.compress(buf,compresslevel=9,mtime=0))))
    return {'files':payload,'runtime':runtime,
            'bytes':sum(f['bytes'] for f in payload),'gzip9':sum(f['gzip9'] for f in payload)}


def adapters(args,ports,extra):
    ond=args.npm/'node_modules/ondine/dist'
    node=load(DATA/'node-ports.json')['modules']
    assets={
        'Pele':[Path(node['pele']['file'])],
        'Siren':[Path('dist/index.js')],
        'Addon':[Path(node['native'][k]['file']) for k in ('library','fallback')],
        'Ondine':[ond/p for p in ['compiler/index.js','Render.js','internal/Wasm.js','internal/all.fast.generated.wasm']],
        'Bezel':[args.bezel],
        **{k:[args.release/name] for k,name in RELEASE.items()},
        **{k:[args.bin/name] for k,name in NATIVE.items() if not args.check or k in args.check},
    }
    assets['Addon'].insert(0,Path('dist/native.js'))
    if args.wide:
        assets.pop('Rust',None)
    programs={}
    metadata={}
    for k,files in assets.items():
        if k in NATIVE:
            programs[k]=[files[0].resolve()]
        else:
            programs[k]=['node',HERE/'worker.mjs',k,args.release if k in RELEASE else files[0]]
        metadata[k]=payload_info(files, 'native' if k in NATIVE else 'Node')
    sizes=ports['sizes']
    for key,peer in [('Siren','Siren'),('Pele','Pele'),('Bezel','BezelAdapter')]:
        assert metadata[key]['files'][0]['sha256']==sizes[peer]['sha256']
    for key in RELEASE:
        assert metadata[key]['files'][0]['sha256']==extra['results'][key]['binarySha256']
    assert metadata['Ondine']['files'][-1]['sha256']==sizes['OndineSpeed']['sha256']
    assert metadata['Ondine']['files'][0]['sha256']==node['ondine']['digest']
    assert [f['sha256'] for f in metadata['Addon']['files']]==[
        node['native']['digest'],node['native']['library']['digest'],node['native']['fallback']['digest']]
    if args.all:
        from extend import KEYS, assets as extension_assets
        for key in KEYS:
            programs[key]=[args.bin/key]
            metadata[key]=extension_assets(args.bin,key)
    return programs,metadata


def shuffled(indices,seed):
    result=indices.copy()
    for end in range(len(result)-1,0,-1):
        seed=(seed*1664525+1013904223) & 0xffffffff
        other=(seed*(end+1))>>32
        result[end],result[other]=result[other],result[end]
    return result


def framed(docs,indices):
    return b''.join(NUMBER.pack(len(docs[i][2]))+docs[i][2] for i in indices)


def verified_outputs(command,docs,indices):
    hashes=[]
    data=subprocess.check_output([*command,'--verify'],input=framed(docs,indices),timeout=120)
    offset=total=0
    for i in indices:
        size,=NUMBER.unpack_from(data,offset)
        offset+=4
        svg=data[offset:offset+size]
        assert len(svg)==size and svg.startswith(b'<svg'),(command,docs[i][0])
        hashes.append(digest(svg))
        offset+=size
        total+=size
    assert offset==len(data)
    return total,hashes


def verify(command,docs,indices,expected):
    total,hashes=verified_outputs(command,docs,indices)
    for i,sha in zip(indices,hashes,strict=True):
        assert sha==expected[i],(command,docs[i][0],sha,expected[i])
    return total


def sample(peak,command,payload,total):
    p=subprocess.run([peak,*command],input=payload,capture_output=True,timeout=135)
    assert p.returncode==0,(command,p.stderr[:800])
    result=json.loads(p.stdout)
    assert result['bytes']==total,(command,result['bytes'],total)
    assert len(result['times'])==7 and all(math.isfinite(t) and t>0 for t in result['times'])
    match=re.fullmatch(rb'peakKiB=(\d+)\n',p.stderr)
    assert match,(command,p.stderr[:800])
    return {'timesMs':result['times'],'peakKiB':int(match[1])}


def measure_panel(programs,meta,docs,common,peak,paired):
    order=list(programs)
    count=len(order)
    rounds=[]
    # Original panels use a complete rotation. For the larger panel,
    # balance position within each pair by reversing a seeded permutation.
    num_rounds=8 if paired else count
    for r in range(num_rounds):
        if paired:
            run=shuffled(order,2*SEED+r//2)
            if r%2: run.reverse()
        else:
            shift=r if count%2 else r-r%2
            run=order[shift:]+order[:shift]
            if not count%2 and r%2: run.reverse()
        ids=shuffled(common,SEED+r)
        payload=framed(docs,ids)
        start=time.monotonic()
        row={'seed':SEED+r,'order':run,'inputSha256':digest(payload),'samples':{}}
        for name in run:
            row['samples'][name]=sample(peak,programs[name],payload,meta[name]['svgBytes'])
        rounds.append(row)
        print('round',r+1,'of',num_rounds,'elapsed',round(time.monotonic()-start,2),flush=True)
    for name in programs:
        assert sum(r['order'].index(name) for r in rounds)*2==(count-1)*num_rounds
        obs=[r['samples'][name] for r in rounds]
        medians=[statistics.median(o['timesMs']) for o in obs]
        meta[name].update(medianMs=statistics.median(medians),rangeMs=[min(medians),max(medians)],
                         peakKiB=statistics.median(o['peakKiB'] for o in obs))
        print(name,round(meta[name]['medianMs'],2),meta[name]['peakKiB'],meta[name]['gzip9'])
    return rounds


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    for name in ('bin','release','npm','rust','bezel','pele'):
        parser.add_argument('--'+name,required=True,type=Path)
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument('--wide',action='store_true',help='521 draws, excluding the eight-family subset port')
    mode.add_argument('--all',action='store_true',help='include the extension renderers, four paired orders')
    parser.add_argument('--check',nargs='*',help='verify specific workers (default all), without timing')
    args=parser.parse_args()
    if not __debug__ or os.environ.get('TZ')!='UTC' or platform.system()!='Linux':
        raise RuntimeError('Use Linux, TZ=UTC and Python without -O')
    ports,extra=load(DATA/'ports.json'),load(DATA/'extra-ports.json')
    docs,common,expected=observations(args,ports,extra)
    programs,meta=adapters(args,ports,extra)
    if args.all:
        from extend import KEYS, OUT
        for key in KEYS:
            summary=load(OUT/(key+'-summary.json'))
            rows=load(OUT/(key+'.json'))
            assert digest(canonical(rows))==summary['rowsSha256']
            assert digest(canonical([row[:3] for row in rows]))==extra['referenceRowsSha256']
            for field in ('files','runtime','bytes','gzip9'):
                assert meta[key][field]==summary[field],key
            expected[key]=[row[3] for row in rows[:522]]
            meta[key].update({field:summary[field] for field in ('suites','total','rowsSha256','faults')})
        common=[i for i in common if all(exact_hash(expected[k][i]) for k in KEYS)]
        assert common
    if not args.check:
        assert set(programs)==set(expected)
    for name in args.check or programs:
        total=verify(programs[name],docs,common,expected[name])
        meta[name].update(svgBytes=total,outputHashes=digest(canonical([expected[name][i] for i in common])))
        print('verified', name,len(common),total,flush=True)
    if args.check is not None:
        return
    rounds=measure_panel(programs,meta,docs,common,args.bin/'peak',args.all)
    _,after=adapters(args,ports,extra)
    assert after.keys()==meta.keys()
    for name,v in after.items():
        assert v['files']==meta[name]['files']
    report={'reference':ports['reference'],'referenceRowsSha256':extra['referenceRowsSha256'],
            'node':subprocess.check_output(['node','-v'],text=True).strip(),'linux':platform.release(),
            'arch':platform.machine(),'cpu':next(s.split(':',1)[1].strip() for s in Path('/proc/cpuinfo').read_text().splitlines() if s.startswith('model name')),
            'clockMs':NOW,'warmups':3,'batches':7,'cases':len(common),
            'families':Counter(docs[i][0].rsplit('-',2)[0] for i in common),
            'ids':[docs[i][0] for i in common],'engines':meta,'rounds':rounds}
    dest=Path('dist/resources-wide.json' if args.wide else 'dist/resources.json')
    if args.all:
        dest=Path('dist/resources-all.json')
    dest.write_text(json.dumps(report,indent=2)+'\n')


if __name__=='__main__':
    main()
