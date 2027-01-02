/** Contexto cirúrgico para IA: índice local/incremental do repositório, leitura de símbolo,
 * consulta granular de projeto e edição estruturada. Sem embeddings, sem API externa e sem
 * devolver arquivos/projetos inteiros quando só um pedaço foi pedido. */
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readdirSync,readFileSync,renameSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {dirname,extname,join,relative,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {deserialize,serialize} from 'node:v8';
import {validateWorkspace} from '../../packages/core/authoring.ts';
import {validateProject,type Project} from '../../packages/core/model.ts';
import {applyProgression,progressionProfileSchema} from '../../packages/core/progression-profile.ts';
import {agentHome} from './session.ts';
import {LIMITS} from './limits.ts';

export type SymbolInfo={name:string;qualified:string;kind:string;line:number;endLine:number;signature:string;doc?:string;exported:boolean};
export type FileInfo={path:string;hash:string;bytes:number;responsibility?:string;imports:{from:string;names:string[];line:number}[];exports:string[];symbols:SymbolInfo[];headings:{text:string;line:number}[];tests:{name:string;line:number}[];mentions:string[]};
export type RepoIndex={version:1;root:string;builtAt:string;files:FileInfo[];reparsed:number;reused:number;removed:number};
const ROOTS=['packages','tools','tests','docs','.agents/skills'];
const SKIP=new Set(['node_modules','Projects','backups','library','dist','saida','.local','.git']);
const EXTS=new Set(['.ts','.mjs','.md']);
export const plain=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export const estimateTokens=(chars:number)=>Math.ceil(chars/4);
const sha=(s:string|Buffer)=>createHash('sha256').update(s).digest('hex');
const posix=(p:string)=>p.split(sep).join('/');
const lineOf=(text:string,pos:number)=>text.slice(0,pos).split('\n').length;
const clip=(s:string,n=180)=>s.replace(/\s+/g,' ').trim().slice(0,n);

function walk(root:string,rel:string,out:string[]){
  const abs=join(root,rel);if(!existsSync(abs))return;
  for(const e of readdirSync(abs,{withFileTypes:true})){
    if(SKIP.has(e.name)||e.name.startsWith('~')||e.name.endsWith('.tmp'))continue;
    const child=rel?`${rel}/${e.name}`:e.name;
    if(rel.startsWith('.agents/skills')&&e.isDirectory()&&!e.name.startsWith('freedom-'))continue;
    if(e.isDirectory())walk(root,child,out);
    else if(EXTS.has(extname(e.name)))out.push(child);
  }
}
export function repoFiles(root:string){
  const out:string[]=[];for(const r of ROOTS)walk(root,r,out);
  for(const f of ['AGENTS.md','README.md'])if(existsSync(join(root,f)))out.push(f);
  return [...new Set(out)].sort();
}
function responsibility(text:string){
  const comment=/^\s*\/\*\*?([\s\S]*?)\*\//.exec(text)?.[1]||/^#\s+(.+)$/m.exec(text)?.[1]||'';
  return clip(comment.replace(/^\s*\* ?/gm,''),220)||undefined;
}
async function parseFile(root:string,path:string,text:string,hash:string):Promise<FileInfo>{
  const info:FileInfo={path,hash,bytes:Buffer.byteLength(text),responsibility:responsibility(text),imports:[],exports:[],symbols:[],headings:[],tests:[],mentions:[]};
  if(path.endsWith('.md')){
    text.split('\n').forEach((line,i)=>{const m=/^(#{1,4})\s+(.+)/.exec(line);if(m)info.headings.push({text:clip(m[2],140),line:i+1});});
    info.mentions=[...new Set([...text.matchAll(/`([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)?)`/g)].map(m=>m[1]))].slice(0,300);
    return info;
  }
  let ts:typeof import('typescript');
  try{ts=await import('typescript');}catch{throw Error('TypeScript não instalado; rode npm ci para usar context/code.');}
  const sf=ts.createSourceFile(path,text,ts.ScriptTarget.Latest,true,path.endsWith('.mjs')?ts.ScriptKind.JS:ts.ScriptKind.TS);
  const has=(n:import('typescript').Node,k:import('typescript').SyntaxKind)=>!!ts.getModifiers(n as never)?.some(m=>m.kind===k);
  const add=(name:string,kind:string,node:import('typescript').Node,exported:boolean,qualified=name)=>{
    if(!name)return;const start=node.getStart(sf),line=lineOf(text,start),endLine=lineOf(text,node.end);
    const signature=clip(text.slice(start,Math.min(node.end,start+500)).split('{')[0],220);
    const ranges=ts.getLeadingCommentRanges(text,node.getFullStart())||[];
    const doc=ranges.length?clip(text.slice(ranges[ranges.length-1].pos,ranges[ranges.length-1].end).replace(/^\/\*\*?|\*\/$/g,'').replace(/^\s*\* ?/gm,''),180):undefined;
    info.symbols.push({name,qualified,kind,line,endLine,signature,doc,exported});
    if(exported&&qualified===name)info.exports.push(name);
  };
  const visitMembers=(owner:string,node:import('typescript').Node)=>{
    node.forEachChild(child=>{
      const named=child as {name?:import('typescript').PropertyName};
      if(named.name&&(ts.isMethodDeclaration(child)||ts.isMethodSignature(child)||ts.isPropertyDeclaration(child)||ts.isPropertySignature(child)||ts.isGetAccessorDeclaration(child)||ts.isSetAccessorDeclaration(child))){
        const name=named.name.getText(sf).replace(/['"]/g,'');add(name,ts.SyntaxKind[child.kind].replace(/Declaration|Signature/g,'').toLowerCase(),child,false,`${owner}.${name}`);
      }
    });
  };
  for(const st of sf.statements){
    const exported=has(st,ts.SyntaxKind.ExportKeyword)||has(st,ts.SyntaxKind.DefaultKeyword);
    if(ts.isImportDeclaration(st)){
      const names:string[]=[];const c=st.importClause;
      if(c?.name)names.push(c.name.text);
      if(c?.namedBindings){if(ts.isNamespaceImport(c.namedBindings))names.push('* as '+c.namedBindings.name.text);else for(const e of c.namedBindings.elements)names.push(e.propertyName?`${e.propertyName.text} as ${e.name.text}`:e.name.text);}
      info.imports.push({from:st.moduleSpecifier.getText(sf).replace(/['"]/g,''),names,line:lineOf(text,st.getStart(sf))});
    }else if(ts.isExportDeclaration(st)){
      if(st.exportClause&&ts.isNamedExports(st.exportClause))for(const e of st.exportClause.elements){info.exports.push(e.name.text);add(e.name.text,'re-export',st,true);}
      if(st.moduleSpecifier)info.imports.push({from:st.moduleSpecifier.getText(sf).replace(/['"]/g,''),names:['*'],line:lineOf(text,st.getStart(sf))});
    }else if((ts.isFunctionDeclaration(st)||ts.isClassDeclaration(st)||ts.isInterfaceDeclaration(st)||ts.isTypeAliasDeclaration(st)||ts.isEnumDeclaration(st))&&st.name){
      add(st.name.text,ts.SyntaxKind[st.kind].replace(/Declaration/g,'').toLowerCase(),st,exported);
      if(ts.isClassDeclaration(st)||ts.isInterfaceDeclaration(st))visitMembers(st.name.text,st);
    }else if(ts.isVariableStatement(st)){
      for(const d of st.declarationList.declarations)if(ts.isIdentifier(d.name))add(d.name.text,'variable',d,exported);
    }
  }
  if(path.startsWith('tests/'))for(const m of text.matchAll(/\btest\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g))info.tests.push({name:clip(m[2],160),line:lineOf(text,m.index||0)});
  info.exports=[...new Set(info.exports)].sort();
  return info;
}
export async function buildIndex(root:string,options:{full?:boolean;cacheFile?:string}={}):Promise<RepoIndex>{
  root=resolve(root);const cacheFile=options.cacheFile||join(root,'.local','freedom-code-index.json');
  let old=new Map<string,FileInfo>();
  if(!options.full&&existsSync(cacheFile)){try{const raw=JSON.parse(readFileSync(cacheFile,'utf8')) as RepoIndex;if(raw.version===1&&resolve(raw.root)===root)old=new Map(raw.files.map(f=>[f.path,f]));}catch{old=new Map();}}
  const paths=repoFiles(root),files:FileInfo[]=[];let reparsed=0,reused=0;
  for(const path of paths){
    const text=readFileSync(join(root,path),'utf8'),hash=sha(text),cached=old.get(path);
    if(cached?.hash===hash){files.push(cached);reused++;}
    else{files.push(await parseFile(root,path,text,hash));reparsed++;}
  }
  const removed=[...old.keys()].filter(p=>!paths.includes(p)).length;
  const index:RepoIndex={version:1,root,builtAt:new Date().toISOString(),files,reparsed,reused,removed};
  mkdirSync(dirname(cacheFile),{recursive:true});
  /* Gravar o cache é atalho, não fonte de verdade: no Windows o rename falha (EPERM/EBUSY)
     quando outro processo lê o mesmo arquivo ao mesmo tempo; nesse caso o índice vale em
     memória e a próxima consulta reconstrói, em vez de a consulta inteira falhar. */
  const tmp=`${cacheFile}.tmp-${process.pid}`;
  try{writeFileSync(tmp,JSON.stringify(index),'utf8');renameSync(tmp,cacheFile);}
  catch{try{rmSync(tmp,{force:true});}catch{/* cache é só atalho */}}
  return index;
}
const SYNONYMS:Record<string,string[]>={pesca:['fishing','fish','peixe'],construcao:['construction','building','build','obra'],personagens:['resident','character','morador','npc'],notificacoes:['notification','notify','toast','discovery'],primeiros:['first','steps','passos'],passos:['first','steps'],inventario:['inventory','storage','bag','mochila'],relacionamentos:['friendship','relationship','social'],visitantes:['visitor','visit'],salvar:['save','autosave'],desempenho:['perf','performance','benchmark'],interface:['ui','hud','screen'],dialogo:['dialogue','talk'],dialogos:['dialogue','talk'],economia:['economy','shop','market','storage'],clima:['weather','storm','rain'],mapa:['map','scene','world'],habilidades:['abilities','skill'],colecao:['collection'],marcos:['milestone','jornada','progression']};
function terms(query:string){const base=plain(query).split(/[^a-z0-9_$]+/).filter(Boolean);return [...new Set(base.flatMap(t=>[t,...(SYNONYMS[t]||[])]))];}
function scoreText(hay:string,ts:string[]){const h=plain(hay);return ts.reduce((n,t)=>n+(h===t?12:h.includes(t)?(t.length>3?4:2):0),0);}
export type ContextOptions={fields?:string[];lists?:ListsMode};
export function contextOf(index:RepoIndex,query:string,limit=20,options:ContextOptions={}){
  const ts=terms(query);if(!ts.length)throw Error('Informe um termo de contexto.');
  const ranked=index.files.map(f=>{
    let score=scoreText(f.path,ts)*3+scoreText(f.responsibility||'',ts)*2;
    score+=f.symbols.reduce((n,s)=>n+scoreText(s.qualified,ts)*4+scoreText(s.doc||'',ts),0);
    score+=f.headings.reduce((n,h)=>n+scoreText(h.text,ts)*2,0)+f.tests.reduce((n,t)=>n+scoreText(t.name,ts)*2,0);
    if(f.path.startsWith('docs/'))score*=.72;if(f.path.startsWith('tests/'))score*=.9;
    return {f,score};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.f.path.localeCompare(b.f.path));
  const chosen=ranked.slice(0,Math.max(1,Math.min(100,limit)));
  const importers=(path:string)=>index.files.filter(f=>f.imports.some(i=>resolveImport(f.path,i.from)===path)).map(f=>f.path).slice(0,12);
  const rows=chosen.map(({f,score})=>({path:f.path,score:Math.round(score),bytes:f.bytes,estimatedTokens:estimateTokens(f.bytes),responsibility:f.responsibility,
    symbols:f.symbols.filter(s=>scoreText(s.qualified+' '+(s.doc||''),ts)>0).slice(0,6).map(s=>({qualified:s.qualified,kind:s.kind,line:s.line,signature:s.signature})),
    headings:f.headings.filter(h=>scoreText(h.text,ts)>0).slice(0,8),tests:f.tests.filter(t=>scoreText(t.name,ts)>0).slice(0,8),
    imports:f.imports.map(i=>resolveImport(f.path,i.from)||i.from).slice(0,8),importers:importers(f.path)}));
  const indexInfo={files:index.files.length,reparsed:index.reparsed,reused:index.reused,removed:index.removed,builtAt:index.builtAt};
  const cut={shown:chosen.length,total:ranked.length};
  const fields=options.fields?.length?[...new Set(options.fields)]:[];
  if(!fields.length)return {query,terms:ts,index:indexInfo,results:rows,_cut:cut};
  /* Projeção igual à do `query --fields`: a chave que volta é o próprio caminho pedido
     (ex.: `path`, `responsibility`, `symbols.0.qualified`) e campo que não existe em
     nenhuma linha mostrada volta nomeado em `unknownFields`, em vez de lista calada. */
  const unknownFields=rows.length?fields.filter(name=>!rows.some(r=>fieldAt(r,name)!==undefined)):[];
  const lists: ListsMode=options.lists??'summary';
  return {query,terms:ts,index:indexInfo,results:rows.map(r=>projectRow(r,fields,lists)),_cut:cut,
    ...(unknownFields.length?{unknownFields}:{})};
}
export function resolveImport(from:string,spec:string){
  if(!spec.startsWith('.'))return undefined;
  const parts=from.split('/').slice(0,-1);
  for(const p of spec.split('/')){if(p==='..')parts.pop();else if(p!=='.')parts.push(p);}
  return parts.join('/');
}
export function findSymbols(index:RepoIndex,name:string){
  const q=plain(name);return index.files.flatMap(f=>f.symbols.filter(s=>plain(s.qualified)===q||plain(s.name)===q).map(s=>({path:f.path,...s})));
}
export function outline(index:RepoIndex,path:string,options:{fields?:string[];parts?:string[];lists?:ListsMode}={}){
  const f=index.files.find(x=>x.path===path);if(!f)throw Error(`Arquivo não indexado: ${path}`);
  /* --parts escolhe as partes do mapa (sem ela vêm todas, na ordem de sempre). --fields
     projeta cada símbolo nos campos pedidos, do símbolo inteiro do índice (então `name` e
     `doc` também valem), com o mesmo formato e as mesmas recusas do query --fields; campo
     que não existe em nenhum símbolo mostrado volta em unknownFields. */
  const parts=options.parts?.length?new Set(options.parts):undefined;
  const querer=(name:string)=>!parts||parts.has(name);
  const fields=options.fields?.length?[...new Set(options.fields)]:[];
  const lists: ListsMode=options.lists??'summary';
  const out:Record<string,unknown>={path:f.path,bytes:f.bytes,estimatedTokens:estimateTokens(f.bytes),responsibility:f.responsibility};
  if(querer('imports'))out.imports=f.imports;
  if(querer('exports'))out.exports=f.exports;
  const unknownFields=fields.length&&f.symbols.length?fields.filter(name=>!f.symbols.some(s=>fieldAt(s,name)!==undefined)):[];
  if(querer('symbols'))
    out.symbols=fields.length
      ?f.symbols.map(s=>projectRow(s,fields,lists))
      :f.symbols.map(s=>({qualified:s.qualified,kind:s.kind,line:s.line,endLine:s.endLine,signature:s.signature,exported:s.exported}));
  if(querer('headings'))out.headings=f.headings;
  if(querer('tests'))out.tests=f.tests;
  if(querer('importers'))out.importers=index.files.filter(x=>x.imports.some(i=>resolveImport(x.path,i.from)===path)).map(x=>x.path);
  if(unknownFields.length&&querer('symbols'))out.unknownFields=unknownFields;
  return out;
}
export type ReadOptions={lines?:{from:number;to:number}};
export function readSymbol(root:string,index:RepoIndex,name:string,maxChars=12000,options:ReadOptions={}){
  const found=findSymbols(index,name);if(!found.length)throw Error(`Símbolo não encontrado: ${name}`);
  const range=options.lines;
  /* Sem --lines a resposta é a de sempre (símbolo inteiro até o teto de caracteres).
     Com --lines só vale o pedaço pedido, em linhas do arquivo, preso ao símbolo: o que
     está fora dele não sai, e `_slice` diz onde a faixa foi presa em vez de devolver
     linha de outro código em silêncio. Faixa que não toca o símbolo é erro com as linhas
     dele, não lista vazia. */
  const alvos=range?found.slice(0,8).filter(s=>s.line<=range.to&&s.endLine>=range.from):found.slice(0,8);
  if(range&&!alvos.length){
    const onde=found.slice(0,8).map(s=>`${s.qualified} (${s.path}: ${s.line}-${s.endLine})`).join(', ');
    throw Error(`As linhas pedidas (${range.from}-${range.to}) ficam fora do símbolo ${name}: ${onde}.`);
  }
  return alvos.map(s=>{
    const lines=readFileSync(join(root,s.path),'utf8').split('\n');
    const base={path:s.path,qualified:s.qualified,kind:s.kind,line:s.line,endLine:s.endLine,signature:s.signature};
    if(!range){
      let code=lines.slice(s.line-1,s.endLine).join('\n');const truncated=code.length>maxChars;if(truncated)code=code.slice(0,maxChars);
      return {...base,code,truncated};
    }
    const from=Math.max(range.from,s.line),to=Math.min(range.to,s.endLine);
    let code=lines.slice(from-1,to).join('\n');const truncated=code.length>maxChars;if(truncated)code=code.slice(0,maxChars);
    return {...base,code,truncated,_slice:{asked:{from:range.from,to:range.to},from,to,
      clamped:from!==range.from||to!==range.to,symbol:{line:s.line,endLine:s.endLine}}};
  });
}
export function references(root:string,index:RepoIndex,name:string,limit=60){
  const simple=name.split('.').pop()||name,defs=findSymbols(index,name);
  const re=new RegExp(`\\b${simple.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}\\b`,'g'),refs:{path:string;line:number;text:string;kind:string}[]=[];
  for(const f of index.files){
    const text=readFileSync(join(root,f.path),'utf8');
    text.split('\n').forEach((line,i)=>{if(re.test(line))refs.push({path:f.path,line:i+1,text:clip(line,220),kind:f.path.startsWith('tests/')?'test':f.path.endsWith('.md')?'doc':'code'});re.lastIndex=0;});
  }
  const shown=refs.slice(0,Math.max(1,Math.min(200,limit)));
  return {name,definitions:defs,references:shown,_cut:{shown:shown.length,total:refs.length},
    importers:[...new Set(defs.flatMap(d=>index.files.filter(f=>f.imports.some(i=>resolveImport(f.path,i.from)===d.path&&i.names.some(n=>n.split(' as ').pop()===simple))).map(f=>f.path)))]};
}
export function impact(root:string,index:RepoIndex,name:string){
  const refs=references(root,index,name,100);
  const tests=[...new Set(refs.references.filter(r=>r.kind==='test').map(r=>r.path))];
  const docs=[...new Set(refs.references.filter(r=>r.kind==='doc').map(r=>r.path))];
  return {...refs,tests,docs,recommendedTests:tests.length?tests:['tests/freedom-cli.test.ts']};
}

/* ---------- Consulta e edição granular de projeto ---------- */
type AnyRecord=Record<string,unknown>;
const isRecord=(v:unknown):v is AnyRecord=>!!v&&typeof v==='object'&&!Array.isArray(v);
/** Como a resposta trata lista grande: `summary` (o padrão) resume — diz quantos itens
 *  são e mostra os primeiros — e `full` devolve a lista inteira (`--lists full`). */
export type ListsMode='summary'|'full';
export function sanitize(value:unknown,depth=0,lists:ListsMode='summary'):unknown{
  if(typeof value==='string'){
    if(/^data:[^;]+;base64,/i.test(value)||value.length>600&&/^[A-Za-z0-9+/=\s]+$/.test(value))return `<binário/base64 omitido: ${value.length} caracteres>`;
    return value.length>600?value.slice(0,600)+'…':value;
  }
  if(Array.isArray(value)){
    /* Lista grande em vez de corte calado: no modo resumo a lista de objetos (quadros de
       animação, props do mapa, curvas) vira `_summary` com o tamanho e 3 exemplos a partir
       de 20 itens, e a lista de primitivos continua resumida a partir de 80. `--lists full`
       devolve inteira, sem resumir nem cortar (os limites de profundidade e de chaves
       continuam valendo). */
    if(lists==='full')return value.map(v=>sanitize(v,depth+1,lists));
    const objetos=value.length>0&&value.every(v=>isRecord(v));
    if(objetos&&value.length>LIMITS.listsSummary.objectsFrom)
      return {_summary:'lista de objetos resumida',length:value.length,
        sample:value.slice(0,LIMITS.listsSummary.sampleObjects).map(v=>sanitize(v,depth+1,lists))};
    if(value.length>LIMITS.listsSummary.anyFrom&&value.every(v=>typeof v==='string'||typeof v==='number'))
      return {_summary:`lista grande omitida`,length:value.length,sample:value.slice(0,LIMITS.listsSummary.samplePrimitives)};
    return value.slice(0,LIMITS.listsSummary.anyFrom).map(v=>sanitize(v,depth+1,lists));
  }
  if(isRecord(value)){
    if(depth>7)return '<profundidade omitida>';
    return Object.fromEntries(Object.entries(value).slice(0,100).map(([k,v])=>[k,sanitize(v,depth+1,lists)]));
  }
  return value;
}
export type LoadedProject={file:string;raw:unknown;workspace?:ReturnType<typeof validateWorkspace>;project:Project;baseProject:Project;progressionFile?:string;progression?:ReturnType<typeof progressionProfileSchema.parse>;hash:string;progressionHash?:string};
/* ---------- Cache do projeto já validado (atalho local, nunca fonte de verdade) ----------
 * Abrir o projeto do jogo custa ~700 ms, quase tudo validação (medido: ler 105 + parse 164 +
 * validateWorkspace 490-700 + clone 115 + hash 85). O cache guarda o LoadedProject validado
 * em <motor>/.local/project-cache (o mesmo .local do índice, fora do Git) e só é usado quando
 * o arquivo é o mesmo: tamanho e data batem (caminho rápido, sem ler 20 MB), ou, se o carimbo
 * mudou, o hash do texto confere (conteúdo igual continua valendo). Qualquer mudança de
 * conteúdo descarta o cache e revalida do zero — quem edita, desfaz ou troca o arquivo nunca
 * recebe resposta velha. Projeto pequeno não usa cache: validar custa menos que ler o cache. */
const PROJECT_CACHE_VERSION=1;
type ProjectCacheMeta={version:number;file:string;hash:string;size:number;mtimeMs:number;
  progressionFile?:string;progressionSize?:number;progressionMtimeMs?:number};
const projectCacheDir=(dir?:string)=>dir||join(resolve(dirname(fileURLToPath(import.meta.url)),'..','..'),'.local','project-cache');
const statLite=(p:string)=>{try{const s=statSync(p);return {size:s.size,mtimeMs:s.mtimeMs};}catch{return undefined;}};
const cacheTarget=(abs:string,dir?:string)=>join(projectCacheDir(dir),sha(abs).slice(0,24)+'.bin');
function progressionPathFor(abs:string,progressionFile?:string){
  const candidates=progressionFile?[resolve(progressionFile)]:[join(dirname(abs),'progression.json'),join(dirname(abs),'media','progression.json')];
  return candidates.find(p=>existsSync(p));
}
function cachedProject(abs:string,progressionFile?:string,dir?:string):LoadedProject|undefined{
  const target=cacheTarget(abs,dir);if(!existsSync(target))return undefined;
  let guardado:{meta:ProjectCacheMeta;loaded:LoadedProject};
  try{guardado=deserialize(readFileSync(target)) as {meta:ProjectCacheMeta;loaded:LoadedProject};}catch{return undefined;}
  const meta=guardado?.meta;if(!meta||meta.version!==PROJECT_CACHE_VERSION||meta.file!==abs)return undefined;
  const st=statLite(abs);if(!st)return undefined;
  const found=progressionPathFor(abs,progressionFile),pst=found?statLite(found):undefined;
  if(meta.progressionFile!==found||meta.progressionSize!==pst?.size||meta.progressionMtimeMs!==pst?.mtimeMs)return undefined;
  if(meta.size===st.size&&meta.mtimeMs===st.mtimeMs)return guardado.loaded;
  try{if(sha(readFileSync(abs,'utf8'))===meta.hash)return guardado.loaded;}catch{/* cai para revalidar */}
  return undefined;
}
function saveProjectCache(loaded:LoadedProject,dir?:string){
  try{
    mkdirSync(projectCacheDir(dir),{recursive:true});
    const st=statLite(loaded.file),pst=loaded.progressionFile?statLite(loaded.progressionFile):undefined;
    const meta:ProjectCacheMeta={version:PROJECT_CACHE_VERSION,file:loaded.file,hash:loaded.hash,
      size:st?.size??0,mtimeMs:st?.mtimeMs??0,progressionFile:loaded.progressionFile,
      progressionSize:pst?.size,progressionMtimeMs:pst?.mtimeMs};
    const target=cacheTarget(loaded.file,dir),tmp=`${target}.tmp-${process.pid}`;
    writeFileSync(tmp,serialize({meta,loaded}));
    renameSync(tmp,target);
  }catch{/* cache é atalho: se falhar, a resposta continua igual e só fica mais lenta */}
}
export function loadProject(file:string,progressionFile?:string,options:{cache?:boolean;cacheDir?:string}={}):LoadedProject{
  const abs=resolve(file);if(!existsSync(abs))throw Error(`Projeto não encontrado: ${file}`);
  /* FREEDOM_NO_CACHE=1 desliga o cache (para medir antes/depois com a mesma máquina). */
  const usaCache=(options.cache??(statLite(abs)?.size??0)>=LIMITS.projectCache.minBytes)&&process.env.FREEDOM_NO_CACHE!=='1';
  if(usaCache){const guardado=cachedProject(abs,progressionFile,options.cacheDir);if(guardado)return guardado;}
  const text=readFileSync(abs,'utf8');let raw:unknown;try{raw=JSON.parse(text);}catch(e){throw Error(`JSON inválido: ${e instanceof Error?e.message:String(e)}`);}
  let workspace:LoadedProject['workspace'],project:Project;
  if(isRecord(raw)&&'project'in raw){workspace=validateWorkspace(raw);project=workspace.project;}
  else{validateProject(raw);project=raw as Project;}
  const baseProject=project;
  const found=progressionPathFor(abs,progressionFile);let progression:LoadedProject['progression'],progressionHash:string|undefined;
  if(found){const ptext=readFileSync(found,'utf8');progressionHash=sha(ptext);progression=progressionProfileSchema.parse(JSON.parse(ptext));project=applyProgression(structuredClone(project),progression);}
  const loaded:LoadedProject={file:abs,raw,workspace,project,baseProject,progressionFile:found,progression,hash:sha(text),progressionHash};
  if(usaCache)saveProjectCache(loaded,options.cacheDir);
  return loaded;
}
function arr(v:unknown):AnyRecord[]{return Array.isArray(v)?v.filter(isRecord):[];}
export function collections(p:Project,raw:unknown){
  const e=(p.economy||{}) as AnyRecord,s=(p.settings||{}) as AnyRecord,d=(p.daily||{}) as AnyRecord;
  const recipes=isRecord(raw)&&Array.isArray(raw.recipes)?arr(raw.recipes):[];
  const interactions=arr(e.buildings).flatMap(b=>arr(b.interactions).map(x=>({...x,building:b.id})));
  return {
    item:arr(e.items),items:arr(e.items),building:arr(e.buildings),buildings:arr(e.buildings),
    resident:[...arr(p.residents),...arr(p.characters)],residents:[...arr(p.residents),...arr(p.characters)],
    recipe:[...recipes,...interactions],recipes:[...recipes,...interactions],
    milestone:arr(isRecord(s.milestones)?s.milestones.list:[]),milestones:arr(isRecord(s.milestones)?s.milestones.list:[]),
    animal:arr(isRecord(s.farmAnimals)?s.farmAnimals.species:[]),animals:arr(isRecord(s.farmAnimals)?s.farmAnimals.species:[]),
    dialogue:arr(d.talks),dialogues:arr(d.talks),
    map:[p.scene as unknown as AnyRecord,...arr(p.maps)],maps:[p.scene as unknown as AnyRecord,...arr(p.maps)],
    offer:arr(isRecord(e.shop)?e.shop.offers:[]),offers:arr(isRecord(e.shop)?e.shop.offers:[]),
  } as Record<string,AnyRecord[]>;
}
function originOf(loaded:LoadedProject,kind:string,id:string){
  const p=loaded.progression;if(!p)return loaded.file;
  if(kind.startsWith('item')&&p.itemPrices?.[id]!==undefined)return `${loaded.progressionFile}#itemPrices.${id}`;
  if(kind.startsWith('building')&&p.buildings?.[id])return `${loaded.progressionFile}#buildings.${id}`;
  if(kind.startsWith('milestone'))return `${loaded.progressionFile}#milestones`;
  if(kind.startsWith('offer')&&p.offers?.[id])return `${loaded.progressionFile}#offers.${id}`;
  return loaded.file;
}
/** Caminho com ponto (e índice de lista, ex.: `entities.0.name`) dentro de uma linha da
 *  coleção; campo ausente é undefined, sem criar objeto no meio do caminho. */
function fieldAt(row:AnyRecord,path:string):unknown{
  let cur:unknown=row;
  for(const part of path.split('.')){
    if(Array.isArray(cur)){const i=Number(part);if(!Number.isInteger(i)||i<0||i>=cur.length)return undefined;cur=cur[i];}
    else if(isRecord(cur)&&Object.prototype.hasOwnProperty.call(cur,part))cur=cur[part];
    else return undefined;
  }
  return cur;
}
/** Linha projetada nos campos pedidos: a chave é o próprio caminho (`price`,
 *  `profile.traits`) e o valor vai sanitizado; campo ausente na linha fica de fora. */
function projectRow(row:AnyRecord,fields:string[],lists:ListsMode='summary'):AnyRecord{
  const out:AnyRecord={};
  for(const field of fields){const value=fieldAt(row,field);if(value!==undefined)out[field]=sanitize(value,0,lists);}
  return out;
}
/** Relatório do `project inspect` projetado nos campos pedidos: a chave que volta é o próprio
 *  caminho pedido (caminho com ponto vale: `scene.width`, `profile`), como no `query --fields`,
 *  e campo que não existe no relatório volta em `unknownFields` em vez de sumir calado. */
export function projectFields(report:AnyRecord,fields:string[],lists:ListsMode='summary'){
  return {value:projectRow(report,fields,lists),unknownFields:fields.filter(name=>fieldAt(report,name)===undefined)};
}
/** Ids próximos do id que não existe (até 8), sem acento nem caixa: igual, prefixo,
 *  contém, contido ou token em comum, olhando o id e o nome da linha e devolvendo o id
 *  (ex.: `mirti` acha o item de nome Mirtilo). Só aponta nome que existe na coleção;
 *  não inventa entidade e não sugere quando o id existe mas o filtro o tirou. */
function nearbyIds(list:AnyRecord[],want:string,limit=8){
  const q=plain(want).trim();if(!q)return [];
  const qTokens=q.split(/[^a-z0-9]+/).filter(Boolean);
  const scoreOf=(p:string)=>{
    if(!p)return 0;
    if(p===q)return 100;
    if(p.startsWith(q))return 70;
    if(p.includes(q))return 55;
    if(q.includes(p)&&p.length>=3)return 45;
    const pTokens=p.split(/[^a-z0-9]+/).filter(Boolean);
    const common=qTokens.filter(t=>pTokens.includes(t)).length;
    return common?Math.min(40,20+common*5):0;
  };
  const hits:{id:string;score:number}[]=[];
  for(const r of list){
    const id=String(r.id||r.item||r.name||'');if(!id)continue;
    const score=Math.max(scoreOf(plain(id)),scoreOf(plain(String(r.name||''))));
    if(score>0)hits.push({id,score});
  }
  hits.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
  return [...new Set(hits.map(h=>h.id))].slice(0,Math.max(0,limit));
}
export type QueryOptions={fields?:string[];lists?:ListsMode};
export function queryProject(loaded:LoadedProject,kind:string,id?:string,filters:Record<string,string>={},limit=30,options:QueryOptions={}){
  const all=collections(loaded.project,loaded.raw),list=all[kind];
  if(!list)throw Error(`Coleção desconhecida: ${kind}. Use ${Object.keys(all).filter((v,i,a)=>a.indexOf(v)===i).join(', ')}`);
  let rows=list,idFound=true;
  if(id){
    rows=rows.filter(r=>String(r.id)===id||String(r.item)===id||plain(String(r.name||''))===plain(id));
    idFound=rows.length>0;
  }
  for(const [key,want] of Object.entries(filters)){
    rows=rows.filter(r=>{
      if(key==='requires')return JSON.stringify(r).includes(`"${want}"`);
      if(key==='milestone'){
        const ms=(loaded.project.settings?.milestones||{}) as AnyRecord;
        return [ms.buildings,ms.offers,ms.house,ms.when].some(m=>isRecord(m)&&String(m[String(r.id||r.item)])===want);
      }
      if(key==='trait')return JSON.stringify(r.profile||r).toLowerCase().includes(want.toLowerCase());
      const value=key.split('.').reduce<unknown>((v,k)=>isRecord(v)?v[k]:undefined,r);
      return plain(String(value??'')).includes(plain(want));
    });
  }
  const shown=rows.slice(0,Math.max(LIMITS.listLimit.min,Math.min(LIMITS.listLimit.max,limit)));
  const fields=options.fields?.length?[...new Set(options.fields)]:[];
  const lists:ListsMode=options.lists??'summary';
  /* `origin` é campo da linha, não do dado: com --fields volta só quando é pedido (a
     chave é o próprio nome `origin`, fora de `data`), então não entra em unknownFields. */
  const unknownFields=fields.length&&shown.length?fields.filter(f=>f!=='origin'&&!shown.some(r=>fieldAt(r,f)!==undefined)):[];
  const extra:{unknownFields?:string[];suggestions?:string[]}={};
  if(unknownFields.length)extra.unknownFields=unknownFields;
  if(id&&!idFound){const suggestions=nearbyIds(list,id);if(suggestions.length)extra.suggestions=suggestions;}
  return {project:loaded.file,progression:loaded.progressionFile||null,kind,id:id||null,filters,
    results:shown.map(r=>{
      const id=String(r.id||r.item||'');
      /* Sem --fields a linha é a de sempre (id, origin, data). Com --fields a linha traz
         id e os campos pedidos; a origem só vem se `origin` estiver na lista — repetir o
         mesmo caminho em cada linha era mais da metade de uma lista longa. */
      const dado=fields.length?projectRow(r,fields,lists):sanitize(r,0,lists);
      return !fields.length||fields.includes('origin')
        ?{id,origin:originOf(loaded,kind,id),data:dado}
        :{id,data:dado};
    }),
    _cut:{shown:shown.length,total:rows.length,truncated:rows.length>shown.length},...extra};
}
function parseValue(raw:string):unknown{
  if(raw==='true')return true;if(raw==='false')return false;if(raw==='null')return null;
  if(/^-?\d+(\.\d+)?$/.test(raw))return Number(raw);
  try{return JSON.parse(raw);}catch{return raw;}
}
export function parseAssignments(raw:string){
  if(raw.trim().startsWith('{')){const o=JSON.parse(raw) as AnyRecord;return Object.entries(o);}
  return raw.split(',').map(part=>{const i=part.indexOf('=');if(i<1)throw Error(`Atribuição inválida: ${part}`);return [part.slice(0,i).trim(),parseValue(part.slice(i+1).trim())] as [string,unknown];});
}
function setPath(obj:AnyRecord,path:string,value:unknown){
  const keys=path.split('.');let cur:unknown=obj;
  for(const k of keys.slice(0,-1)){if(!isRecord(cur))throw Error(`Caminho inválido: ${path}`);if(!isRecord(cur[k])&&!Array.isArray(cur[k]))cur[k]={};cur=cur[k];}
  if(Array.isArray(cur)){const i=Number(keys.at(-1));const old=cur[i];cur[i]=value;return old;}
  if(!isRecord(cur))throw Error(`Caminho inválido: ${path}`);const old=cur[keys.at(-1)!];cur[keys.at(-1)!]=value;return old;
}
function rawCollection(raw:unknown,kind:string):AnyRecord[]{
  const root=isRecord(raw)&&isRecord(raw.project)?raw.project:raw as AnyRecord;
  const e=isRecord(root.economy)?root.economy:{};const s=isRecord(root.settings)?root.settings:{};const d=isRecord(root.daily)?root.daily:{};
  const map:Record<string,unknown>={item:e.items,items:e.items,building:e.buildings,buildings:e.buildings,resident:root.residents??root.characters,residents:root.residents??root.characters,
    recipe:isRecord(raw)?raw.recipes:[],recipes:isRecord(raw)?raw.recipes:[],milestone:isRecord(s.milestones)?s.milestones.list:[],milestones:isRecord(s.milestones)?s.milestones.list:[],
    animal:isRecord(s.farmAnimals)?s.farmAnimals.species:[],animals:isRecord(s.farmAnimals)?s.farmAnimals.species:[],dialogue:d.talks,dialogues:d.talks,
    map:[root.scene,...arr(root.maps)],maps:[root.scene,...arr(root.maps)],offer:isRecord(e.shop)?e.shop.offers:[],offers:isRecord(e.shop)?e.shop.offers:[]};
  return arr(map[kind]);
}
function referencesTo(raw:unknown,id:string,limit=30){
  const out:string[]=[];const walk=(v:unknown,path:string)=>{
    if(out.length>=limit)return;
    if(v===id)out.push(path);
    else if(Array.isArray(v))v.forEach((x,i)=>walk(x,`${path}[${i}]`));
    else if(isRecord(v))for(const [k,x] of Object.entries(v))walk(x,path?`${path}.${k}`:k);
  };walk(raw,'');return out;
}
export type EditOperation={kind:string;id:string;assignments:[string,unknown][]};
export type EditOptions={apply?:boolean;progressionFile?:string;expectHash?:string;lists?:ListsMode};
/** Referências de uma edição (onde o id aparece no projeto): lista curta vai inteira, lista
 *  comprida vira resumo com o tamanho e 3 exemplos — a mesma ideia das listas grandes do
 *  query, com limiar próprio porque aqui cada item é um caminho de 30 a 60 caracteres.
 *  `--lists full` devolve a lista inteira. */
export type EditReferences=string[]|{_summary:string;length:number;sample:string[]};
function referencesFor(paths:string[],lists:ListsMode):EditReferences{
  if(lists==='full'||paths.length<=LIMITS.listsSummary.referencesFrom)return paths;
  return {_summary:'referências resumidas',length:paths.length,sample:paths.slice(0,LIMITS.listsSummary.sampleObjects)};
}

/** Lê as operações de um lote (`edit batch --ops <arquivo.json>`): lista de
 *  `{kind|collection, id, set}` ou `{operations:[...]}`; `set` é objeto
 *  campo→valor, lista de "campo=valor" ou lista de pares [campo,valor]. */
export function parseBatchOps(raw:unknown):EditOperation[]{
  const list=Array.isArray(raw)?raw:isRecord(raw)&&Array.isArray(raw.operations)?raw.operations:null;
  if(!list)throw Error('Lote pede uma lista de operações ou {operations:[...]}.');
  return list.map((op,i)=>{
    const where=`operação ${i+1} do lote`;
    if(!isRecord(op))throw Error(`${where}: pede {kind, id, set}.`);
    const kind=op.kind??op.collection,id=op.id,set=op.set??op.assignments;
    if(typeof kind!=='string'||!kind.trim())throw Error(`${where}: falta a coleção (kind).`);
    if(typeof id!=='string'||!id.trim())throw Error(`${where} (${kind}): falta o id.`);
    let assignments:[string,unknown][];
    if(isRecord(set))assignments=Object.entries(set);
    else if(Array.isArray(set)&&set.every(x=>typeof x==='string'))
      assignments=(set as string[]).flatMap(x=>parseAssignments(x));
    else if(Array.isArray(set)&&set.every(x=>Array.isArray(x)&&x.length===2&&typeof x[0]==='string'))
      assignments=set as [string,unknown][];
    else throw Error(`${where} (${kind} ${id}): set pede objeto campo→valor ou lista de "campo=valor".`);
    if(!assignments.length)throw Error(`${where} (${kind} ${id}): nenhum campo para alterar.`);
    for(const [path] of assignments)if(!path.trim())throw Error(`${where} (${kind} ${id}): campo vazio.`);
    return {kind:kind.trim(),id:id.trim(),assignments};
  });
}

/** Edição em lote multi-entidade, tudo ou nada: todas as operações caem sobre UM
 *  clone do projeto, validando schema/referências antes de qualquer gravação;
 *  operação inválida (coleção/id inexistente, campo repetido na mesma entidade,
 *  valor da progressão) recusa o lote inteiro nomeando qual falhou, sem gravar
 *  nada. Dry-run é o padrão; `--apply` grava uma vez só, atômico, com hash de
 *  concorrência e UM undo que restaura o lote inteiro. Teto de operações em
 *  limits.ts (`editBatchOps`), recusado em vez de cortado em silêncio. */
export function editBatch(file:string,ops:EditOperation[],options:EditOptions={}){
  if(!ops.length)throw Error('Lote vazio: nenhuma operação para editar.');
  if(ops.length>LIMITS.editBatchOps.max)
    throw Error(`Lote com ${ops.length} operações passa do teto de ${LIMITS.editBatchOps.max} (limits.ts); divida em lotes menores.`);
  const seen=new Set<string>();
  for(const op of ops)for(const [path] of op.assignments){
    const key=`${op.kind}\0${op.id}\0${path}`;
    if(seen.has(key))throw Error(`Lote repete o campo ${path} de ${op.kind} ${op.id}; uma escrita por campo.`);
    seen.add(key);
  }
  const loaded=loadProject(file,options.progressionFile);
  if(options.expectHash&&options.expectHash!==loaded.hash)throw Error(`Arquivo mudou desde a leitura (hash ${loaded.hash}); releia antes de editar.`);
  const known=new Set(Object.keys(collections(loaded.project,loaded.raw)));
  const next=structuredClone(loaded.raw);
  const operations=ops.map((op,i)=>{
    const where=ops.length>1?`operação ${i+1} do lote (${op.kind} ${op.id}): `:'';
    if(!known.has(op.kind))throw Error(`${where}coleção desconhecida: ${op.kind}. Use ${[...known].join(', ')}`);
    const origin=originOf(loaded,op.kind,op.id);
    if(loaded.progressionFile&&origin.startsWith(loaded.progressionFile)&&op.assignments.some(([p])=>/^(price|cost|hours|builders|minBuilders|count)/.test(p)))
      throw Error(`${where}valor efetivo vem de ${origin}; edite o perfil com: freedom edit progression <caminho> --project ${file} --set campo=valor (dry-run padrão, --apply grava só o perfil).`);
    const row=rawCollection(next,op.kind).find(r=>String(r.id||r.item)===op.id);
    if(!row)throw Error(`${where}${op.kind} não encontrado: ${op.id}`);
    const changes=op.assignments.map(([path,value])=>({path,
      before:sanitize(structuredClone(path.split('.').reduce<unknown>((v,k)=>isRecord(v)?v[k]:Array.isArray(v)?v[Number(k)]:undefined,row))),
      after:sanitize(value),_set:setPath(row,path,value)})).map(({_set,...c})=>c);
    return {kind:op.kind,id:op.id,origin,changes,references:[] as EditReferences};
  });
  if(isRecord(next)&&'project'in next)validateWorkspace(next);else validateProject(next);
  const lists:ListsMode=options.lists??'summary';
  for(const op of operations)op.references=referencesFor(referencesTo(next,op.id),lists);
  const result={ok:true,action:'edit.batch',dryRun:!options.apply,file:loaded.file,hashBefore:loaded.hash,
    operations,validation:'ok',recommendedTests:['tests/freedom-cli.test.ts','tests/authoring.test.ts']};
  if(!options.apply)return result;
  const current=readFileSync(loaded.file,'utf8');if(sha(current)!==loaded.hash)throw Error('Arquivo mudou durante a validação; nada foi gravado.');
  const undoDir=join(agentHome(),'undo');mkdirSync(undoDir,{recursive:true});
  const undoFile=join(undoDir,sha(loaded.file)+'.json');
  const nextText=JSON.stringify(next,null,2)+'\n';
  writeFileSync(undoFile,JSON.stringify({file:loaded.file,beforeHash:loaded.hash,afterHash:sha(nextText),content:current,at:new Date().toISOString()}),'utf8');
  const tmp=`${loaded.file}.tmp-${process.pid}`;writeFileSync(tmp,nextText,'utf8');renameSync(tmp,loaded.file);
  return {...result,hashAfter:sha(nextText),undo:`freedom edit undo --project ${file}`};
}

export function editProject(file:string,kind:string,id:string,assignments:[string,unknown][],options:EditOptions={}){
  const batch=editBatch(file,[{kind,id,assignments}],options);
  const op=batch.operations[0];
  return {ok:true,action:'edit',dryRun:batch.dryRun,file:batch.file,kind,id,origin:op.origin,
    hashBefore:batch.hashBefore,changes:op.changes,references:op.references,
    validation:batch.validation,recommendedTests:batch.recommendedTests,
    ...('hashAfter'in batch?{hashAfter:batch.hashAfter,undo:batch.undo}:{})};
}
export type ProgressionEditOperation={path:string;assignments:[string,unknown][]};
const PROGRESSION_SECTIONS=['milestones','inventory','buildings','offers','itemPrices','starterProps','guide'];
const FORBIDDEN_SEGMENTS=new Set(['__proto__','constructor','prototype','version']);
function progressionSegments(path:string,where:string){
  const segments=path.split('.').map(s=>s.trim());
  if(!segments.length||segments.some(s=>!s))throw Error(`${where}caminho vazio ou com segmento vazio: ${path}`);
  for(const s of segments)if(FORBIDDEN_SEGMENTS.has(s))throw Error(`${where}segmento proibido no caminho da progressão: ${s}`);
  if(!PROGRESSION_SECTIONS.includes(segments[0]))throw Error(`${where}seção de progressão desconhecida: ${segments[0]}. Use ${PROGRESSION_SECTIONS.join(', ')} (version não é editável).`);
  return segments;
}
function setProgressionPath(root:AnyRecord,segments:string[],value:unknown,where:string){
  let cur:unknown=root;
  for(let i=0;i<segments.length-1;i++){
    const k=segments[i];
    if(Array.isArray(cur)){
      const idx=Number(k);
      if(!Number.isInteger(idx)||idx<0||idx>=cur.length)throw Error(`${where}índice fora da lista em ${segments.join('.')}: ${k}`);
      cur=cur[idx];
    }else if(isRecord(cur)){
      if(cur[k]===undefined)cur[k]={};
      else if(!isRecord(cur[k])&&!Array.isArray(cur[k]))throw Error(`${where}caminho atravessa valor simples em ${segments.slice(0,i+1).join('.')}; não dá para descer.`);
      cur=cur[k];
    }else throw Error(`${where}caminho inválido: ${segments.join('.')}`);
  }
  const last=segments.at(-1)!;
  if(Array.isArray(cur)){
    const idx=Number(last);
    if(!Number.isInteger(idx)||idx<0||idx>=cur.length)throw Error(`${where}índice fora da lista em ${segments.join('.')}: ${last} (criar item de lista não é edição granular).`);
    const before=cur[idx];cur[idx]=value;return before;
  }
  if(!isRecord(cur))throw Error(`${where}caminho inválido: ${segments.join('.')}`);
  const before=cur[last];cur[last]=value;return before;
}
function checkProgressionReference(loaded:LoadedProject,segments:string[],where:string){
  const e=(loaded.baseProject.economy||{}) as AnyRecord;
  const items=new Set(arr(e.items).map(r=>String(r.id)));
  const buildings=new Set(arr(e.buildings).map(r=>String(r.id)));
  const offers=new Set(arr(isRecord(e.shop)?e.shop.offers:[]).map(r=>String(r.item)));
  const [section,key]=segments;
  if((section==='inventory'||section==='itemPrices'||section==='offers')&&key!==undefined){
    const known=section==='offers'?offers:items;
    if(!known.has(key))throw Error(`${where}${section==='offers'?'oferta':'item'} desconhecido na base: ${key}; override para id inexistente não é criado.`);
  }
  if(section==='buildings'&&key!==undefined&&!buildings.has(key))
    throw Error(`${where}construção desconhecida na base: ${key}; override para id inexistente não é criado.`);
  if(section==='milestones'&&(segments[1]==='offers'||segments[1]==='when')&&segments[2]!==undefined&&!items.has(segments[2]))
    throw Error(`${where}item desconhecido na base: ${segments[2]}.`);
  if(section==='milestones'&&segments[1]==='buildings'&&segments[2]!==undefined&&!buildings.has(segments[2]))
    throw Error(`${where}construção desconhecida na base: ${segments[2]}.`);
}
export function parseProgressionBatchOps(raw:unknown):ProgressionEditOperation[]{
  const list=Array.isArray(raw)?raw:isRecord(raw)&&Array.isArray(raw.operations)?raw.operations:null;
  if(!list)throw Error('Lote de progressão pede uma lista de operações ou {operations:[...]}.');
  return list.map((op,i)=>{
    const where=`operação ${i+1} do lote de progressão`;
    if(!isRecord(op))throw Error(`${where}: pede {path, set}.`);
    if('kind'in op||'collection'in op)throw Error(`${where}: lote misto projeto+progressão é recusado (dois arquivos quebram o tudo-ou-nada); use edit batch para a base e edit progression batch para o perfil.`);
    const path=op.path,set=op.set??op.assignments;
    if(typeof path!=='string'||!path.trim())throw Error(`${where}: falta o caminho (path).`);
    let assignments:[string,unknown][];
    if(isRecord(set))assignments=Object.entries(set);
    else if(Array.isArray(set)&&set.every(x=>typeof x==='string'))assignments=(set as string[]).flatMap(x=>parseAssignments(x));
    else if(Array.isArray(set)&&set.every(x=>Array.isArray(x)&&x.length===2&&typeof x[0]==='string'))assignments=set as [string,unknown][];
    else throw Error(`${where} (${path}): set pede objeto campo→valor ou lista de "campo=valor".`);
    if(!assignments.length)throw Error(`${where} (${path}): nenhum campo para alterar.`);
    return {path:path.trim(),assignments};
  });
}
/** Edição granular do perfil de progressão (`media/progression.json`), reusando o
 *  mesmo padrão do edit da base: dry-run padrão, diff compacto, hash de
 *  concorrência do arquivo do perfil, gravação atômica só do perfil e um undo.
 *  Valida o schema do perfil E `applyProgression` sobre a base antes de gravar
 *  (referências cruzadas, origem de desbloqueio intacta: nada aqui muda o save
 *  nem a semântica de desbloqueio, só valores autorais do perfil). Lote é só de
 *  progressão, tudo-ou-nada; lote misto com a base é recusado nomeando o motivo. */
export function editProgressionBatch(file:string,ops:ProgressionEditOperation[],options:EditOptions={}){
  if(!ops.length)throw Error('Lote de progressão vazio: nenhuma operação para editar.');
  if(ops.length>LIMITS.editBatchOps.max)
    throw Error(`Lote de progressão com ${ops.length} operações passa do teto de ${LIMITS.editBatchOps.max} (limits.ts); divida em lotes menores.`);
  const seen=new Set<string>();
  for(const op of ops)for(const [field] of op.assignments){
    const full=`${op.path}.${field}`;
    if(seen.has(full))throw Error(`Lote de progressão repete o campo ${full}; uma escrita por campo.`);
    seen.add(full);
  }
  const loaded=loadProject(file,options.progressionFile);
  if(!loaded.progressionFile||!loaded.progression)
    throw Error(`Nenhum perfil de progressão encontrado ao lado do projeto (progression.json ou media/progression.json); informe --progression <arquivo>. Criar perfil novo não é edição granular.`);
  if(options.expectHash&&options.expectHash!==loaded.progressionHash)
    throw Error(`Perfil de progressão mudou desde a leitura (hash ${loaded.progressionHash}); releia antes de editar.`);
  const next=structuredClone(loaded.progression) as unknown as AnyRecord;
  const operations=ops.map((op,i)=>{
    const where=ops.length>1?`operação ${i+1} do lote de progressão (${op.path}): `:'';
    progressionSegments(op.path,where);
    const changes=op.assignments.map(([field,value])=>{
      if(value===null)throw Error(`${where}null não apaga chave do perfil (${op.path}.${field}); apagar é decisão separada.`);
      const segments=progressionSegments(`${op.path}.${field}`,where);
      checkProgressionReference(loaded,segments,where);
      const before=setProgressionPath(next,segments,structuredClone(value),where);
      return {path:segments.join('.'),before:sanitize(structuredClone(before)),after:sanitize(value)};
    });
    return {path:op.path,origin:`${loaded.progressionFile}#${op.path}`,changes};
  });
  let parsed:ReturnType<typeof progressionProfileSchema.parse>;
  try{parsed=progressionProfileSchema.parse(next);}
  catch(e){
    const issues=isRecord(e)&&Array.isArray(e.issues)?e.issues.slice(0,5).map((x:AnyRecord)=>`${Array.isArray(x.path)?x.path.join('.'):'perfil'}: ${String(x.message)}`).join('; '):e instanceof Error?e.message:String(e);
    throw Error(`Perfil resultante inválido, nada gravado: ${issues}`);
  }
  try{applyProgression(structuredClone(loaded.baseProject),parsed);}
  catch(e){throw Error(`Perfil resultante não aplica sobre a base, nada gravado: ${e instanceof Error?e.message:String(e)}`);}
  const result={ok:true,action:ops.length>1?'edit.progression.batch':'edit.progression',dryRun:!options.apply,
    file:loaded.progressionFile,project:loaded.file,hashBefore:loaded.progressionHash,operations,
    validation:'ok',recommendedTests:['tests/agent-knowledge.test.ts','tests/progression-game.test.ts']};
  if(!options.apply)return result;
  const current=readFileSync(loaded.progressionFile,'utf8');
  if(sha(current)!==loaded.progressionHash)throw Error('Perfil mudou durante a validação; nada foi gravado.');
  const undoDir=join(agentHome(),'undo');mkdirSync(undoDir,{recursive:true});
  const undoFile=join(undoDir,sha(loaded.progressionFile)+'.json');
  const nextText=JSON.stringify(parsed,null,2)+'\n';
  writeFileSync(undoFile,JSON.stringify({file:loaded.progressionFile,beforeHash:loaded.progressionHash,afterHash:sha(nextText),content:current,at:new Date().toISOString()}),'utf8');
  const tmp=`${loaded.progressionFile}.tmp-${process.pid}`;writeFileSync(tmp,nextText,'utf8');renameSync(tmp,loaded.progressionFile);
  return {...result,hashAfter:sha(nextText),undo:`freedom edit undo --project ${file} --progression ${loaded.progressionFile}`};
}
export function editProgression(file:string,path:string,assignments:[string,unknown][],options:EditOptions={}){
  const batch=editProgressionBatch(file,[{path,assignments}],options);
  const op=batch.operations[0];
  return {ok:true,action:'edit.progression',dryRun:batch.dryRun,file:batch.file,project:batch.project,path,
    origin:op.origin,hashBefore:batch.hashBefore,changes:op.changes,validation:batch.validation,
    recommendedTests:batch.recommendedTests,
    ...('hashAfter'in batch?{hashAfter:batch.hashAfter,undo:batch.undo}:{})};
}
export function undoEdit(file:string){
  const abs=resolve(file),undoFile=join(agentHome(),'undo',sha(abs)+'.json');
  if(!existsSync(undoFile))throw Error('Nenhuma edição para desfazer neste projeto.');
  const undo=JSON.parse(readFileSync(undoFile,'utf8')) as {afterHash:string;content:string};
  const current=readFileSync(abs,'utf8');if(sha(current)!==undo.afterHash)throw Error('Arquivo mudou depois da edição; undo recusado para não sobrescrever.');
  const tmp=`${abs}.tmp-${process.pid}`;writeFileSync(tmp,undo.content,'utf8');renameSync(tmp,abs);rmSync(undoFile,{force:true});
  return {ok:true,action:'edit.undo',file:abs,restoredHash:sha(undo.content)};
}
/** Undo da edição mais recente entre a base e o perfil de progressão do projeto
 *  (cada arquivo tem o seu registro; `--progression` na CLI força o perfil). */
export function undoLastEdit(file:string){
  const abs=resolve(file);
  const candidates=[abs,join(dirname(abs),'progression.json'),join(dirname(abs),'media','progression.json')]
    .filter((p,i,a)=>a.indexOf(p)===i&&existsSync(join(agentHome(),'undo',sha(p)+'.json')));
  if(!candidates.length)throw Error('Nenhuma edição para desfazer neste projeto (base nem perfil de progressão).');
  const at=(p:string)=>{try{return String((JSON.parse(readFileSync(join(agentHome(),'undo',sha(p)+'.json'),'utf8')) as AnyRecord).at||'');}catch{return '';}};
  candidates.sort((a,b)=>at(b).localeCompare(at(a)));
  return undoEdit(candidates[0]);
}
export function measureRepo(root:string,index?:RepoIndex){
  const files=index?.files||[];const pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8')) as AnyRecord;
  const largest=[...files].sort((a,b)=>b.bytes-a.bytes).slice(0,15).map(f=>({path:f.path,bytes:f.bytes,estimatedTokens:estimateTokens(f.bytes)}));
  return {fileCount:files.length,bytes:files.reduce((n,f)=>n+f.bytes,0),estimatedTokens:estimateTokens(files.reduce((n,f)=>n+f.bytes,0)),
    dependencies:Object.keys(isRecord(pkg.dependencies)?pkg.dependencies:{}),devDependencies:Object.keys(isRecord(pkg.devDependencies)?pkg.devDependencies:{}),largest};
}
