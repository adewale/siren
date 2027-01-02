// After npm test, run TZ=UTC node evaluation/svg-differences.mjs.
// The strict trace stays authoritative. The second draws below are controls
// on fresh inputs and never substitute for an observation in that trace.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {build} from 'esbuild';
import * as pele from 'pele';
import * as siren from '@ade_oshineye/siren';
import {checkout,lock,verifyCheckout} from '../tools/checkout.mjs';
import {artifacts} from '../tests/artifacts.mjs';
import {hash,traceFingerprint,compare} from '../tests/contract.mjs';
import {readFixtures} from '../tests/differential.mjs';
import {documents} from '../tests/edits.mjs';
import {checkSvg,now} from '../tests/runner.mjs';
import {verifyBands} from '../tests/bands.mjs';
import {boltDistances} from '../tests/bolt-geometry.mjs';
import {elements,id,numbers,rect,inspectPath,detours,verifyDetour,retry,verifyRetry} from '../tests/geometry-checks.mjs';

const read=path=>JSON.parse(readFileSync(path));
const run=read('dist/compatibility.json');
const pin=read('tests/issue-layouts.json');
verifyCheckout();
assert.equal(read('node_modules/pele/package.json').version,lock.tag);
assert.equal(new Date(now).getTimezoneOffset(),0,'Run under TZ=UTC');
assert.ok(['matched','incompatible'].includes(run.status),'Run npm test first');
assert.equal(run.reference,lock.commit);
assert.equal(run.reference,pin.reference);
assert.deepEqual(run.builds,artifacts(),'Build and replay must match');
assert.equal(run.moduleHash,run.builds['dist/index.js']);
assert.deepEqual(run.missing,[]);
assert.deepEqual(run,read(join(run.directory,'summary.json')));

function trace(suite){
  const data=read(join(run.directory,suite+'.json'));
  assert.equal(data.suite,suite);
  assert.deepEqual(data.summary,run.suites[suite]);
  assert.deepEqual(traceFingerprint(data),pin.suites[suite],suite);
  return data.rows;
}
function count(rows){
  const accepted=rows.filter(r=>r.expected);
  const exact=accepted.filter(r=>r.actual===r.expected).length;
  return {total:rows.length,accepted:accepted.length,exact,changed:accepted.length-exact,rejected:rows.length-accepted.length};
}
const suites={},seen=new Map(),records=[];
for(const suite of ['documentation','trident','drawing','mermaid13']){
  const rows=trace(suite);
  const canvas=trace(suite==='documentation'?'chromium':'chromium-'+suite);
  const inputs=suite==='documentation'?documents():readFixtures(suite);
  assert.equal(rows.length,inputs.length);
  assert.equal(rows.length,canvas.length);
  for(const [i,row] of rows.entries()){
    const {id,source}=inputs[i],key=hash(source);
    for(const r of [row,canvas[i]]){
      assert.equal(r.id,id);
      assert.equal(r.sourceHash,key,id);
      assert.equal(!!r.expected,!!r.actual,id);
      assert.ok(r.differences.every(field=>['width','height','svg'].includes(field)),id);
      assert.equal(r.differences.length>0,r.expected!==r.actual,id);
    }
    assert.equal(!!row.expected,!!canvas[i].expected,id+' divergent host decisions');
    const signature=[row.expected,row.actual,canvas[i].expected,canvas[i].actual];
    if(!seen.has(key))seen.set(key,{...row,source,signature,ids:[]});
    const item=seen.get(key);
    assert.equal(item.source,source);
    assert.deepEqual(item.signature,signature,id+' disagrees with repeated source');
    item.ids.push(suite+'/'+id);
  }
  records.push(...rows);
  suites[suite]=count(rows);
}

