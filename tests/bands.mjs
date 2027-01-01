import assert from 'node:assert/strict';
import {checkSvg} from './runner.mjs';

// Read the *emitted* forward and return cubics, independently of the port
// allocator. A connection may span several columns, so key by the node ID.
export function verifyBands(svg,original){
  const doc=checkSvg(svg,'sankey');
  const elements=(tag,cls)=>Array.from(doc.getElementsByTagName(tag)).filter(e=>e.getAttribute('class')===cls);
  const nodes=new Map();
  for(const node of elements('rect','pele-sankey-node')){
    const id=node.getAttribute('data-id');
    assert.ok(!nodes.has(id),id);
    const top=Number(node.getAttribute('y')),bottom=top+Number(node.getAttribute('height'));
    const left=Number(node.getAttribute('x')),right=left+Number(node.getAttribute('width'));
    assert.ok(right>left && bottom>top,id);
    nodes.set(id,{top,bottom,left,right,incoming:[],outgoing:[]});
  }
  const links=elements('path','pele-sankey-link');
  assert.ok(links.length && nodes.size);
  for(const link of links){
    const id=link.getAttribute('data-id');
    const pairs=[...link.getAttribute('d').matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(([,x,y])=>[Number(x),Number(y)]);
    assert.equal(pairs.length,8,id);
    const splits=[...nodes.keys()].filter(key=>id.startsWith(key+'->') && nodes.has(id.slice(key.length+2)));
    assert.equal(splits.length,1,id);
    const from=splits[0],to=id.slice(from.length+2);
    for(const [node,side,a,b] of [[from,'outgoing',0,7],[to,'incoming',3,4]]){
      assert.equal(pairs[a][0],pairs[b][0],id);
      const bar=nodes.get(node);
      const face=side==='incoming'?bar.left:bar.right;
      assert.ok(Math.abs(pairs[a][0]-face)<0.011,id+' detached from '+node);
      bar[side].push([pairs[a][1],pairs[b][1]]);
    }
  }
  for(const [id,node] of nodes)for(const side of ['incoming','outgoing']){
    let end=node.top;
    for(const [lo,hi] of node[side].sort((a,b)=>a[0]-b[0])){
      assert.ok(lo>=end-1e-6 && hi<=node.bottom+1e-6 && hi-lo>=1-1e-6,id+' '+side+' ribbon '+lo+'..'+hi+' outside '+end+'..'+node.bottom);
      end=hi;
    }
  }
  const identities=items=>items.map(e=>[e.getAttribute('data-id'),e.textContent]);
  const actual=identities(links);
  if(original!==undefined){
    const base=checkSvg(original,'sankey');
    const prior=tag=>Array.from(base.getElementsByTagName(tag));
    const previous=prior('path').filter(e=>e.getAttribute('class')==='pele-sankey-link');
    const bars=prior('rect').filter(e=>e.getAttribute('class')==='pele-sankey-node');
    assert.deepEqual([...nodes.keys()],bars.map(e=>e.getAttribute('data-id')),'Sankey bar identities');
    assert.deepEqual(actual,identities(previous),'Sankey link IDs and titles');
  }
  return actual;
}
