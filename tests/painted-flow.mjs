// Independently authored semantic expectations. Removing a supposedly
// visible object must change pixels in the final composite, even under
// transforms, clipping and later opaque paint.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {render} from '@ade_oshineye/siren';

async function observe({svg,mutant}){
  document.body.innerHTML=svg;
  const root=document.querySelector('svg');
  const find=s=>root.querySelector(s);
  const marker=find('.pele-marker'),path=find('.pele-edge path');
  const rect=find('[data-id="A"] rect');
  const label=find('.pele-edge-label');
  switch(mutant){
    case 'arrow':marker.remove();break;
    case 'clip':marker.style.clipPath='inset(100%)';break;
    case 'cover':{
      const overlay=label.querySelector('rect').cloneNode();
      overlay.setAttribute('fill','white');
      root.append(overlay);
      break;
    }
    case 'stroke':path.style.stroke='none';break;
    case 'id':rect.parentNode.setAttribute('data-id','B');break;
    case 'wrong':find('.pele-label').textContent='Someone else';break;
    case 'group':find('.pele-cluster').remove();break;
    case 'direction':{
      const t=marker.getBBox();
      marker.setAttribute('transform','rotate(180 '+(t.x+t.width/2)+' '+(t.y+t.height/2)+')');
      break;
    }
    case 'a11y':find('desc').remove();break;
    case 'near':label.setAttribute('transform','translate(0 2)');break;
  }
  const hard=[],advisory=[];
  const require=(pass,reason)=>{if(!pass)hard.push(reason)};
  const byId=(cls,id)=>find('.pele-'+cls+'[data-id="'+id+'"]');
  const a=byId('node','A'),b=byId('node','B');
  const group=byId('cluster','F');
  const edge=byId('edge','L_A_B_0');
  require(a && b && root.querySelectorAll('.pele-node').length===2,'identity');
  require(group?.textContent==='Service','group');
  require(a?.textContent==='Input' && b?.textContent==='Output','captions');
  require(edge && root.querySelectorAll('.pele-edge').length===1 && byId('edge-label','L_A_B_0')?.textContent==='go','relationship');
  require(edge?.querySelector('.pele-marker'),'marker');
  for(const [attr,tag,text] of [['aria-labelledby','title','Transfer'],['aria-describedby','desc','From input to output']]){
    const el=root.querySelector(tag);
    require(el?.textContent===text && el.id && root.getAttribute(attr)===el.id,'accessible '+tag);
  }
  if(hard.length)return {hard,advisory};
  const box=el=>el.getBoundingClientRect();
  const centre=e=>({x:box(e).x+box(e).width/2,y:box(e).y+box(e).height/2});
  for(const node of [a,b]){
    const p=centre(node),r=box(group.querySelector('rect'));
    require(r.left<p.x && p.x<r.right && r.top<p.y && p.y<r.bottom,'membership');
  }
  const point=(el,p)=>new DOMPoint(p.x,p.y).matrixTransform(el.getScreenCTM());
  const tip=point(marker,marker.getPointAtLength(0));
  const start=point(path,path.getPointAtLength(0));
  const end=point(path,path.getPointAtLength(path.getTotalLength()));
  const dist=(x,y)=>Math.hypot(x.x-y.x,x.y-y.y);
  require(dist(start,centre(a))<dist(start,centre(b)) && dist(tip,centre(b))<dist(end,centre(b)),'direction');
  const size=root.viewBox.baseVal;
  const canvas=document.createElement('canvas');
  canvas.width=size.width*2;
  canvas.height=size.height*2;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  async function paint(){
    const img=new Image();
    img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(root));
    await img.decode();
    ctx.fillStyle='white';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    return ctx.getImageData(0,0,canvas.width,canvas.height).data;
  }
  const image=await paint();
  for(const [el,desc] of [[marker,'marker ink'],[path,'stroke ink'],[label.querySelector('text'),'edge ink'],
      [a.querySelector('text'),'source ink'],[b.querySelector('text'),'target ink']]){
    const saved=el.getAttribute('style');
    el.style.display='none';
    const without=await paint();
    if(saved===null)el.removeAttribute('style');else el.setAttribute('style',saved);
    let count=0;
    for(let i=0;i<image.length;i+=4){
      if(Math.max(...[0,1,2].map(j=>Math.abs(image[i+j]-without[i+j])))>16)count++;
    }
    require(count>=8,desc);
  }
  const c=centre(label);
  const length=path.getTotalLength();
  const mid=point(path,path.getPointAtLength(length/2));
  if(dist(c,mid)>1.5)advisory.push('off-centre caption');
  return {hard,advisory};
}

const browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/usr/bin/chromium'});
try{
  const page=await browser.newPage({viewport:{width:1250,height:850}});
  await page.route('**/*',route=>route.abort());
  for(const dir of ['LR','RL','TB','BT']){
    const text='flowchart '+dir+'\naccTitle: Transfer\naccDescr: From input to output\nsubgraph F[Service]\nA[Input] -->|go| B{Output}\nend';
    const {svg}=render(text,{idPrefix:'flow-'});
    const check=mutant=>page.evaluate(observe,{svg,mutant});
    assert.deepEqual((await check()).hard,[],dir);
    if(dir!=='LR')continue;
    for(const [mutant,reason] of Object.entries({clip:'marker ink',cover:'edge ink',stroke:'stroke ink',arrow:'marker',id:'identity',
      wrong:'captions',group:'group',direction:'direction',a11y:'accessible desc'})){
      const result=await check(mutant);
      assert.ok(result.hard.includes(reason),JSON.stringify({mutant,result}));
    }
    const near=await check('near');
    assert.deepEqual(near.hard,[]);
    assert.ok(near.advisory.length);
  }
  console.log('Verified authored flow semantics, final visible pixels and nine broken controls');
}finally{await browser.close()}
