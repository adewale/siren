// Recheck the saved benchmark campaigns and current README illustrations.
// Run separately from the product suite in a built checkout.
import {execFileSync} from 'node:child_process';
for(const file of ['readme','png-test','check-boost'])
  execFileSync(process.execPath,['evaluation/'+file+'.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['evaluation/png-test.mjs','docs/data/performance/four/png-profile.json.gz'],{stdio:'inherit'});
execFileSync(process.execPath,['evaluation/network-report.mjs','--current'],{stdio:'inherit'});
for(const name of ['network-report','status'])
  for(const campaign of ['--historical','--seven'])
    execFileSync(process.execPath,['evaluation/'+name+'.mjs',campaign],{stdio:'inherit'});
for(const file of ['check-readme','network-report','scorecard','status','shared-model'])
  execFileSync(process.execPath,['evaluation/'+file+'.mjs'],{stdio:'inherit'});
for(const flag of ['--compact','--path'])
  execFileSync(process.execPath,['evaluation/shared-model.mjs',flag],{stdio:'inherit'});
// Recompute the arithmetic from individual samples. The pinned input
// checkout is required, but the competing engines need not be installed.
const cache='docs/data/performance/cache/';
for(const [script,file] of [['uncached','delivery'],['zebra-cache','zebra']])
  execFileSync('python3',['-B','evaluation/'+script+'.py','--check',cache+file+'.json'],{stdio:'inherit'});
for(const count of [247,522])
  execFileSync(process.execPath,['evaluation/cache.mjs','--check',cache+'cache-'+count+'.json'],{stdio:'inherit'});
for(const args of [['cache-control/check.mjs'],['cache-report.mjs'],['scorecard.mjs','--cache']])
  execFileSync(process.execPath,['evaluation/'+args[0],...args.slice(1)],{stdio:'inherit'});
execFileSync(process.execPath,['evaluation/wasm-pairs.mjs','--check',cache+'cache-522.json',
  cache+'pairs.json'],{stdio:'inherit'});
execFileSync(process.execPath,['evaluation/speed-control.mjs','--check',cache+'speed.json'],{stdio:'inherit'});
