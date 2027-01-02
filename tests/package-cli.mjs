// Run through the installed bin links. Keep a fresh process per invocation so
// the tests exercise argument parsing, stream separation and exit codes.
import assert from 'node:assert/strict';
import {copyFileSync,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

// Observe calls at the public API boundary. A private copy of the installed
// script resolves its relative import to this counter and the real renderer.
function singleRender(cwd,run,node,source,svg) {
  mkdirSync(join(cwd,'js'));
  mkdirSync(join(cwd,'dist'));
  copyFileSync(join(cwd,'node_modules/@ade_oshineye/siren/js/compile.mjs'),join(cwd,'js/compile.mjs'));
  writeFileSync(join(cwd,'dist/node.js'),`
    import {render as draw} from '@ade_oshineye/siren/node';
    let calls=0;
    export function render(source,options) {
      calls++;
      // Explicit true flags would disable the default source path.
      if(Object.keys(options??{}).length)throw Error('Unexpected drawing options');
      return draw(source,options);
    }
    process.on('exit',()=>{ if(calls!==1)throw Error('Expected one render, got '+calls) });
  `);
  assert.equal(run(node,['js/compile.mjs'],source),svg);
  const check=JSON.parse(run(node,['js/compile.mjs','--check','--json'],source));
  const saved=JSON.parse(run(node,['js/compile.mjs','--json','-o','single.svg'],source));
  assert.deepEqual(saved,{...check,output:'single.svg'});
  assert.equal(readFileSync(join(cwd,'single.svg'),'utf8'),svg);
}

export async function installedCli(cwd,run,bun,version,source,svg,node) {
  // Normally exercise the installed shebang. A consumer-runtime probe
  // runs that same bin link under the requested executable.
  const prefix=bun?['bun','--bun']:node?[node]:[];
  const cli=(name='siren')=>[...prefix,join(cwd,'node_modules/.bin',name)];
  const command=(args,input='',name='siren')=>{
    const [exe,...argv]=cli(name);
    return run(exe,[...argv,...args],input);
  };
  const json=(args,input)=>JSON.parse(command(['--json',...args],input));
  const reject=(args,input,code,status=1)=>{
    let diagnostic;
    assert.throws(()=>json(args,input),error=>{
      assert.equal(error.status,status);
      assert.equal(error.stdout,'');
      const result=JSON.parse(error.stderr);
      assert.equal(result.ok,false);
      diagnostic=result.error;
      assert.equal(diagnostic.code,code);
      assert.ok(diagnostic.message.length>0);
      if(code!=='syntax')assert.ok(!diagnostic.line&&!diagnostic.column);
      return true;
    });
    return diagnostic;
  };
  const help=command(['--help']).trimEnd();
  assert.match(help,/Usage: siren .*file\.mmd/);
  assert.doesNotMatch(help,/--editor|siren-compile/);
  assert.equal(command(['--help'],'','siren-compile').trimEnd(),help);
  assert.equal(json(['--help']).help,help);
  assert.equal(command(['-v']).trim(),version);
  assert.deepEqual(json(['--version']),{ok:true,version});
  // Reject the retired flag before reading a draft or creating any output.
  reject(['--editor'],'','usage',2);
  reject(['--editor','-','-o','review.html'],source,'usage',2);
  for(const file of ['siren.html','review.html'])assert.ok(!existsSync(join(cwd,file)));
  const guide=readFileSync(join(cwd,'node_modules/@ade_oshineye/siren/docs/AGENTS.md'),'utf8');
  const sample=guide.match(/\x60{3}json\n(.+)\n\x60{3}/)[1];
  const input='flowchart LR\n  A --> B\n';
  const flags=['--no-links','--no-images','-'];
  const {output:file,...metadata}=JSON.parse(sample);
  assert.equal(file,'chart.svg');
  assert.deepEqual(json([...flags,'-o',file],input),{...metadata,output:file});
  assert.equal(readFileSync(join(cwd,file),'utf8'),command(flags,input));
  assert.deepEqual(json(['--check',...flags],input),metadata);
  const capabilities=JSON.parse(readFileSync('docs/data/model-capabilities.json','utf8'));
  assert.deepEqual(json(['--capabilities']),{ok:true,...capabilities});
  assert.equal(command(['--capabilities']).trim().split('\n').length,capabilities.families.length);
  for(const flag of ['--check','--help','-h'])reject(['--capabilities',flag],'','usage',2);
  // Passing an empty shell variable must never consume a different diagram.
  reject(['--check',''],source,'usage',2);
  assert.equal(command([],source),svg);
  assert.equal(command(['-'],source,'siren-compile'),svg);
  assert.equal(command(['--check'],source),'');
  const {ok,type,mermaidType,width,height,fits}=json(['--max-width','800'],source);
  assert.ok(ok&&type==='flowchart'&&width>0&&height>0&&typeof fits==='boolean');
  assert.equal(json([],source).svg,svg);
  // Each suppression flag affects only its own kind of reference. Compare
  // the entire CLI result to a direct call in the same installed runtime.
  const linked='flowchart LR\nA@{ img: "https://example.org/a.png", w: 60, h: 60 } --> B\nclick B "https://example.org"';
  const script=`
    import {render} from '@ade_oshineye/siren/node';
    const text=${JSON.stringify(linked)};
    console.log(JSON.stringify([render(text),render(text,{links:false}),render(text,{images:false}),
      render(text,{links:false,images:false})]));
  `;
  const expected=JSON.parse(bun?run('bun',['-e',script]):run(node||process.execPath,['--input-type=module','-e',script]));
  assert.equal(expected[0].links.length,1);
  assert.match(expected[0].svg,/<image /);
  for(const [i,args] of [[],['--no-links'],['--no-images'],['--no-links','--no-images']].entries())
    assert.deepEqual(json(args,linked),{ok:true,...expected[i]});
  writeFileSync(join(cwd,'example.mmd'),source);
  assert.equal(command(['example.mmd']),svg);
  assert.deepEqual(json(['--check','--max-width','800','example.mmd']),
    {ok,type,mermaidType,width,height,fits});
  const output=join(cwd,'diagram.svg');
  const written=json(['example.mmd','-o','diagram.svg']);
  assert.equal(written.output,'diagram.svg');
  assert.equal(written.ok,true);
  assert.ok(!('svg' in written));
  reject(['-o','diagram.svg'],'info','EEXIST');
  assert.equal(readFileSync(output,'utf8'),svg);
  reject(['example.mmd','-o','example.mmd'],'','EEXIST');
  assert.equal(readFileSync(join(cwd,'example.mmd'),'utf8'),source);
  // Either writer may win. The loser must not truncate the winner's SVG.
  writeFileSync(join(cwd,'info.mmd'),'info');
  const [exe,...argv]=cli();
  const attempts=await Promise.allSettled(['example.mmd','info.mmd'].map(file=>
    promisify(execFile)(exe,[...argv,file,'--json','-o','race.svg'],
      {cwd,encoding:'utf8',timeout:30000})));
  const winners=attempts.filter(row=>row.status==='fulfilled');
  assert.equal(winners.length,1);
  const loser=attempts.find(row=>row.status==='rejected').reason;
  assert.equal(loser.code,1);
  assert.equal(JSON.parse(loser.stderr).error.code,'EEXIST');
  const winner=JSON.parse(winners[0].value.stdout);
  assert.equal(winner.ok,true);
  assert.equal(readFileSync(join(cwd,'race.svg'),'utf8'),winner.type==='info'?command([],'info'):svg);
  const error=reject(['-o','bad.svg'],'graph LR\nA -->','syntax');
  assert.equal(error.line,2);
  assert.equal(error.column,6);
  assert.match(error.snippet,/A -->/);
  assert.equal(error.type,'flowchart');
  assert.deepEqual(reject(['--check'],'graph LR\nA -->','syntax'),error);
  assert.deepEqual(reject([],'graph LR\nA -->','syntax'),error);
  reject(['--check','-o','bad.svg'],source,'usage',2);
  assert.ok(!existsSync(join(cwd,'bad.svg')));
  reject(['--unknown-option'],source,'usage',2);
  reject(['--now','never'],source,'usage');
  reject(['missing.mmd'],'','ENOENT');
  reject([],Buffer.from([255]),'input');
  reject([], 'info\n%%'+'x'.repeat(49994),'limit');
  // A multibyte source at the exact UTF-16 boundary spans multiple reads.
  const limit='info\n%%'+'地'.repeat(49993);
  assert.equal(json(['--check'],limit).type,'info');
  writeFileSync(join(cwd,'oversized.mmd'),limit+'地'.repeat(10));
  reject(['oversized.mmd'],'','limit');
  const clock=['--now','1768478400000','--no-responsive'];
  const gantt='gantt\ndateFormat YYYY-MM-DD\nA :2026-01-01, 30d';
  assert.equal(command(clock,gantt),command(clock,gantt,'siren-compile'));
  assert.ok(!command(clock,gantt).includes('max-width:100%'));
  writeFileSync(join(cwd,'--json'),source);
  // Bun strips the first -- after the script name. Prefixing a path with
  // ./ is portable. Also test the CLI's own option terminator.
  assert.equal(command(['./--json']),svg);
  assert.equal(command(bun?['--','--','--json']:['--','--json']),svg);
  if(!bun)singleRender(cwd,run,node||process.execPath,source,svg);
}
