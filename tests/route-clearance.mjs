// #138. Treat route geometry as an independent correctness question.
// Pele 1.13.0 crosses unrelated services in this nested Azure diagram.
import assert from 'node:assert/strict';
import * as pele from 'pele';
import * as siren from '@ade_oshineye/siren';
import {readFixtures} from './differential.mjs';
import {checkSvg} from './runner.mjs';

const {source}=readFixtures('upstream').find(r=>r.id==='combined-47ef2c5c4aee');
function drawing(api){
  const {type,svg}=api.render(source);
  const doc=checkSvg(svg,type);
  const groups=Array.from(doc.getElementsByTagName('g'));
  const index=part=>new Map(groups.filter(g=>g.getAttribute('class')?.split(' ').includes(part))
    .map(g=>[g.getAttribute('data-id'),g]));
  const sites=index('pele-service');
  const edges=index('pele-edge');
  assert.equal(sites.size,12);
  assert.equal(edges.size,9);
  return {sites,edges,svg};
}
const a=drawing(pele),b=drawing(siren);
let original=a.svg,corrected=b.svg;
for(const [edge,through] of [['pe1-storage',['pe2']],['vm1-pe2',['nsg','asp','web','pe1']],['web-pe2',['pe1']]]){
  const path=d=>d.edges.get(edge).getElementsByTagName('path')[0].getAttribute('d');
  const points=d=>Array.from(path(d).matchAll(/(-?[\d.]+),(-?[\d.]+)/g),m=>[+m[1],+m[2]]);
  const before=points(a), start=before[0],end=before.at(-1);
  const route=points(b);
  assert.deepEqual(route[0],start);
  assert.deepEqual(route.at(-1),end);
  for(const id of through){
    const site=b.sites.get(id);
    const [x,y]=site.getAttribute('transform').match(/-?[\d.]+/g).map(Number);
    const rect=site.getElementsByTagName('rect')[0];
    const left=x+Number(rect.getAttribute('x')),right=left+Number(rect.getAttribute('width'));
    const bottom=y+Number(rect.getAttribute('height'));
    const baseline=y+Number(site.getElementsByTagName('text')[0].getAttribute('y'));
    if(edge==='web-pe2'){
      // The original vertical leg crosses the pe1 icon four units
      // inside its left boundary. Confirm that segment independently.
      assert.ok(before.some(([px,py],i)=>i && px>left && px<right &&
        before[i-1][0]===px && before[i-1][1]>bottom && py<y));
    }else assert.ok(start[0]<left && end[0]>right && start[1]===end[1] && start[1]>y && start[1]<bottom);
    // A segment and each quadratic are contained in the convex hull
    // of their endpoints and control point. Bound that entire hull.
    let last=route[0];
    for(const step of path(b).match(/[LQ][^LQ]+/g)){
      const coords=step.match(/-?[\d.]+/g).map(Number);
      const xs=[last[0],coords[0],coords.at(-2)],ys=[last[1],coords[1],coords.at(-1)];
      assert.ok(Math.max(...xs)<left || Math.min(...xs)>right ||
        Math.max(...ys)<y || Math.min(...ys)>baseline+4,edge+' crosses '+id);
      last=coords.slice(-2);
    }
  }
  original=original.replace(path(a),'');
  corrected=corrected.replace(path(b),'');
}
// Re-routing web-pe2 also moves the free title slot at the top of PE Subnet.
// The icon and caption must move together. Bind the old and new positions
// and compare every other emitted byte, including the service markers.
for(const [tag,x] of [['data-icon="cloud" x="',733],['class="pele-cluster-label" fill="var(--_m)" x="',797.25]]){
  const start=tag+x+'" y="'+(x===733?'404':'419.6')+'"';
  const moved=start.replace(tag+x,tag+(x-25));
  assert.ok(original.includes(start) && corrected.includes(moved));
  original=original.replace(start,moved);
}
assert.equal(corrected,original,'Only three paths and their shared title slot may move');
console.log('Architecture detours preserve every service, marker and endpoint and clear six collisions');
