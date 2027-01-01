// Visual replay of retained Trident outputs. Pair only outputs from a
// completed and independently verified trident-drawing.mjs comparison.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {inputs,digest} from './inputs.mjs';
import {readFixtures} from '../tests/differential.mjs';

export function reviewInputs() {
  const args=process.argv.slice(2);
  if(!args.length) return {...inputs(),name:'visual',gallery:'comparison'};
  assert.equal(args.length,2,'Expected two Trident drawing directories');
  const report=JSON.parse(readFileSync('dist/drawing.json'));
  function load(dir,engine){
    const bytes=readFileSync(join(dir,'results.json'));
    assert.equal(digest(bytes),report[engine].drawingSha256);
    const outputs=new Map(JSON.parse(bytes).outputs.map(o=>[o.caseId,o]));
    return (id,source)=>{
      const row=outputs.get(id);
      if(!row) return;
      assert.equal(row.sourceSha256,digest(source));
      const svg=gunzipSync(readFileSync(join(dir,'outputs',row.outputSha256+'.gz'))).toString();
      assert.equal(row.outputSha256,digest(svg));
      const [,w,h]=svg.match(/ width="(\d+)" height="(\d+)"/);
      return {svg,width:Number(w),height:Number(h)};
    };
  }
  const a=load(args[0],'pele'),b=load(args[1],'siren'),cases=[],missing=[];
  const count=new Map();
  for(const {id,source,family:type} of readFixtures('drawing')) {
    const pele=a(id,source),siren=b(id,source);
    if(!pele || !siren){missing.push(id);continue}
    const index=count.get(type)??0;
    count.set(type,index+1);
    cases.push({id,source,type,index,pele,siren});
  }
  assert.equal(cases.length,report.svg.identical+report.svg.different.length);
  assert.equal(cases.length+missing.length,report.cases);
  assert.equal(cases.filter(c=>c.pele.svg===c.siren.svg).length,report.svg.identical);
  return {cases,missing,name:'drawing-visual',gallery:'drawing-comparison',lock:{tag:report.pele.version},
    revision:report.siren.revision,jsSha256:report.siren.artifactSha256};
}
