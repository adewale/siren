// node tests/layout-geometry.mjs [path/to/built/index.js]
// No reference SVG. Read painted objects and validate them against topology.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import * as fc from 'fast-check';
import {checkSvg,now} from './runner.mjs';

const target=process.argv[2];
const draw=
  await import(target ? pathToFileURL(target) : '@adewale/siren').then(api=>s=>api.render(s,{now}).svg);
const numbers=s=>Array.from(s.matchAll(/-?\d+(?:\.\d+)?/g),m=>Number(m[0]));
const elements=(doc,cls)=>Array.from(doc.getElementsByTagName('*')).filter(e=>
  (e.getAttribute('class')??'').split(' ').includes('pele-'+cls));
const id=e=>e.getAttribute('data-id');
const rect=e=>['x','y','width','height'].map(k=>Number(e.getAttribute(k)));
const options={seed:872315,numRuns:72};
const direction=fc.constantFrom('TB','LR','BT','RL');

// Shrink the records before materializing IDs. Parent k is always an
// earlier vertex. Removing a branch shortens and reindexes the spine and
// remaps optional chords. The cycle, fan, parallel pair, loop and two
// nested frames survive every shrink, even when both arrays become empty.
const connected=fc.record({
  dir:direction, degree:fc.integer({min:3,max:10}),
  branches:fc.array(fc.tuple(fc.nat(24),fc.boolean()),{maxLength:6}),
  chords:fc.array(fc.tuple(fc.nat(24),fc.nat(24)),{maxLength:4}),
  double:fc.boolean(), painted:fc.boolean(),
});
function graph({dir,degree,branches,chords,double,painted}) {
  const n=degree+1+branches.length;
  const nodes=Array.from({length:n},(_,i)=>'N'+i);
  const links=[[1,0,'-->'],[1,0,'--o'],[2,1,'-->'],[0,2,'-->'],[0,0,'-->']];
  for(let i=3;i<=degree;i++)links.push([i,0,double?'<-->':'--x']);
  branches.forEach(([parent,flip],k)=>{
    const i=k+degree+1;
    links.push(flip?[i,parent%i,'-->']:[parent%i,i,'-->']);
  });
  for(const [a,b] of chords)links.push([a%n,b%n,'-->']);
  const source=['flowchart '+dir,'subgraph Outer','subgraph Inner','N0@{ shape: tri }','N1','end',
    'N2','end',...nodes.slice(3),...links.map(([a,b,op],i)=>
      'N'+a+' '+op+(i===4?'|retry|':'')+' N'+b)];
  if(painted)source.push('style Outer fill:#000','style Inner fill:#fff3');
  return {source:source.join('\n'),nodes,links};
}
fc.assert(fc.property(connected.map(graph),({source,nodes,links})=>{
  const doc=checkSvg(draw(source),'flowchart');
  assert.deepEqual(elements(doc,'node').map(id).sort(),[...nodes].sort());
  assert.deepEqual(elements(doc,'cluster').map(id).sort(),['Inner','Outer']);
  const edges=elements(doc,'edge');
  assert.equal(new Set(edges.map(id)).size,links.length);
  const observed=edges.map(e=>{
    const d=e.getElementsByTagName('path')[0].getAttribute('d');
    assert.match(d,/^M[-.\d,]+[LCQ]/);
    return id(e).replace(/_\d+$/,'')+'/'+elements(e,'marker').length;
  });
  const expected=links.map(([a,b,op])=>'L_N'+a+'_N'+b+'/'+(op==='<-->'?2:1));
  assert.deepEqual(observed.sort(),expected.sort());
}),options);

// Endpoint positions must be distinct even on pointed outlines. Read
// marker paint from the final SVG, independently of the layout records.
for(const dir of ['TB','LR','BT','RL'])for(const shape of ['tri','flip-tri','bolt','diam','circle']){
  const doc=checkSvg(draw('flowchart '+dir+'\nA --> B@{ shape: '+shape+' }\nC --o B'),'flowchart');
  const marks=elements(doc,'marker');
  assert.equal(marks.length,2);
  const axis=dir==='LR'||dir==='RL'?1:0;
  const circle=marks.find(m=>m.localName==='circle');
  const centre=Number(circle.getAttribute(axis?'cy':'cx'));
  const radius=Number(circle.getAttribute('r'));
  const triangle=marks.find(m=>m.localName==='path');
  const coords=numbers(triangle.getAttribute('d')).filter((_,i)=>i%2===axis);
  assert.ok(centre-radius>Math.max(...coords)||centre+radius<Math.min(...coords),dir+' '+shape);
}

