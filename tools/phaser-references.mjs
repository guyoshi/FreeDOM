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
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[-_/%]+/g,' ').replace(/\s+/g,' ').trim();
export function searchIndex(index,query,offset=0,limit=100){
 const tokens=normalize(query).split(' ').filter(Boolean);
 const matches=text=>tokens.every(q=>normalize(text).includes(q));
 const tutorials=index.tutorials.filter(matches),examples=index.examples.filter(matches);
 const topics=curated.filter(x=>matches(JSON.stringify(x)));
 return {query,onlineIndexUpdatedAt:index.updatedAt??null,topics,totals:{tutorials:tutorials.length,examples:examples.length},offset,limit,tutorials:tutorials.slice(offset,offset+limit),examples:examples.slice(offset,offset+limit),examplesCommit:index.meta?.examplesCommit,exampleSourceBase:'https://github.com/phaserjs/examples/blob/'+(index.meta?.examplesCommit??'master')+'/public/src/',hint:'Use --all or --offset N --limit N for every result; --refresh to retrieve latest metadata. Confirm API version against installed skills.'};
}
/** Curated external knowledge is local/read-only, never installs or fetches a repo. */
export function searchExternalReferences(catalog,query,offset=0,limit=100){
 const tokens=normalize(query).split(' ').filter(Boolean);
 const hits=catalog.entries.filter(entry=>tokens.every(token=>normalize([entry.id,entry.domain,entry.topics,entry.use,entry.stage].join(' ')).includes(token)));
 return {query,checkedAt:catalog.checkedAt,total:hits.length,offset,limit,references:hits.slice(offset,offset+limit).map(({readmeBlob,...compact})=>compact),hint:'External references are research, not installed or approved dependencies. Start with FreeDOM capabilities and the installed Phaser 4 API; check upstream source/license before reuse.'};
}
function searchExternal(query,offset,limit){
 const catalog=JSON.parse(readFileSync(join(root,'docs/external-reference-catalog.json'),'utf8'));
 console.log(JSON.stringify(searchExternalReferences(catalog,query,offset,limit),null,2));
}
async function search(query,offline=false,offset=0,limit=100){
 let old=JSON.parse(readFileSync(existsSync(cache)?cache:baseline,'utf8'));
 if(!offline&&Date.now()-Date.parse(old.updatedAt)>7*86400000){try{await refresh(true);old=JSON.parse(readFileSync(cache,'utf8'));}catch(e){console.error('Using last verified reference index: '+e);}}
 console.log(JSON.stringify(searchIndex(old,query,offset,limit),null,2));
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 try{const args=process.argv.slice(2),external=args.includes('--external');if(args.includes('--refresh')){if(external)throw Error('External catalog is curated; update docs/external-reference-catalog.json after source review');await refresh();}else{let offset=0,limit=external?12:100;const terms=[];for(let i=0;i<args.length;i++){const a=args[i];if(a==='--offline'||a==='--external')continue;if(a==='--all'){limit=100000;continue;}if(a==='--offset'||a==='--limit'){const n=Number(args[++i]);if(!Number.isSafeInteger(n)||n<0||n>100000||(a==='--limit'&&n===0))throw Error('Invalid page size');if(a==='--offset')offset=n;else limit=n;continue;}terms.push(a);}if(external)searchExternal(terms.join(' '),offset,limit);else await search(terms.join(' '),args.includes('--offline'),offset,limit);}}catch(e){console.error(String(e));process.exitCode=1;}
}
