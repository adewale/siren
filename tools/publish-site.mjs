// Commit dist/site to the gh-pages branch and push it. The checkout, its index
// and its current branch are left alone.
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';

const temp=mkdtempSync(join(tmpdir(),'siren-site-'));
const env={...process.env,GIT_INDEX_FILE:join(temp,'index')};
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',env}).trim();
const checkout=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
try {
  if(!existsSync('dist/site/index.html'))throw Error('Run npm run site first');
  // Readers should only see an editor built from reviewed source.
  checkout('fetch','--quiet','origin','main');
  const source=checkout('rev-parse','HEAD');
  if(checkout('status','--porcelain') || source!==checkout('rev-parse','FETCH_HEAD'))
    throw Error('Publish from a clean checkout of the latest main');
  const parent=checkout('ls-remote','origin','refs/heads/gh-pages').split('\t')[0];
  if(parent)checkout('fetch','--quiet','origin',parent);
  git('--work-tree',resolve('dist/site'),'add','--all','--force','.');
  const tree=git('write-tree');
  if(parent && tree===checkout('rev-parse',parent+'^{tree}'))console.log('The published editor is already up to date');
  else {
    const commit=git('commit-tree',tree,...(parent?['-p',parent]:[]),'-m','Publish the editor from '+source);
    // Without force, a push that raced with another is refused.
    checkout('push','origin',commit+':refs/heads/gh-pages');
    console.log('Published',source.slice(0,7),'to gh-pages');
  }
} finally { rmSync(temp,{recursive:true,force:true}) }
