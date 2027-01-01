// Read static render(...) cases plus the upstream corpus selectors.
// Do not execute test files. Keep insertion order for the frozen extractor.
import {readdirSync,readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import ts from 'typescript';

export async function regressions(root,{includeSafety=false}={}) {
  const base=resolve(root);
  assert.equal(ts.version,'5.9.3');
  const {loadCorpus}=await import(pathToFileURL(join(base,'tests/support/corpus.ts')));
  const literals=new Set(),loaded=new Set(),patterns=new Map();
  const directory=join(base,'tests/render');
  const scan=readdirSync(directory).filter(f=>f.endsWith('.test.ts')).sort();
  const files=scan.filter(f=>!/(security|inert)/.test(f));
  for (const file of scan) {
    const code=readFileSync(join(directory,file),'utf8');
    const tree=ts.createSourceFile(file,code,ts.ScriptTarget.Latest,true);
    function visit(node) {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)){
        const [arg,rx]=node.arguments;
        const method=node.expression.text;
        if((includeSafety||files.includes(file)) && method==='render' && arg && ts.isStringLiteralLike(arg)) {
          literals.add(arg.text);
        }
        if(method==='loadCorpus' && ts.isStringLiteralLike(arg) && rx?.kind===ts.SyntaxKind.RegularExpressionLiteral) {
          const literal=rx.getText(tree),slash=literal.lastIndexOf('/');
          patterns.set(arg.text+':'+literal,[arg.text,new RegExp(literal.slice(1,slash),literal.slice(slash+1))]);
        }
      }
      ts.forEachChild(node,visit);
    }
    visit(tree);
  }
  // tests/support/railroad-oracle.ts supplies its selector through a named constant.
  const rr=/railroad-(?:ebnf-|abnf-|peg-)?beta/;
  assert.ok(readFileSync(join(base,'tests/support/railroad-oracle.ts'),'utf8').includes(String(rr)));
  patterns.set('railroad:'+String(rr),['railroad',rr]);
  const cwd=process.cwd();
  process.chdir(base);
  try {
    for(const [family,pattern] of patterns.values()){
      const sample=loadCorpus(family,pattern);
      for(const source of sample) loaded.add(source);
    }
  } finally {process.chdir(cwd)}
  return new Set([...loaded,...literals]);
}
