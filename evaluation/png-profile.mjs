// Local diagnostic only. Import the real browserHost, admission rules and
// browser call. No edits to DaveBench, its timer or the packaged renderer.
import {readFileSync, writeFileSync} from 'node:fs';
import {load,summarize} from './png-report.mjs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';

const hash=data=>createHash('sha256').update(data).digest('hex');
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const args=process.argv.slice(2);
const preflight=args.at(-1)==='--check';
if(preflight)args.pop();
const [root,selection,output,cycles='1',option,...extra]=args;
const candidate=option==='--candidate';
assert.ok(extra.length===0 && (option===undefined || candidate) && output && /^[1-9]$/.test(cycles),
  'bun evaluation/png-profile.mjs TRIDENT_CHECKOUT SIREN_RUN NEW_REPORT.json [cycles] [--candidate] [--check]');
const project=resolve(root);
const trident=(...args)=>execFileSync('git',['-C',project,...args],{encoding:'utf8'}).trim();
const revision=trident('rev-parse','HEAD');
assert.equal(revision,'2e0df3ef766f06a89a5445261f6981f31126c92a');
assert.equal(trident('status','--porcelain','--','unified','portable','corpus'),'');
const {browserHost,davebenchBrowserCall,davebenchFailedInputs}=await import(project+'/unified/davebench.ts');
const {davebenchEmptyOutputRule,errorPatternSources,authoredDiagnosticSource,rawStatements}=await import(project+'/unified/davebench-validity.ts');
const {chromium}=createRequire(project+'/package.json')('playwright');
const recorded=read(selection+'/time/results.json');
const [peer]=read(selection+'/selection/artifacts/community-browser-prepared.json');
assert.equal(peer.node.id,'adewale/siren');
assert.equal(peer.browser.files.length,1);
const bundle=hash(readFileSync(peer.browser.files[0].path));
assert.equal(bundle,peer.browser.artifactSha256);
const panel=read('docs/data/performance/seven/trident-ports.json');
const control=panel.projects[peer.node.id];
assert.equal(recorded.plan.inputsSha256,panel.davebench);
assert.equal(recorded.state,'complete');
assert.deepEqual(recorded.blocked,[]);
const baseline=hash(readFileSync(selection+'/time/results.json'));
const artifact=peer.artifact;
const tarball=readFileSync(artifact.candidate.tarball);
const versions=read(selection+'/time/versions.json');
assert.equal(versions.complete,true);
const chosen=versions.rows.find(r=>r.project===peer.node.id && r.component==='primary');
assert.equal(chosen.revision,artifact.revision);
assert.equal(chosen.integrity,'sha256-'+Buffer.from(hash(tarball),'hex').toString('base64'));
assert.equal(peer.browser.revision,artifact.revision);
assert.equal(hash(readFileSync(artifact.module)),artifact.sha256);
assert.equal('sha512-'+createHash('sha512').update(tarball).digest('base64'),artifact.integrity);
assert.equal(peer.browser.integrity,artifact.integrity);
const original=load('docs/data/png-profile.json.gz');
summarize(original);
if(!candidate){
  assert.equal(control.timeSha256,baseline);
  assert.equal(artifact.revision,control.operand.revision);
  assert.equal(artifact.sha256,control.operand.sha256);
  assert.equal(artifact.integrity,control.operand.integrity);
}
const corpus=readFileSync('tests/corpora/trident.jsonl','utf8');
const lock=read('tests/corpora/lock.json').trident;
assert.equal(hash(corpus),lock.sha256);
assert.equal(recorded.corpus.commit,lock.commit);
const sources=corpus.trimEnd().split('\n').map(row=>JSON.parse(row));
const ids=sources.map(r=>r.id);
assert.equal(ids.length,1342);
assert.deepEqual(ids,recorded.plan.cases);
const png=recorded.runs.filter(r=>r.format==='png' && r.project===peer.node.id);
assert.equal(png.length,3);
const failed=davebenchFailedInputs(png[0],ids);
assert.deepEqual(failed,original.failures);
for(const run of png) {
  assert.equal(run.pngPath,'trident-conversion');
  assert.equal(run.completed,1306);
  assert.deepEqual(davebenchFailedInputs(run,ids),failed);
}
const inputs=sources.map(({source})=>({
  source,format:'png',keepOutput:true,errorPatterns:errorPatternSources,
  errorSource:authoredDiagnosticSource(source),raw:rawStatements(source),...davebenchEmptyOutputRule(source)
}));

