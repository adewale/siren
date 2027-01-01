// Compare official, hash-pinned release artifacts to Pele observations made
// by evaluation/ports.mjs. Run from the Siren root, with TZ=UTC.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {releasedRenderer} from './releases.mjs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

const key=process.argv[3];
assert.ok(['Nimaki','MoonBit'].includes(key),'Usage: node evaluation/ports/portable.mjs PATH Nimaki|MoonBit');
const directory=resolve(process.argv[2]);
const now=Date.UTC(2026,0,15,12);
const pin='3a2f075ee0c3d914f0fad3545fc0f193693975ac';
const summary=JSON.parse(readFileSync('dist/ports/summary.json'));
assert.equal(summary.now,now);
assert.equal(summary.reference,pin);
assert.equal(JSON.parse(readFileSync('upstream.lock')).commit,pin);
const hash=x=>createHash('sha256').update(x).digest('hex');
const draw=releasedRenderer(key,directory,now);
const {documents}=await import(pathToFileURL(resolve('tests/edits.mjs')));
const {readFixtures}=await import(pathToFileURL(resolve('tests/differential.mjs')));
const errors=['syntax','semantic','limit','unsupported-diagram'];
const stats={};
for(const name of ['documents','drawing','trident','mermaid13']){
  const inputs=name==='documents'?documents():readFixtures(name);
  // Third column is the raw Pele SVG digest or rejection code. The fourth
  // column is Siren's observation, which this comparison never reads.
  const references=JSON.parse(readFileSync('dist/ports/'+name+'-Siren.json'));
  assert.equal(inputs.length,references.length);
  const m=stats[name]={total:inputs.length,drawn:0,exactSvg:0,faults:[],sameErrorCode:0,bothRejected:0,onlyCandidate:0,onlyPele:0};
  const data=inputs.map(({source,id},i)=>{
    const [refid,refhash,ref]=references[i];
    assert.equal(id,refid);
    assert.equal(hash(source),refhash);
    assert.ok(errors.includes(ref)||/^[a-f0-9]{64}$/.test(ref));
    let r;
    try { r=draw(source) } catch(e) { r={error:e} }
    const code=r?.error?.code, ok=typeof r?.svg==='string'&&r.svg.startsWith('<svg');
    if(!ok&&!errors.includes(code)){
      const fault=String(r?.error?.message||r?.error||'missing result').slice(0,120);
      m.faults.push([id,fault]);
      return [id,refhash,ref,{fault}];
    }
    const obs=ok?hash(r.svg):code;
    if(ok)m.drawn++;
    if(ref===obs)m[ok?'exactSvg':'sameErrorCode']++;
    if(ref.length===64&&!ok)m.onlyPele++;
    if(ref.length!==64)m[ok?'onlyCandidate':'bothRejected']++;
    return [id,refhash,ref,obs];
  });
  writeFileSync(join(directory,name+'-'+key+'.json'),JSON.stringify(data)+'\n');
  console.log(key,name,{...m,faults:m.faults.length});
  if(m.faults.length)process.exitCode=1;
}
writeFileSync(join(directory,key+'.json'),JSON.stringify(stats,null,2)+'\n');
