/** One-off: moves the island game's content out of the engine, into the game's own folder.
    Run from the engine root: node tools/separar-ilha.mjs            (only lists)
                              node tools/separar-ilha.mjs --aplicar  (moves) */
import fs from 'node:fs';
import path from 'node:path';

const root=process.cwd(),apply=process.argv.includes('--aplicar');
const game='Projects/island-demo',from='examples/island',to=game+'/ferramentas';
const docs=['ISLAND_WORK','CONSTRUCTION','CULTIVATION','WOODCUTTING'];
const posix=p=>p.split(path.sep).join('/');
const at=p=>path.join(root,p);
const walk=dir=>fs.readdirSync(at(dir),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(dir+'/'+e.name):[dir+'/'+e.name]);
const tests=fs.readdirSync(at('tests')).filter(f=>f.endsWith('.test.ts')&&/examples\/island|\.\.\/island\/|Projects\/island-demo/.test(fs.readFileSync(at('tests/'+f),'utf8')));

const moves=new Map();
if(fs.existsSync(at(from)))for(const f of walk(from))moves.set(f,to+f.slice(from.length));
for(const f of tests)moves.set('tests/'+f,game+'/tests/'+f);
const old='tests/fixtures/island-32.freedom.json'; // an early copy of the game
if(fs.existsSync(at(old)))moves.set(old,game+'/tests/fixtures/island-32.freedom.json');
for(const d of docs)if(fs.existsSync(at(`docs/${d}.md`)))moves.set(`docs/${d}.md`,`${game}/docs/motor/${d}.md`);

if(!fs.existsSync(at(game))){console.error('Pasta do jogo não encontrada: '+game);process.exit(1);}
const clash=[...moves.values()].filter(f=>fs.existsSync(at(f)));
if(clash.length){console.error('Nada foi mudado: já existe no destino:\n  '+clash.slice(0,10).join('\n  '));process.exit(1);}
if(!moves.size){console.log('Nada a mover: a ilha já está na pasta do jogo.');process.exit(0);}
console.log(`${moves.size} arquivos vão sair do motor para ${game} (ferramentas, tests, docs/motor).`);
if(!apply){console.log('Só listagem. Use --aplicar para mover.');process.exit(0);}

/** Relative paths keep pointing at the same file after both ends moved. */
function retarget(text,oldFile,newFile){
  text=text.replace(/(['"`])((?:\.\.?\/)[^'"`\n]*)\1/g,(all,q,spec)=>{
    const target=posix(path.posix.normalize(path.posix.join(path.posix.dirname(oldFile),spec)));
    let next=moves.get(target)??target;
    if(next===target){ // a folder that moved along
      if(target===from||target.startsWith(from+'/'))next=to+target.slice(from.length);
    }
    let rel=path.posix.relative(path.posix.dirname(newFile),next);
    if(!rel.startsWith('.'))rel='./'+rel;
    if(spec.endsWith('/')&&!rel.endsWith('/'))rel+='/';
    return q+rel+q;
  });
  return text.replaceAll(from+'/',to+'/').replaceAll("'"+old+"'","'"+moves.get(old)+"'");
}
for(const [a,b] of moves){
  fs.mkdirSync(path.dirname(at(b)),{recursive:true});
  if(/\.(ts|mjs|md)$/.test(a))fs.writeFileSync(at(b),retarget(fs.readFileSync(at(a),'utf8'),a,b));
  else fs.copyFileSync(at(a),at(b));
}
for(const a of moves.keys())fs.rmSync(at(a));
fs.rmSync(at(from),{recursive:true,force:true});
fs.rmSync(at('packages/runtime-phaser/main.ts'),{force:true});
for(const d of ['ARCHITECTURE','AUTHORING','EVENTS','STUDIO']){
  const f=at(`docs/${d}.md`);if(!fs.existsSync(f))continue;
  const before=fs.readFileSync(f,'utf8'),after=before.replaceAll(from+'/',d==='STUDIO'?to+'/':'examples/demo/');
  if(after!==before)fs.writeFileSync(f,after);
}
console.log('Pronto.');
