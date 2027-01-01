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
function retryDrawing(doc){
  const hits=new Set(),loop=[];
  const labels=elements(doc,'edge-label');
  assert.deepEqual(labels.map(id),['L_Retry_Retry_0']);
  const [caption]=labels;
  const [x,y,w,h]=rect(caption.getElementsByTagName('rect')[0]);
  assert.ok(w>0 && h>0);
  const edges=elements(doc,'edge'),nodes=elements(doc,'node');
  assert.equal(edges.length,5);
  assert.equal(nodes.length,5);
  for(const e of edges){
    inspectPath(e.getElementsByTagName('path')[0].getAttribute('d'),(px,py)=>{
      if(px>x&&px<x+w&&py>y&&py<y+h)hits.add(id(e));
      if(id(e)===id(caption))loop.push(py);
    });
  }
  assert.ok(loop.length,'missing self-loop');
  for(const n of nodes){
    const [cx,cy]=numbers(n.getAttribute('transform'));
    const [dx,dy,width,height]=rect(n.getElementsByTagName('rect')[0]);
    if(cx+dx+width>x && cy+dy+height>y && cx+dx<x+w && cy+dy<y+h)hits.add(id(n));
  }
  const content={edges:edges.map(id).sort(),nodes:nodes.map(id).sort(),text:caption.textContent,w,h};
  const spans=Math.min(...loop)<y && Math.max(...loop)>y+h;
  return {content,spans,hits:[...hits],centre:[x+w/2,y+h/2]};
}

export function verifyRetry(reference,candidate){
  // Both drawings clear this particular caption. Siren additionally
  // reserves a loop lane spanning the full height of the long label.
  const original=retryDrawing(checkSvg(reference,'flowchart'));
  const doc=checkSvg(candidate,'flowchart');
  const actual=retryDrawing(doc);
  assert.deepEqual(original.hits,[],'Pele retry clearance');
  assert.deepEqual(actual.content,original.content);
  assert.deepEqual(actual.hits,[],'overlaps the retry caption');
  assert.equal(actual.spans,true,'loop must span the retry caption');

  // Negative control. Bend one outgoing edge through the centre of the
  // caption in this private DOM, then detect that specific crossing.
  const fan='L_Retry_Below_0';
  const path=elements(doc,'edge').find(e=>id(e)===fan).getElementsByTagName('path')[0];
  const d=path.getAttribute('d');
  path.setAttribute('d',d.replace(/^M[-.\d,]+/,start=>start+'L'+actual.centre.join(',')+'L'+start.slice(1)));
  assert.deepEqual(retryDrawing(doc).hits,[fan],'missing injected retry-caption crossing');
}
