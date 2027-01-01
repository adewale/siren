// Inspect the actual emitted SVG. Share the same geometric postconditions
// across headless metrics and the browser's Canvas measurement path.
import assert from 'node:assert/strict';
import {checkSvg} from './runner.mjs';

export const numbers=s=>Array.from(s.matchAll(/-?\d+(?:\.\d+)?/g),m=>Number(m[0]));
export const elements=(doc,cls)=>Array.from(doc.getElementsByTagName('*')).filter(e=>
  (e.getAttribute('class')??'').split(' ').includes('pele-'+cls));
export const id=e=>e.getAttribute('data-id');
export const rect=e=>['x','y','width','height'].map(k=>Number(e.getAttribute(k)));

// Sample every segment in emitted coordinates. M, L, Q, C are the
// supported flow edge command set. Reject any unexpected syntax.
export function inspectPath(d,check) {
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

function serviceDrawing(svg){
  const doc=checkSvg(svg,'architecture');
  const cells=new Map(elements(doc,'service').map(site=>{
    const [x,y]=numbers(site.getAttribute('transform'));
    const [dx,dy,w,h]=rect(site.getElementsByTagName('rect')[0]);
    const baselines=Array.from(site.getElementsByTagName('text'),t=>Number(t.getAttribute('y'))+4);
    return [id(site),[x+dx,y+dy,x+dx+w,y+Math.max(dy+h,...baselines),site.textContent]];
  }));
  const paths=new Map();
  const hits=new Set();
  for(const edge of elements(doc,'edge')){
    const key=id(edge);
    assert.ok(!paths.has(key),key);
    const d=edge.getElementsByTagName('path')[0].getAttribute('d');
    const values=numbers(d);
    paths.set(key,[values.slice(0,2),values.slice(-2),elements(edge,'marker').length]);
    // Sample through each rounded turn and the straight legs on both
    // sides. The authored fixtures use unhyphenated service IDs.
    inspectPath(d,(x,y)=>{
      for(const [name,[l,t,r,b]] of cells){
        if(key.split('-').includes(name))continue;
        if(x>l&&x<r&&y>t&&y<b)hits.add(key+'/'+name);
      }
    });
  }
  return {cells,paths,hits:[...hits].sort()};
}

export const detours=new Map([
  ['nightly-check/layout-bends-follow-written-sides',['a-b/c','d-e/f']],
  ['nightly-check/layout-detour-neighbour-blocked',['b-d/c']],
  ['nightly-check/layout-group-edge-detours-round-a-service',['a-b/c']],
  ['pr-check/should-render-a-deterministic-layout-for-a-complex-deeply-nested-diagram',['web-pe2/pe1']],
  ['pr-check/should-render-with-randomize-true-without-errors',['web-pe2/pe1']],
]);

export function verifyDetour(name,blocked,reference,candidate){
  const before=serviceDrawing(reference);
  const after=serviceDrawing(candidate);
  assert.ok(blocked.every(hit=>before.hits.includes(hit)),name+' control');
  assert.deepEqual(after.cells,before.cells,name+' changed services');
  assert.deepEqual(after.paths,before.paths,name+' moved endpoints');
  assert.deepEqual(after.hits,[],name+' service crossings');
}

export const retry='grid/nightly-check/34-labelled-self-loop-near-neighbours.mmd';
function retryHits(svg){
  const doc=checkSvg(svg,'flowchart');
  const hits=[];
  const [caption]=elements(doc,'edge-label');
  const [x,y,w,h]=rect(caption.getElementsByTagName('rect')[0]);
  assert.equal(id(caption),'L_Retry_Retry_0');
  assert.equal(elements(doc,'edge').length,5);
  assert.equal(elements(doc,'node').length,5);
  for(const e of elements(doc,'edge')){
    inspectPath(e.getElementsByTagName('path')[0].getAttribute('d'),(px,py)=>{
      if(px>x&&px<x+w&&py>y&&py<y+h)hits.push(id(e));
    });
  }
  for(const n of elements(doc,'node')){
    const [cx,cy]=numbers(n.getAttribute('transform'));
    const [dx,dy,width,height]=rect(n.getElementsByTagName('rect')[0]);
    if(cx+dx+width>x && cy+dy+height>y && cx+dx<x+w && cy+dy<y+h)hits.push(id(n));
  }
  return [...new Set(hits)];
}

export function verifyRetry(reference,candidate){
  assert.ok(retryHits(reference).length,'Pele retry-caption control');
  assert.deepEqual(retryHits(candidate),[],'overlaps the retry caption');
}
