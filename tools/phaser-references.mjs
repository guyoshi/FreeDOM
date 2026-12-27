/** Reference metadata only. Never executes examples, downloads assets or changes the runtime. */
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const dir=join(root,'.local','phaser-references'), cache=join(dir,'index.json');
const baseline=join(root,'docs/phaser-reference-index.json');
const hash=x=>createHash('sha256').update(x).digest('hex');
const curated=JSON.parse(readFileSync(join(root,'docs/phaser-reference-topics.json'),'utf8'));
const urls={
 tutorials:'https://phaser.io/tutorials',
 mechanics:'https://phaser.io/tutorials/game-mechanics',
 world3d:'https://phaser.io/tutorials/world3d',
 guides:'https://phaser.io/tutorials/guides',
 examples:'https://raw.githubusercontent.com/phaserjs/examples/master/public/examples.json',
 skills:'https://api.github.com/repos/phaserjs/skills/commits/main',
 examplesHead:'https://api.github.com/repos/phaserjs/examples/commits/master',
 runtime:'https://registry.npmjs.org/phaser/latest'
};
async function get(url){
 const r=await fetch(url,{headers:{'User-Agent':'FreeDOM-reference-monitor/0.5'},signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error('HTTP '+r.status+' '+url);
 const chunks=[];let size=0;
 for await(const chunk of r.body){size+=chunk.length;if(size>25*1024*1024)throw Error('Reference too large');chunks.push(chunk);}
 return Buffer.concat(chunks).toString('utf8');
}
export function tutorialLinks(html){
 const links=new Set();
 for(const m of html.matchAll(/href\s*=\s*["']([^"']+)["']/gi)){
  try{const u=new URL(m[1],urls.tutorials);if(['phaser.io','www.phaser.io'].includes(u.hostname)&&u.pathname.startsWith('/tutorials/')&&!u.pathname.includes('..')){u.search='';u.hash='';links.add('https://phaser.io'+u.pathname);}}catch{}
 }
 return [...links].sort();
}
export function exampleLinks(value){
 const found=new Set();
 function visit(x){
  if(Array.isArray(x)){for(const v of x)visit(v);}
  else if(x&&typeof x==='object'){
   if(typeof x.path==='string'){
    const s=x.path.replace(/\\/g,'/').replace(/^\.\//,'').replace(/^public\//,'').replace(/^src\//,'');
    if(/\.js$/i.test(s)&&!s.includes('..')&&!s.includes('://')&&!s.startsWith('/'))found.add(s);
   }
   for(const v of Object.values(x))if(typeof v==='object')visit(v);
  }
 }
 visit(value);return [...found].sort();
}
async function refresh(quiet=false){
 const all=await Promise.allSettled(Object.entries(urls).map(async([k,v])=>[k,await get(v)]));
 const data=Object.fromEntries(all.filter(x=>x.status==='fulfilled').map(x=>x.value));
 const errors=all.filter(x=>x.status==='rejected').map(x=>String(x.reason));
 if(errors.length){console.error(errors.join('\n'));throw Error('Reference refresh incomplete; existing cache preserved');}
 const tutorials=[...new Set([data.tutorials,data.mechanics,data.world3d,data.guides].flatMap(tutorialLinks))].sort();const examples=exampleLinks(JSON.parse(data.examples));
 if(!tutorials.length||!examples.length)throw Error('Unexpected upstream index format; existing cache preserved');
 const runtime=JSON.parse(data.runtime).version;
 const meta={runtime,skillsCommit:JSON.parse(data.skills).sha,examplesCommit:JSON.parse(data.examplesHead).sha,tutorialHash:hash(tutorials.join('\n')),exampleHash:hash(data.examples),tutorialLinks:tutorials.length,examplePaths:examples.length};
 if(!runtime||!meta.skillsCommit||!meta.examplesCommit)throw Error('Incomplete metadata');
 mkdirSync(dir,{recursive:true});writeFileSync(cache,JSON.stringify({updatedAt:new Date().toISOString(),meta,tutorials,examples,curated},null,2)+'\n');
 const fingerprint=hash(JSON.stringify(meta));const report=['# Phaser — monitor de referências','', 'Fingerprint: '+fingerprint,'', '- Versão estável npm: '+runtime,'- Commit oficial skills: '+meta.skillsCommit,'- Commit oficial exemplos: '+meta.examplesCommit,'- Links coletados no portal (categorias, guias e tutoriais, não contagem total): '+tutorials.length,'- Caminhos JS coletados do índice: '+examples.length,'','As versões e exemplos são referências; Dependabot propõe atualizar o runtime e npm ci sincroniza skills da versão aprovada. Não há merge automático. Consulte os links oficiais e não copie assets dos exemplos.','','- https://phaser.io/tutorials','- https://phaser.io/oss/examples','- https://github.com/phaserjs/skills','- https://github.com/phaserjs/phaser/releases'].join('\n');
 writeFileSync(join(dir,'report.md'),report+'\n');if(!quiet)console.log(report);else console.error('Phaser reference index refreshed');
}
async function search(query,offline=false){
 let old=JSON.parse(readFileSync(existsSync(cache)?cache:baseline,'utf8'));
 if(!offline&&Date.now()-Date.parse(old.updatedAt)>7*86400000){try{await refresh(true);old=JSON.parse(readFileSync(cache,'utf8'));}catch(e){console.error('Using last verified reference index: '+e);}}
 const q=query.toLowerCase();const hits=curated.filter(x=>JSON.stringify(x).toLowerCase().includes(q));
 console.log(JSON.stringify({query,onlineIndexUpdatedAt:old?.updatedAt??null,topics:hits,tutorials:old?.tutorials.filter(x=>x.toLowerCase().includes(q)).slice(0,100)??[],examples:old?.examples.filter(x=>x.toLowerCase().includes(q)).slice(0,100)??[],hint:'Use --refresh to retrieve the latest official metadata. Confirm API version against installed skills.'},null,2));
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 try{if(process.argv.includes('--refresh'))await refresh();else await search(process.argv.slice(2).filter(x=>x!=='--offline').join(' '),process.argv.includes('--offline'));}catch(e){console.error(String(e));process.exitCode=1;}
}
