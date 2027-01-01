import {chromium} from 'playwright-core';
import {writeFileSync} from 'node:fs';
import {reviewInputs} from './review-inputs.mjs';

const {cases,...meta}=reviewInputs();
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true});
const rows=[];
try {
  const page=await browser.newPage({viewport:{width:1200,height:800},deviceScaleFactor:1});
  await page.route('**/*',r=>r.abort());
  await page.setContent(`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><body></body>`);
  // Compare identical input text in a shared coordinate system, retaining
  // relative scale and margins. The raster is fixed so large diagrams are bounded.
  for (const pair of cases) {
    const stats=await page.evaluate(async ({pele,siren})=>{
      const w=960,h=640;
      const scale=Math.min(1,w/Math.max(pele.width,siren.width),h/Math.max(pele.height,siren.height));
      async function raster({svg,width,height}) {
        const img=new Image();
        img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
        await img.decode();
        const canvas=document.createElement('canvas');
        canvas.width=w; canvas.height=h;
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        ctx.fillStyle='white';ctx.fillRect(0,0,w,h);
        const x=width*scale,y=height*scale;
        ctx.drawImage(img,(w-x)/2,(h-y)/2,x,y);
        return ctx.getImageData(0,0,w,h).data;
      }
      const a=await raster(pele);
      const b=await raster(siren);
      let ink=0,changed=0,different=0;
      for(let i=0;i<a.length;i+=4){
        const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
        if(d)different++;
        if(Math.min(a[i],a[i+1],a[i+2],b[i],b[i+1],b[i+2])<247) ink++;
        if(d>16) changed++;
      }
      function labels({svg}) {
        const doc=new DOMParser().parseFromString(svg,'image/svg+xml');
        if(doc.querySelector('parsererror'))throw Error('Unparseable SVG');
        return [...doc.querySelectorAll('text')].flatMap(t=>t.textContent.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]);
      }
      const ref=labels(pele),out=labels(siren),freq=new Map();
      for(const word of out)freq.set(word,(freq.get(word)||0)+1);
      let retained=0;
      for(const word of ref) if(freq.get(word)>0){retained++;freq.set(word,freq.get(word)-1)}
      return {ink,changed,different,referenceTokens:ref.length,sirenTokens:out.length,retained};
    },pair);
    const {id,type,index,pele,siren}=pair;
    rows.push({id,type,index,exact:pele.svg===siren.svg,pele:[pele.width,pele.height],siren:[siren.width,siren.height],...stats});
  }
  function summary(group) {
    const sum=key=>group.reduce((n,r)=>n+r[key],0);
    return {count:group.length,exact:group.filter(r=>r.exact).length,rasterExact:group.filter(r=>!r.different).length,
      allTokens:group.filter(r=>r.retained===r.referenceTokens).length,retained:sum('retained'),tokens:sum('referenceTokens'),
      ink:sum('ink'),changed:sum('changed'),blank:group.filter(r=>!r.ink).length};
  }
  const byType=Object.fromEntries([...new Set(rows.map(r=>r.type))].map(t=>[t,summary(rows.filter(r=>r.type===t))]));
  const report={...meta,chromium:browser.version(),summary:summary(rows),byType,rows};
  writeFileSync('dist/'+meta.name+'.json',JSON.stringify(report,null,2)+'\n');
  console.log(report.summary);
} finally {await browser.close()}
