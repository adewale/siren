// Run the full 19,915-record panel per host with optional focused replays.
// No source path in the product imports this workspace.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {parseArgs} from 'node:util';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import * as pele from 'pele';
import {pin,root} from './checkout.mjs';
import {inputs,options,hash,seed,now} from './inputs.mjs';
import {observe,request,trace,verifyTrace} from './observations.mjs';

const {values:args}=parseArgs({options:{host:{type:'string'},group:{type:'string',multiple:true}}});
const allHosts=['node','native','chromium'];
if (args.host) assert.ok(allHosts.includes(args.host),'Unknown host '+args.host);
const hosts=args.host?[args.host]:allHosts;
process.env.TZ='UTC';
process.chdir(root);
const modulePath=process.env.SIREN_MODULE??join(root,'dist/index.js');
const binary=process.env.SIREN_CLI??join(root,'dist/siren');
const reference=fileURLToPath(import.meta.resolve('pele'));
const suite=await inputs();
for (const group of args.group??[]) {
  assert.ok(Object.hasOwn(suite,group)||group==='options','Unknown group '+group);
  if (args.host==='native'&&group==='options') throw Error('The options group requires a JS host');
}
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const files=[reference,join(root,'reference/native.py'),...new Set(hosts.map(h=>h==='native'?binary:modulePath))];
const artifacts=()=>Object.fromEntries(files.map(file=>[file.slice(root.length),hash(readFileSync(file))]));
const output=join(root,'dist/reference');
mkdirSync(output,{recursive:true});
const directory=mkdtempSync(output+'/run-');
const report={
  reference:pin, revision:git('rev-parse','HEAD'),dirty:!!git('status','--porcelain'),
  artifacts:artifacts(), node:process.version, platform:process.platform, arch:process.arch,
  clock:now,timezone:process.env.TZ,seed,scope:{hosts,group:args.group??'all'},suites:{},
  harness:Object.fromEntries(['checkout','inputs','observations','compare'].map(k=>
    [k,hash(readFileSync(new URL(k+'.mjs',import.meta.url)))]))
};
console.log('Reference results in',directory);

function native(batch) {
  const answers=execFileSync('python3',['-B','reference/native.py',binary],{
    input:JSON.stringify(batch),encoding:'utf8',maxBuffer:128*1024**2,timeout:120000
  });
  return answers.trimEnd().split('\n').map(line=>JSON.parse(line));
}

async function browserApi(context,file) {
  const page=await context.newPage();
  return page.evaluateHandle(async source=>{
    const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
    try { return await import(url) } finally { URL.revokeObjectURL(url) }
  },readFileSync(file,'utf8'));
}

async function withHost(host,collect) {
  if (host==='native') return collect(batch=>[observe(pele,batch),native(batch)]);
  if (host==='node') {
    const siren=await import(modulePath);
    return collect(batch=>[observe(pele,batch),observe(siren,batch)]);
  }
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/usr/bin/chromium',headless:true});
  let timer;
  try {
    report.chromium=browser.version();
    const context=await browser.newContext({timezoneId:'UTC',offline:true,serviceWorkers:'block'});
    await context.route('**/*',route=>route.abort());
    const apis=await Promise.all([reference,modulePath].map(file=>browserApi(context,file)));
    const page=context.pages()[0];
    report.fonts=await page.evaluate(()=>{
      const canvas=document.createElement('canvas').getContext('2d');
      return ['Arial','sans-serif','monospace'].map(name=>{
        canvas.font='16px '+name;
        return [name,canvas.measureText('ABC abc 123 地 🦕').width];
      });
    });
    const deadline=new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('Chromium comparison exceeded ten minutes')),600000);
    });
    return await Promise.race([
      collect(batch=>Promise.all(apis.map(api=>api.evaluate(observe,batch)))),deadline
    ]);
  } finally {
    clearTimeout(timer);
    await browser.close();
  }
}

for (const host of hosts) {
  const groups=host==='native'?suite:{...suite,options};
  await withHost(host,async draw=>{
    for (const [group,items] of Object.entries(groups)) {
      if (args.group && !args.group.includes(group)) continue;
      const name=host+'-'+group;
      const requests=items.map(item=>request(item,host==='native'));
      const rows=[];
      const size=host==='native'?256:32;
      for (let start=0;start<requests.length;start+=size) {
        const batch=requests.slice(start,start+size);
        const [expected,actual]=await draw(batch);
        assert.equal(expected.length,batch.length);
        assert.equal(actual.length,batch.length);
        for (const [i,input] of batch.entries()) {
          try { rows.push(trace(input,expected[i],actual[i])) }
          catch (error) {throw Error(name+' failed on '+input.id,{cause:error})}
        }
      }
      const path=join(directory,name+'.json');
      writeFileSync(path,JSON.stringify(rows)+'\n');
      const data=readFileSync(path);
      const result=verifyTrace(requests,JSON.parse(data));
      // A disagreement with Pele is data. Different Siren results for the
      // same source on two hosts indicate a regression. CLI input and the
      // WebAssembly wrapper both replace lone surrogates with U+FFFD.
      if (host!=='node' && hosts.includes('node')) {
        const baseline=JSON.parse(readFileSync(join(directory,'node-'+group+'.json')));
        assert.equal(baseline.length,rows.length);
        for (const [i,row] of rows.entries()) {
          assert.equal(row.id,baseline[i].id);
          assert.deepEqual(row.siren,baseline[i].siren,name+' diverged from Node on '+row.id);
        }
      }
      report.suites[name]={...result,sha256:hash(data)};
      console.log(name, JSON.stringify(result));
      if (group==='documentation') assert.equal(result.sirenAccepted,522,'Lost documentation coverage');
    }
  });
}
assert.deepEqual(artifacts(),report.artifacts,'Artifact changed during comparison');
const reports=Object.values(report.suites);
assert.ok(reports.length>0);
report.comparisons=reports.reduce((n,row)=>n+row.total,0);
report.acceptanceDifferences=reports.reduce((n,row)=>n+(row.byField.acceptance??0),0);
writeFileSync(join(directory,'summary.json'),JSON.stringify(report,null,2)+'\n');
console.log(report.comparisons,'comparisons,',report.acceptanceDifferences,'acceptance differences');
