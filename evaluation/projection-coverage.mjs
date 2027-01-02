// Count the actual filtering branches in an isolated copy. Timings must
// always use pristine modules in paired-svg.mjs or Trident.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {readFixtures} from '../tests/differential.mjs';
import {hash} from '../tests/contract.mjs';

const source=readFileSync(process.argv[2],'utf8');
const inputs=readFixtures('trident').map(row=>row.source);
const branch=/function projectSvg\(\w+,\w+,\w+,\w+,(\w+)\)\{const [^;]+,(\w+)=\w+===void 0&&!\1&&!\w+\.includes\('class="pele-ticket"'\);/g;
assert.equal([...source.matchAll(branch)].length,1,'Review the generated filter before counting calls');
const measured=source.replace(branch,(statement,anchors,simple)=>
  statement+'probe.calls++;if('+anchors+')probe.anchors++;if('+simple+')probe.simple++;')+
  '\nexport const probe={calls:0,anchors:0,simple:0};';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM??'/usr/bin/chromium'});
try{
  const page=await browser.newPage({timezoneId:'UTC',offline:true});
  const result=await page.evaluate(async({source,inputs})=>{
    Date.now=()=>1768478400000;
    const api=await import(URL.createObjectURL(new Blob([source],{type:'text/javascript'})));
    const invoke=s=>{
      try{return api.render(s).svg}
      catch(e){
        if(!(e instanceof api.PeleError))throw e;
        return [e.code,e.message,e.type,e.mermaidType,e.line,e.column,e.snippet];
      }
    };
    inputs.slice(0,30).forEach(invoke);
    const warmup={...api.probe};
    api.probe.calls=api.probe.anchors=api.probe.simple=0;
    const rows=inputs.map(invoke);
    const observed={...api.probe};
    // Prove the counter also sees an eligible request for filtering.
    api.render('flowchart LR\nA-->B',{links:false});
    return {warmup,observed,positiveControl:api.probe.simple-observed.simple,rows};
  },{source:measured,inputs});
  const {rows,...counts}=result;
  assert.equal(counts.positiveControl,1);
  const digest=hash(JSON.stringify(rows));
  assert.equal(digest,JSON.parse(readFileSync('docs/data/performance/boost/incident.json')).digest);
  console.log(JSON.stringify({driver:hash(readFileSync(import.meta.filename)),module:hash(source),digest,
    browser:browser.version(),cases:rows.length,...counts},null,2));
}finally{await browser.close()}