// Sample every segment in emitted coordinates. M, L, Q, C are the
// supported flow edge command set. Reject any unexpected syntax.
function inspectPath(d,check) {
  const parts=d.match(/[MLQC][-.\d, ]+/g);
  assert.equal(parts.join(''),d);
  let prev;
  for(const part of parts){
    const values=numbers(part), points=[];
    for(let i=0;i<values.length;i+=2)points.push(values.slice(i,i+2));
    assert.equal(points.length,{M:1,L:1,Q:2,C:3}[part[0]]);
    if(prev)for(let k=0;k<=64;k++){
      let p=[prev,...points];
      const t=k/64;
      while(p.length>1)p=p.slice(1).map(([x,y],j)=>[p[j][0]*(1-t)+x*t,p[j][1]*(1-t)+y*t]);
      check(...p[0]);
    }
    prev=points.at(-1);
  }
}
function fan(dir,degree,label,reversed){
  const links=Array.from({length:degree},(_,i)=>reversed?'N'+i+'-->B':'B-->N'+i);
  const source=['flowchart '+dir,reversed?'B-->A':'A-->B',...links,'B-->|'+label+'|B'].join('\n');
  const doc=checkSvg(draw(source),'flowchart');
  const [caption]=elements(doc,'edge-label');
  const [left,top,w,h]=rect(caption.getElementsByTagName('rect')[0]);
  const paths=elements(doc,'edge').filter(e=>!id(e).startsWith('L_B_B_'));
  assert.equal(paths.length,degree+1);
  for(const path of paths)inspectPath(path.getElementsByTagName('path')[0].getAttribute('d'),(x,y)=>{
    assert.ok(x<=left||x>=left+w||y<=top||y>=top+h,id(path)+' inside loop caption\n'+source);
  });
}
fan('RL',3,'temporarily skipped',false);
fc.assert(fc.property(direction,fc.integer({min:2,max:10}),fc.boolean(),
  fc.constantFrom('temporarily skipped','XXXXXXXXXXXXXXXXXXXXXX','a<br/>b<br/>c<br/>d'),(d,n,r,l)=>fan(d,n,l,r)),options);

function ribbons(values,reversed) {
  const inputs=values.map((weight,i)=>reversed?'N'+i+',Hub,'+weight:'Hub,N'+i+','+weight);
  const doc=checkSvg(draw('sankey-beta\n'+inputs.join('\n')),'sankey');
  const bars=new Map(elements(doc,'sankey-node').map(e=>[id(e),rect(e)]));
  const paths=elements(doc,'sankey-link');
  assert.equal(paths.length,values.length);
  const bands=[];
  for(const p of paths){
    const [a,b]=id(p).split('->');
    const coords=numbers(p.getAttribute('d'));
    assert.equal(coords.length,16);
    for(const [name,x,u,v] of [[a,coords[0],coords[1],coords[15]],[b,coords[6],coords[7],coords[9]]]){
      const [l,t,w,h]=bars.get(name);
      assert.ok(Math.abs((name===a?l+w:l)-x)<0.011);
      assert.ok(t<=u+1e-6 && u+0.999999<=v && v<=t+h+1e-6);
      if(name==='Hub')bands.push([u,v]);
    }
  }
  bands.sort((a,b)=>a[0]-b[0]);
  for(let i=1;i<bands.length;i++)assert.equal(bands[i-1][1],bands[i][0]);
}
ribbons([1000000,1,1],false);
fc.assert(fc.property(fc.array(fc.integer({min:1,max:100}),{minLength:2,maxLength:16}),fc.boolean(),
  (small,rev)=>ribbons([1000000,...small],rev)),options);
console.log('Passed connected topology, loop-caption clearance and Sankey endpoint geometry.');
