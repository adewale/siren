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
