import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';

/** FreeDOM is the engine and the games live beside it (Projects/<id>/ on the creator's
 *  machine, or their own repository). Nothing in the engine may name, import or depend on
 *  one particular game, or on a path of one computer: that is what keeps this CI running
 *  without any game and lets another project use the same API. */
const ROOTS=['packages','tools','examples','.github','index.html','play.html','vite.config.mjs','package.json'];
const EXT=/\.(ts|mjs|cjs|js|json|yml|yaml|py|html|bat|css|md)$/;
const SKIP=/(^|[\\/])(node_modules|\.venv[^\\/]*|dist|library|backups|coverage)([\\/]|$)/;
const FORBIDDEN:[RegExp,string][]=[
  [/island-demo/i,'nome da pasta de um jogo'],
  [/ilha-jogo/i,'nome do repositório de um jogo'],
  [/tidepaws/i,'nome de um jogo'],
  [/[A-Za-z]:\\\\(Users|sites)\\\\/,'caminho de um computador'],
  [/file:\/\/\/[A-Za-z]:/,'caminho de arquivo local'],
];

function walk(path:string,out:string[]=[]):string[]{
  let st;try{st=statSync(path);}catch{return out;}
  if(SKIP.test(path))return out;
  if(st.isDirectory()){for(const name of readdirSync(path))walk(join(path,name),out);}
  else if(EXT.test(path))out.push(path);
  return out;
}

test('a engine não depende de um jogo específico nem de caminhos deste computador',()=>{
  const files=ROOTS.flatMap(r=>walk(r));
  assert.ok(files.length>50,'a varredura precisa enxergar o código da engine');
  const bad:string[]=[];
  for(const file of files){
    const text=readFileSync(file,'utf8');
    for(const [re,why] of FORBIDDEN){
      const hit=re.exec(text);
      if(hit)bad.push(`${file}: ${why} (${hit[0]})`);
    }
  }
  assert.deepEqual(bad,[],'FreeDOM é a engine: nomes de um jogo ficam no jogo; exemplos da engine apontam para Projects/<id> ou examples/demo');
});
