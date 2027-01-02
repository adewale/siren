// Run with node tests/loop-clearance.mjs [path/to/built/module.js].
// Check painted geometry separately from SVG equality. Pele's loop labels
// collide on all three examples, even where the surrounding layout fits.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import * as fc from 'fast-check';
import * as pele from 'pele';
import {readFixtures} from './differential.mjs';
import {checkSvg,now} from './runner.mjs';

const siren=await import(process.argv[2]?pathToFileURL(process.argv[2]):'@ade_oshineye/siren');
const numbers=s=>s.match(/-?\d+(?:\.\d+)?/g).map(Number);
function bounds(points){
  const x=points.filter((_,i)=>i%2===0),y=points.filter((_,i)=>i%2===1);
  return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)];
}
function overlap([l,t,r,b],[x,y,u,v]){
  // Coordinates are rounded to hundredths. Mere boundary contact is fine.
  return Math.min(r,u)-Math.max(l,x)>.01 && Math.min(b,v)-Math.max(t,y)>.01;
}
function collisions(boxes){
  return boxes.reduce((sum,a,i)=>sum+boxes.slice(i+1).filter(b=>overlap(a,b)).length,0);
}
function geometry(api,{source,id,labels,edges}){
  const {type,svg,width,height}=api.render(source,{now});
  assert.equal(type,'flowchart',id);
  const doc=checkSvg(svg,type);
  const groups=Array.from(doc.getElementsByTagName('g'));
  const select=kind=>groups.filter(g=>g.getAttribute('class')?.split(' ').includes(kind));
  const captions=select('pele-edge-label'),paths=select('pele-edge');
  assert.equal(captions.length,labels,id);
  assert.equal(paths.length,edges,id);
  const owners=new Set(paths.map(g=>g.getAttribute('data-id')));
  assert.equal(owners.size,edges,id+' duplicate edge');
  for(const g of captions)assert.ok(owners.delete(g.getAttribute('data-id')),id+' missing or repeated label owner');
  const boxes=captions.map(g=>{
    const rect=g.getElementsByTagName('rect')[0];
    const [x,y,w,h]=['x','y','width','height'].map(k=>Number(rect.getAttribute(k)));
    assert.ok(w>0 && h>0 && x>=0 && x+w<=width && y>=0 && y+h<=height,id);
    assert.ok(g.textContent.trim(),id);
    return [x,y,x+w,y+h];
  });
  const markers=paths.map(g=>{
    const marker=g.getElementsByTagName('path')[1];
    assert.equal(marker.getAttribute('class'),'pele-marker',id);
    const points=numbers(marker.getAttribute('d'));
    assert.equal(points.length,6,id);
    const box=bounds(points);
    assert.ok(box[0]>=0 && box[1]>=0 && box[2]<=width && box[3]<=height,id+' clipped marker');
    return box;
  });
  return {boxes,markers,paths};
}
function clear(row){
  const {id}=row;
  const {boxes,markers,paths}=geometry(siren,row);
  assert.equal(collisions(boxes),0,id+' overlapping labels');
  assert.equal(collisions(markers),0,id+' overlapping arrows');
  for(const box of boxes)assert.ok(!markers.some(m=>overlap(m,box)),id+' arrow through label');
  // A line or Bézier segment lies inside the bounds of both endpoints and
  // its control points. Require each segment to clear every caption.
  for(const g of paths){
    const path=g.getElementsByTagName('path')[0].getAttribute('d');
    assert.match(path,/^M[-\d., ]+(?:[LQC][-\d., ]+)+$/,id);
    let start=numbers(path.split(/[LQC]/)[0]);
    for(const [step] of path.matchAll(/[LQC][^LQC]+/g)){
      const pts=numbers(step);
      assert.equal(pts.length,({L:2,Q:4,C:6})[step[0]],id);
      const hull=bounds([...start,...pts]);
      for(const [x,y,u,v] of boxes){
        // Include a half-pixel stroke radius for zero-width axis segments.
        assert.ok(hull[2]<=x-.5 || hull[0]>=u+.5 || hull[3]<=y-.5 ||
          hull[1]>=v+.5,id+' path through label');
      }
      start=pts.slice(-2);
    }
  }
}

const fixtures=[...readFixtures('mermaid13'),...readFixtures('drawing')];
for(const [id,labels,edges] of [
  ['flowchart/baseline/edges/two-self-loops.mmd',6,10],
  ['grid/nightly-check/09-loop.mmd',3,3],
  ['drawing:90e78c1ed707e7e4',8,10]
]){
  const row={...fixtures.find(r=>r.id===id),id,labels,edges};
  const baseline=geometry(pele,row);
  assert.ok(collisions(baseline.boxes)>0,id+' reference no longer reproduces');
  clear(row);
}

// The bidirectional edge needs two arrows. The dotted edge points back
// at Top and must have its own arrow at the upper end.
const reverse=fixtures.find(r=>r.id==='drawing:e54c4b6195e240be');
function arrows(api){
  const {type,svg}=api.render(reverse.source,{now});
  const groups=Array.from(checkSvg(svg,type).getElementsByTagName('g'));
  const paths=groups.filter(g=>g.getAttribute('class')==='pele-edge')
    .map(g=>Array.from(g.getElementsByTagName('path')));
  assert.equal(paths.length,2);
  assert.equal(paths[0].length,3);
  const [line,...markers]=paths[1];
  assert.ok(line.hasAttribute('stroke-dasharray'));
  return markers.map(marker=>{
    assert.equal(marker.getAttribute('class'),'pele-marker');
    const [x,y]=numbers(marker.getAttribute('d'));
    const [x0,y0,,y1]=numbers(line.getAttribute('d'));
    assert.equal(x,x0);
    return y<y0 && y0<y1?'Top':'other';
  });
}
assert.deepEqual(arrows(pele),[]);
assert.deepEqual(arrows(siren),['Top']);

const word=fc.constantFrom('retry','connection','lost','state','reset','why','protocol');
const caption=fc.array(word,{minLength:1,maxLength:11}).map(a=>a.join(' '));
let checked=0;
for(const dir of ['TB','LR','BT','RL']){
  for(let count=2;count<=14;count++){
    const cases=await fc.sample(fc.array(caption,{minLength:count,maxLength:count}),{seed:749+checked,numRuns:6});
    for(const trial of cases){
      const loops=trial.map(label=>'Router -->|'+label+'| Router');
      const source=['flowchart '+dir,'A --> Router',...loops,'Router --> Done'].join('\n');
      clear({id:dir+' trial '+checked,labels:count,edges:count+2,source});
      checked++;
    }
  }
}
console.log('Self-loop clearance passed for 3 pinned and '+checked+' generated flowcharts');