// Only strings containing pictographs, flags or keycaps get reference advances.
// A negative return asks Blood to keep its normal measurement for the rest.
const {outputFiles}=await build({entryPoints:[join(checkout,'src/text/measurer.ts')],bundle:true,format:'esm',write:false});
const {metricsMeasurer}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const emoji={width(text,size,style){
  return /[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u.test(text)?metricsMeasurer.width(text,size,style):-1;
}};

const group=(doc,kind,key)=>elements(doc,kind).find(e=>id(e)===key);
const path=e=>e.getElementsByTagName('path')[0].getAttribute('d');
const close=(x,y)=>Math.abs(x-y)<0.02;
function architecture(row,a,b){
  const services=detours.get(row.id.replace(/^architecture\//,'').replace(/\.mmd$/,''))??
    ({'docs/syntax/all-examples.md:1668':['web-api/mobile'],
      'architecture/baseline/config/icon-size-and-padding.mmd':['server-out/db']})[row.id];
  if(services){
    verifyDetour(row.id,services,a.svg,b.svg);
    return {cause:'service detour',services};
  }
  // In the two remaining fixtures the unrelated obstacle is a junction.
  // Test the junction circle itself. The three paths may share end stubs.
  const distance=svg=>{
    const doc=checkSvg(svg,'architecture'),junction=group(doc,'junction','j1');
    const [x,y]=numbers(junction.getAttribute('transform'));
    const circle=junction.getElementsByTagName('circle')[0];
    const cx=x+Number(circle.getAttribute('cx')),cy=y+Number(circle.getAttribute('cy'));
    const d=path(group(doc,'edge','s1-s4'));
    let min=Infinity;
    inspectPath(d,(x,y)=>{min=Math.min(min,Math.hypot(x-cx,y-cy))});
    return min-Number(circle.getAttribute('r'));
  };
  assert.ok(distance(a.svg)<0 && distance(b.svg)>0,row.id);
  return {cause:'junction detour'};
}

function labelOverlaps(doc){
  const boxes=elements(doc,'edge-label').map(e=>rect(e.getElementsByTagName('rect')[0]));
  let pairs=0;
  for(const [i,[x,y,w,h]] of boxes.entries()){
    for(const [u,v,s,t] of boxes.slice(i+1)){
      if(x<u+s && u<x+w && y<v+t && v<y+h)pairs++;
    }
  }
  return pairs;
}

// Read placed boxes from emitted SVG, never from the layout implementation.
function boxes(doc){
  const result=new Map();
  for(const node of [...elements(doc,'node'),...elements(doc,'cluster')]){
    const [dx=0,dy=0]=numbers(node.getAttribute('transform')??'');
    const [x,y,w,h]=rect(node.getElementsByTagName('rect')[0]);
    result.set(id(node),[dx+x,dy+y,dx+x+w,dy+y+h]);
  }
  return result;
}
function on([x,y],[l,t,r,b]){
  return x>=l-.02 && x<=r+.02 && y>=t-.02 && y<=b+.02 &&
    (close(x,l)||close(x,r)||close(y,t)||close(y,b));
}
function attached(doc,boxes,{start,end,id}){
  const edge=group(doc,'edge',id);
  const [marker]=elements(edge,'marker');
  const from=numbers(path(edge)),to=numbers(marker.getAttribute('d'));
  return on(from,boxes.get(start)) && on(to,boxes.get(end));
}
function groupLinks(row,a,b,model){
  const before=boxes(a),after=boxes(b);
  const related=(start,end)=>model.subgraphs.some(g=>start===g.id&&g.nodes.includes(end));
  const links=model.edges.filter(e=>related(e.start,e.end)||related(e.end,e.start));
  if(links.length){
    for(const edge of links){
      assert.ok(!attached(a,before,edge),row.id);
      assert.ok(attached(b,after,edge),row.id);
    }
    return {cause:'member endpoints',edges:links.map(e=>e.id)};
  }
  // For nested frames, compare the closest child above and below, and
  // independently require the new frame to contain every direct child.
  const gaps=boxes=>model.subgraphs.flatMap(g=>{
    const [l,t,r,b]=boxes.get(g.id),children=g.nodes.map(id=>boxes.get(id));
    for(const [x,y,u,v] of children)assert.ok(l<=x&&t<=y&&r>=u&&b>=v,row.id);
    return [Math.min(...children.map(c=>c[1]-t)),Math.min(...children.map(c=>b-c[3]))];
  });
  const earlier=gaps(before),later=gaps(after);
  assert.ok(earlier.some((gap,i)=>close(gap-later[i],20)),row.id);
  const [w,h]=row.dimensions.pele,[width,height]=row.dimensions.siren;
  assert.ok(w===width&&h>height,row.id);
  return {cause:'frame spacing',heightSaved:h-height};
}

function explain(row){
  const {source,type,id:key,signature:[,,left,right]}=row;
  const a=pele.render(source,{now}),b=siren.render(source,{now});
  assert.equal(hash(a.svg),row.expected,key);
  assert.equal(hash(b.svg),row.actual,key);
  assert.deepEqual(compare(a,b),row.differences,key);
  if(left===right){
    assert.ok(left,key+' Chromium rejection');
    assert.deepEqual(compare(a,siren.render(source,{now,measurer:emoji})),[],key);
    return {cause:'emoji advances'};
  }
  if(type==='gantt'){
    // Preserve all other front matter. Ignore only the palette keys and
    // separately verify that the original drawings differ only in paint.
    const plain=source.replace(/\b(theme(?:Variables)?)(?=\s*["']?:)/g,'ignored$1');
    assert.deepEqual(compare(a,pele.render(plain,{now})),[],key);
    assert.deepEqual(compare(a,siren.render(plain,{now})),[],key);
    const geometry=svg=>svg.replace(/ (?:stroke|fill|fill-opacity)="[^"]*"/g,'')
      .replace(/;(?:background-color|--_(?:bg|fg|m|l|b)):#[a-fA-F\d]+/g,'');
    assert.equal(geometry(b.svg),geometry(a.svg),key);
    return {cause:'Gantt paint'};
  }
  if(type==='architecture')return architecture(row,a,b);
  if(type==='sankey'){
    const links=verifyBands(b.svg,a.svg);
    assert.throws(()=>verifyBands(a.svg),/ribbon .* outside /,key);
    return {cause:'ribbon containment',links:links.length};
  }
  if(/<(?:s|strike|del)>/.test(source)){
    const plain=source.replace(/<\/?(?:s|strike|del)>/g,'');
    assert.deepEqual(compare(a,siren.render(plain,{now})),[],key);
    assert.match(b.svg,/text-decoration="[^"]*line-through"/);
    assert.doesNotMatch(a.svg,/text-decoration="[^"]*line-through"/);
    return {cause:'strikethrough'};
  }
  assert.equal(type,'flowchart');
  const first=checkSvg(a.svg,type),last=checkSvg(b.svg,type);
  for(const kind of ['node','cluster','edge','edge-label']){
    const members=doc=>elements(doc,kind).map(e=>[id(e),e.textContent]).sort();
    assert.deepEqual(members(first),members(last),key);
  }
  const model=pele.parse(source);
  if(elements(first,'shape-bolt').length){
    const errors=svg=>boltDistances(svg,()=>model).map(p=>Math.abs(p.delta));
    const initial=errors(a),final=errors(b);
    assert.ok(initial.length && initial.length===final.length);
    assert.ok(initial.every(d=>d>5)&&final.every(d=>d<.01),key);
    return {cause:'bolt outline',terminals:initial.length};
  }
  if(source.includes('<-.-')){
    assert.deepEqual(compare(a,siren.render(source.replace('<-.-','-.-'),{now})),[],key);
    assert.equal(elements(last,'marker').length,elements(first,'marker').length+1);
    const dotted=elements(last,'edge').find(e=>e.getElementsByTagName('path')[0].hasAttribute('stroke-dasharray'));
    const [x,y,,endY]=numbers(path(dotted));
    const [tipX,tipY]=numbers(elements(dotted,'marker')[0].getAttribute('d'));
    assert.ok(tipX===x && tipY<y && y<endY,key+' dotted arrow must point up');
    return {cause:'reverse marker'};
  }
  if(key===retry){
    verifyRetry(a.svg,b.svg);
    return {cause:'clear retry'};
  }
  if(model.edges.some(e=>e.start===e.end)){
    const overlaps=labelOverlaps(first);
    assert.ok(overlaps>0 && !labelOverlaps(last),key);
    return {cause:'loop labels',overlaps};
  }
  return groupLinks(row,first,last,model);
}

const unique=[...seen.values()];
const changed=unique.filter(r=>r.expected!==r.actual);
const examples=changed.map(row=>({
  sourceHash:row.sourceHash,ids:row.ids,type:row.type,fields:row.differences,
  pele:row.expected,siren:row.actual,...explain(row)
}));
const countBy=key=>Object.fromEntries(Object.entries(Object.groupBy(examples,r=>r[key]))
  .map(([k,rows])=>[k,rows.length]).sort());
const hashes=key=>new Set(changed.map(r=>r[key])).size;
console.log(JSON.stringify({
  revision:run.revision,reference:run.reference,moduleHash:run.moduleHash,now,
  suites,records:count(records),sources:count(unique),
  changedDimensions:changed.filter(r=>r.differences.length>1).length,
  chromiumChanged:unique.filter(({signature:[,,a,b]})=>a!==b).length,
  distinctOutputs:{pele:hashes('expected'),siren:hashes('actual'),
    pairs:new Set(changed.map(r=>r.expected+r.actual)).size},
  families:countBy('type'),causes:countBy('cause'),examples
},null,2));
