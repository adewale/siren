// Run through the installed bin links. Keep a fresh process per invocation so
// the tests exercise argument parsing, stream separation and exit codes.
import assert from 'node:assert/strict';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {editorPage} from '../tools/offline.mjs';

export async function installedCli(cwd,run,bun,version,source,svg) {
  const command=(args,input='',name='siren')=>{
    const bin=join(cwd,'node_modules/.bin',name);
    return bun?run('bun',['--bun',bin,...args],input):run(bin,args,input);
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
  assert.match(command(['--help']),/Usage: siren .*file\.mmd/);
  assert.equal(command(['-v']).trim(),version);
  assert.deepEqual(json(['--version']),{ok:true,version});
  assert.match(json(['--help']).help,/--editor/);
  // Run from the installed package, with no renderer or template in cwd.
  // No positional input means examples only, even if stdin has content.
  const page=join(cwd,'siren.html');
  assert.deepEqual(json(['--editor'],Buffer.from([255])),{ok:true,format:'html',output:'siren.html'});
  const plain=readFileSync(page,'utf8');
  assert.ok(plain===editorPage(),'The installed editor must match the source build');
  reject(['--editor'],'','EEXIST');
  assert.ok(readFileSync(page,'utf8')===plain);
  for(const item of ['--check','--capabilities','--no-images','--version'])
    reject(['--editor',item],'','usage',2);
  reject(['--editor','-','-o','bad.html'],Buffer.from([255]),'input');
  for(const character of ['a','地'])reject(['--editor','-','-o','bad.html'],character.repeat(50001),'limit');
  assert.ok(!existsSync(join(cwd,'bad.html')));
  const draft='%% </script> @@module@@ @@notices@@ $& 🧭\nflowchart LR\nA -->';
  const embedded=editorPage(draft);
  assert.ok(!embedded.includes('</script> @@module@@')&&embedded.includes('@@module@@ @@notices@@ $& 🧭'));
  assert.deepEqual(json(['--editor','-','-o','input.html'],draft),{ok:true,format:'html',output:'input.html'});
  assert.ok(readFileSync(join(cwd,'input.html'),'utf8')===embedded);
  writeFileSync(join(cwd,'draft.mmd'),draft);
  assert.match(command(['--editor','draft.mmd','-o','my page.html']),/^Open file:\/\/.*my%20page\.html in a browser\./);
  assert.ok(readFileSync(join(cwd,'my page.html'),'utf8')===embedded);
  reject(['--editor','draft.mmd','-o','draft.mmd'],'','EEXIST');
  assert.equal(readFileSync(join(cwd,'draft.mmd'),'utf8'),draft);
  const guide=readFileSync(join(cwd,'node_modules/@adewale/siren/docs/AGENTS.md'),'utf8');
  const sample=guide.match(/\x60{3}json\n(.+)\n\x60{3}/)[1];
  assert.deepEqual(json(['--check','--no-links','--no-images','-'],'flowchart LR\n  A --> B\n'),JSON.parse(sample));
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
  const bin=join(cwd,'node_modules/.bin/siren');
  const attempts=await Promise.allSettled(['example.mmd','info.mmd'].map(file=>
    promisify(execFile)(bun?'bun':bin,[...(bun?['--bun',bin]:[]),file,'--json','-o','race.svg'],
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
}
