// These interactions intentionally differ from Pele 1.13.0. Use real input
// dispatch: synthetic click events do not exercise browser pointer capture.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const wide='flowchart TD\n Root --> A & B & C & D & E & F & G & H\n click Root "https://example.org"';

export async function verifyZoom(browser) {
  const context=await browser.newContext({viewport:{width:820,height:500},hasTouch:true,offline:true});
  context.setDefaultTimeout(4000);
  try {
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.setContent('<style>body{margin:0}#diagram{width:320px}</style><div id="diagram"></div><div style="height:3000px"></div>');
    await page.evaluate(async code=>{
      const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
      try { window.lib=await import(url) } finally { URL.revokeObjectURL(url) }
    },readFileSync('dist/index.js','utf8'));
    const frames=()=>page.evaluate(async()=>{
      for(let i=0;i<5;i++) await new Promise(requestAnimationFrame);
    });
    const mount=async(source,css,zoom='auto')=>{
      await page.evaluate(({source,css,zoom})=>{
        window.demo?.destroy();
        document.querySelector('#diagram').replaceChildren();
        window.scrollTo(0,0);
        const node=document.querySelector('#diagram');
        node.style.cssText=css;
        window.demo=lib.mount(node,source,{autoDirection:false,zoom});
        if(demo.error) throw demo.error;
      },{source,css,zoom});
      await frames();
    };
    const button=name=>page.locator('.pele-zoom-'+name);
    const geometry=()=>page.evaluate(()=>{
      const element=document.querySelector('#diagram'), bar=element.querySelector('.pele-zoom');
      const rect=element.querySelector('svg').getBoundingClientRect();
      const bounds=bar.getBoundingClientRect();
      return {scale:demo.zoom.scale,fit:demo.zoom.fit,clientWidth:element.clientWidth,clientHeight:element.clientHeight,
        scrollHeight:element.scrollHeight,svgHeight:rect.height,barTop:bounds.top,barBottom:bounds.bottom};
    });
    const failures=[];
    const check=async(id,test)=>{
      try { await test() }
      catch(error) { failures.push(new Error(id+' '+error.message,{cause:error})) }
    };
    await check('#130',async()=>{
      await mount(wide,'width:320px');
      await page.evaluate(()=>{
        window.clicks=[];
        document.querySelector('#diagram').addEventListener('click',event=>{
          const link=event.target.closest('a');
          if(link) {
            event.preventDefault();
            clicks.push(link.getAttribute('href'));
          }
        });
      });
      const link=page.locator('#diagram a text').first();
      await link.click();
      await button('in').click();
      await link.click();
      await link.tap();
      assert.equal(await page.evaluate(()=>clicks.length),3,'fit, zoomed mouse and zoomed touch link clicks');
      const before=await page.locator('#diagram > svg').getAttribute('viewBox');
      const {x,y,width,height}=await link.boundingBox();
      await page.mouse.move(x+width/2,Math.max(1,y+height/2));
      await page.mouse.down();
      await page.mouse.move(x+width/2+28,Math.max(1,y+height/2),{steps:4});
      await page.mouse.up();
      assert.notEqual(await page.locator('#diagram > svg').getAttribute('viewBox'),before,'drag pans');
      assert.equal(await page.evaluate(()=>clicks.length),3,'drag suppresses link activation');
    });
    await check('#131',async()=>{
      await mount(wide,'width:320px',{always:true,maxScale:2});
      const key=async(name,expected)=>{
        await button(name).focus();
        await page.keyboard.press('Enter');
        assert.equal(await button(expected).evaluate(b=>b===document.activeElement && !b.disabled),true,name+' focus');
      };
      await key('in','in');
      await key('reset','in');
      await key('in','in');
      await key('out','in');
      await page.evaluate(()=>demo.zoom.zoomTo(1.9));
      await key('in','out');
      await page.evaluate(()=>document.body.tabIndex=0);
      await page.focus('body');
      await page.evaluate(()=>demo.zoom.reset());
      assert.equal(await page.evaluate(()=>document.activeElement===document.body),true,'external focus unchanged');
    });
    await check('#112',async()=>{
      const tall='flowchart TB\n A[A fairly long first label] --> B[Another rather long label here] --> C[And a third long label] --> D[Fourth] --> E[Fifth]\n A --> F[Side branch with a long label] --> G[Another side node] --> E';
      await mount(tall,'width:360px;height:260px;padding:24px;overflow:auto',{always:true});
      const before=await geometry();
      assert.ok(before.svgHeight>before.clientHeight);
      await button('in').click();
      await frames();
      const after=await geometry();
      assert.ok(Math.abs(after.svgHeight-before.svgHeight-48)<1,JSON.stringify({before,after}));
      assert.ok(Math.abs(after.scrollHeight-before.scrollHeight)<=5,'scroll range stays within descender room');
      await button('reset').click();
      assert.equal((await geometry()).scrollHeight,before.scrollHeight);
    });
    for(const width of [530,660,820]) await check('#154 width '+width,async()=>{
      const row='flowchart LR\n A[A fairly long node label that wraps] --> B[Another fairly long label here too] --> C[Yet another fairly long node label]';
      const css='width:'+width+'px;overflow-x:auto;'+(width===820?'min-height:115px':'');
      await mount(row,css,{always:true});
      const before=await geometry();
      await button('in').click();
      await frames();
      const after=await geometry();
      assert.ok(after.scale>after.fit,JSON.stringify({before,after}));
      assert.ok(after.barTop>=0 && after.barBottom<=after.clientHeight,JSON.stringify(after));
      assert.equal(after.clientWidth,before.clientWidth);
      assert.equal(after.scrollHeight,after.clientHeight,'no vertical scrollbar');
      await button('reset').click();
    });
    await check('#132',async()=>{
      const tall='flowchart TD\n'+Array.from({length:22},(_,i)=>'N'+i).join('-->');
      await mount(tall,'width:320px',{always:true});
      await button('in').tap();
      assert.ok((await geometry()).scale>(await geometry()).fit);
      for(const top of [520,740]) {
        await page.evaluate(y=>window.scrollTo(0,y),top);
        await frames();
        const {barTop,barBottom}=await geometry();
        assert.ok(barTop>=0 && barBottom<=500,'controls in viewport at '+top+' got '+barTop);
      }
      await button('reset').tap();
      const after=await geometry();
      assert.equal(after.scale,after.fit);
      assert.equal(await page.evaluate(()=>document.querySelector('#diagram svg').style.touchAction),'pan-y');
    });
    await check('#132 nested scrolling',async()=>{
      const tall='flowchart TD\n'+Array.from({length:18},(_,i)=>'Item'+i).join('-->');
      await mount(tall,'width:320px;height:240px;overflow:auto',{always:true});
      await button('in').tap();
      await page.evaluate(()=>document.querySelector('#diagram').scrollTop=360);
      await frames();
      const {barTop,barBottom}=await geometry();
      assert.ok(barTop>=0 && barBottom<=240,'controls inside host scrollport');
      await button('reset').tap();
    });
    await check('#121',async()=>{
      const source='gantt\ndateFormat YYYY-MM-DD\nTask : 2026-01-01, 5d';
      const natural=await page.evaluate(src=>lib.render(src).width,source);
      const read=()=>page.evaluate(()=>demo.result.width);
      await mount(source,'width:'+(natural+170)+'px;padding:12px',false);
      assert.equal(await read(),natural+170,'initial note width excludes padding');
      for(const width of [natural+48,natural-100,natural+240]) {
        await page.evaluate(w=>document.querySelector('#diagram').style.width=w+'px',width);
        await frames();
        assert.equal(await read(),width,'Gantt must follow note resizes');
      }
      await mount('---\nconfig:\n  gantt:\n    useWidth: 540\n---\n'+source,'width:1100px',false);
      assert.equal(await read(),540,'explicit chart width takes precedence');
    });
    await check('constrained Cynefin viewBox',async()=>{
      const source='cynefin-beta\n  complex\n  complicated\n  clear\n  chaotic';
      await mount(source,'width:140px');
      const svg=page.locator('#diagram > svg');
      // Mount inherits the container family (Chromium defaults to a quoted
      // serif face). Compare with the same font, including its quotes.
      const full=await page.evaluate(src=>{
        const fontFamily=getComputedStyle(document.querySelector('#diagram')).fontFamily;
        return lib.render(src,{maxWidth:140,fontFamily}).svg.match(/viewBox="([^"]+)"/)[1];
      },source);
      assert.ok(Number(full.split(' ')[2])>140,'the drawing has a minimum layout width');
      assert.equal(await svg.getAttribute('viewBox'),full);
      assert.ok((await geometry()).fit<1);
      await button('in').click();
      assert.notEqual(await svg.getAttribute('viewBox'),full);
      await page.evaluate(()=>demo.zoom.refresh());
      assert.equal(await svg.getAttribute('viewBox'),full);
      await button('in').click();
      await button('reset').click();
      assert.equal(await svg.getAttribute('viewBox'),full);
    });
    await check('#165',async()=>{
      await mount('graph TD\n A(item 1)\n click A "obsidian://open?vault=test"','width:320px',true);
      assert.equal(await page.locator('#diagram a').count(),0);
      assert.deepEqual(await page.evaluate(()=>demo.result.links),[]);
      await page.locator('#diagram text').first().tap();
      await page.evaluate(()=>demo.destroy());
      assert.equal(await button('in').count(),0);
    });
    assert.deepEqual(errors,[]);
    if(failures.length) throw new AggregateError(failures,failures.map(e=>e.message).join('\n'));
    console.log('Chromium zoom controls, scrolling, focus, links, padding and URI policy passed');
  } finally { await context.close() }
}