// Every page has one operation in flight. The control observes only the
// delivered blob. Defer hashing until after admission, outside its clock.
function observe({mode,deck}){
  const host=globalThis.__fidelityCommunity;
  const original=HTMLCanvasElement.prototype.toBlob;
  let active,blob;
  HTMLCanvasElement.prototype.toBlob=function(callback,...args){
    if(mode!=='control')active.encode=performance.now();
    return original.call(this,value=>{blob=value;callback(value)},...args);
  };
  globalThis.finishObservation=async()=>{
    const png=blob, stamps=active;
    blob=active=undefined;
    if(!png)return {stamps};
    const bytes=await png.arrayBuffer();
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    const data=new DataView(bytes);
    if(data.getUint32(0)!==0x89504e47 || data.getUint32(4)!==0x0d0a1a0a ||
       data.getUint32(12)!==0x49484452)throw Error('Invalid PNG');
    return {stamps,size:bytes.byteLength,width:data.getUint32(16),height:data.getUint32(20),
      png:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')};
  };
  if(mode==='control')return;
  const renderer=host.render;
  host.render=function(source,id){
    if(active)throw Error('Overlapping calls');
    active={start:performance.now()};
    // The replay is a diagnostic floor, with the exact previously returned
    // SVG supplied ahead of time. Failures still execute the real call.
    return deck?.[id]??renderer.call(this,source,id);
  };
  const enter=(prototype,method,stage)=>{
    const original=prototype[method];
    prototype[method]=function(...args){
      if(active)active[stage]??=performance.now();
      return original.apply(this,args);
    };
  };
  // Mark the first parser call only. Admission parses the same SVG again
  // after the official clock stops.
  enter(DOMParser.prototype,'parseFromString','parse');
  enter(XMLSerializer.prototype,'serializeToString','serialize');
  enter(HTMLImageElement.prototype,'decode','decode');
  enter(HTMLCanvasElement.prototype,'getContext','context');
  const draw=CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage=function(...args){
    active.draw=performance.now();
    const result=draw.apply(this,args);
    active.readback=performance.now();
    if(mode==='readback')this.getImageData(0,0,this.canvas.width,this.canvas.height);
    return result;
  };
}

const fixed=1768478400000;
const report={diagnostic:true,candidate,archive:hash(tarball),revision,baseline,inputs:panel.davebench,
  module:artifact.sha256,collector:hash(readFileSync(import.meta.path)),siren:peer.browser.revision,bundle,corpus:lock.sha256,clock:fixed,
  environment:{bun:Bun.version,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone},
  occurrences:ids.length,warmup:30,failures:failed,rounds:[]};
if(preflight){
  console.log(JSON.stringify({revision,siren:report.siren,archive:report.archive,bundle,occurrences:inputs.length,failed:Object.keys(failed).length}));
  process.exit(0);
}
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
let host;
async function timedCall(page,params){
  let timer;
  try {
    return await Promise.race([
      page.evaluate(davebenchBrowserCall,params),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('DaveBench call exceeded 15 s')),15000)})
    ]);
  }finally{clearTimeout(timer)}
}
const deck={},match=[];
async function collect(mode){
  const {context,page}=await host.open();
  try{
    // Pin Gantt's instant only. Playwright's full clock shim also rounds
    // performance.now() to integers, which would perturb short stages.
    await page.evaluate(now=>{Date.now=()=>now},fixed);
    await page.evaluate(observe,{mode,deck:mode==='replay'?deck:null});
    const times=[],proofs=[];
    for(let k=-30;k<inputs.length;k++){
      const index=k<0?30+k:k;
      const id='dave_1_'+(k<0?-index-1:index);
      const result=await timedCall(page,{...inputs[index],id});
      const data=await page.evaluate(()=>globalThis.finishObservation());
      const failure=failed[ids[index]];
      const label=mode+' '+ids[index];
      assert.equal(result.outcome,failure?'error':'completed',label+' '+(result.error??result.invalid??''));
      if(failure)assert.equal('error: '+result.error.replace(/\d+/g,'N'),failure,label);
      if(k<0)continue;
      let token;
      if(failure){
        assert.ok(!data.png && result.output===undefined,label);
        token=[result.error];
      }else{
        assert.ok(!result.strictXmlInvalid && data.png && data.width>0 && data.height>0,label);
        token=[hash(result.output),data.png,data.size,data.width,data.height];
      }
      if(mode==='control'){
        assert.deepEqual(token,original.proofs[k],label+' differs from recorded Siren');
        deck[id]=result.output;
        match.push(token);
      }else assert.deepEqual(token,match[k],label+' SVG / PNG mismatch');
      proofs.push(token);
      const total=result.ms;
      if(mode==='control' || failure){ times.push([total]);continue }
      const marks=['start','parse','serialize','decode','context','draw','readback','encode'].map(key=>data.stamps[key]);
      const intervals=marks.slice(1).map((t,i)=>t-marks[i]);
      // Canvas cleanup, initial bookkeeping and callback dispatch are part
      // of the remainder. Do not ascribe this to libpng CPU time.
      intervals.push(total-(marks.at(-1)-marks[0]));
      assert.ok(intervals.every(n=>Number.isFinite(n)&&n>=0),label+JSON.stringify(data.stamps));
      times.push(intervals);
    }
    assert.ok(times.flat().some(n=>!Number.isInteger(n)),'Expected the native high-resolution timer');
    const elapsed=times.flat().reduce((a,b)=>a+b,0);
    const digest=hash(JSON.stringify(proofs));
    if(mode==='control')report.proofs=proofs;
    report.rounds.push({mode,digest,elapsed,times});
    console.log(mode,elapsed.toFixed(2),'ms',digest);
  } finally {await context.close()}
}
try{
  report.environment.chromium=browser.version();
  assert.equal(report.environment.chromium,recorded.environment.chromium);
  assert.equal(report.environment.bun,recorded.environment.version);
  assert.equal(report.environment.timezone,'UTC');
  host=await browserHost(browser,peer,'png');
  await collect('control');
  for(let round=0;round<Number(cycles);round++){
    const order=['profile','replay','readback'];
    for(let k=0;k<3;k++)await collect(order[(round+k)%3]);
  }
  summarize(report);
  writeFileSync(output,JSON.stringify(report)+'\n',{flag:'wx'});
}finally{try{await host?.close()}finally{await browser.close()}}
