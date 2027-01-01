/** Contexto inteligente do FreeDOM — o mapa do código e a consulta granular dos dados do jogo
 *  que uma IA usa para não abrir arquivo inteiro. Só lê: não grava, não muda nada.
 *
 *    npm run context -- map
 *    npm run context -- symbol think
 *    npm run context -- refs think [--limit 20]
 *    npm run context -- impact packages/core/behavior.ts
 *    npm run context -- data <projeto.freedom.json> shape [--at project.settings] [--depth 2]
 *    npm run context -- data <projeto.freedom.json> get project.settings [--limit 20]
 *    npm run context -- data <projeto.freedom.json> find "Bancada" [--limit 20]
 *
 *  --json devolve os mesmos dados em objeto, para outra ferramenta ou IA.
 */
import {readdirSync,readFileSync,statSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';

export type Source={path:string;text:string};
export type Def={path:string;line:number;kind:string;name:string;signature:string;exported:boolean};
export type ImportRef={from:string;spec:string;resolved:string|null};
export type CodeIndex={sources:Source[];defs:Def[];imports:ImportRef[]};

const dirOf=(p:string)=>{const i=p.lastIndexOf('/');return i<0?'':p.slice(0,i);};
const norm=(p:string)=>{
  const out:string[]=[];
  for(const part of p.split('/')){if(!part||part==='.')continue;if(part==='..')out.pop();else out.push(part);}
  return out.join('/');
};
/** Caminho do repositório que um `import`/`export ... from` aponta, ou null se for pacote externo. */
export const resolveSpec=(from:string,spec:string):string|null=>spec.startsWith('.')?norm(`${dirOf(from)}/${spec}`):null;

/** Declarações (funções, classes, métodos, constantes, tipos) e imports de um arquivo TypeScript. */
export function parseDeclarations(path:string,text:string):{defs:Def[];specs:string[]}{
  const file=ts.createSourceFile(path,text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
  const defs:Def[]=[];const specs:string[]=[];
  const lineOf=(n:ts.Node)=>file.getLineAndCharacterOfPosition(n.getStart(file)).line+1;
  const exported=(n:ts.Node)=>((n as {modifiers?:readonly {kind:number}[]}).modifiers??[]).some(m=>m.kind===ts.SyntaxKind.ExportKeyword);
  const cut=(s:string)=>s.length>110?`${s.slice(0,107)}...`:s;
  const params=(list:readonly ts.ParameterDeclaration[])=>list.map(p=>p.getText(file)).join(', ');
  const add=(n:ts.Node,kind:string,name:string,signature:string)=>defs.push({path,line:lineOf(n),kind,name,signature:cut(signature),exported:exported(n)});
  for(const st of file.statements){
    if(ts.isImportDeclaration(st)&&ts.isStringLiteral(st.moduleSpecifier))specs.push(st.moduleSpecifier.text);
    else if(ts.isExportDeclaration(st)&&st.moduleSpecifier&&ts.isStringLiteral(st.moduleSpecifier))specs.push(st.moduleSpecifier.text);
    else if(ts.isFunctionDeclaration(st)&&st.name)
      add(st,'function',st.name.text,`${st.name.text}(${params(st.parameters)})${st.type?`: ${st.type.getText(file)}`:''}`);
    else if(ts.isClassDeclaration(st)&&st.name){
      add(st,'class',st.name.text,`class ${st.name.text}`);
      for(const m of st.members)if(ts.isMethodDeclaration(m)&&ts.isIdentifier(m.name))
        defs.push({path,line:lineOf(m),kind:'method',name:`${st.name.text}.${m.name.text}`,signature:cut(`${m.name.text}(${params(m.parameters)})${m.type?`: ${m.type.getText(file)}`:''}`),exported:exported(st)});
    }
    else if(ts.isInterfaceDeclaration(st))add(st,'interface',st.name.text,`interface ${st.name.text}`);
    else if(ts.isTypeAliasDeclaration(st))add(st,'type',st.name.text,`type ${st.name.text}`);
    else if(ts.isEnumDeclaration(st))add(st,'enum',st.name.text,`enum ${st.name.text}`);
    else if(ts.isVariableStatement(st))for(const d of st.declarationList.declarations){
      const name=d.name.getText(file),init=d.initializer;
      if(init&&(ts.isArrowFunction(init)||ts.isFunctionExpression(init)))
        add(d,'function',name,`${name}(${params(init.parameters)})${init.type?`: ${init.type.getText(file)}`:''}`);
      else add(d,'const',name,`${name}${d.type?`: ${d.type.getText(file)}`:''}`);
    }
  }
  return {defs,specs};
}

export function buildCodeIndex(sources:Source[]):CodeIndex{
  const defs:Def[]=[];const imports:ImportRef[]=[];
  for(const s of sources){
    const parsed=parseDeclarations(s.path,s.text);
    defs.push(...parsed.defs);
    for(const spec of parsed.specs)imports.push({from:s.path,spec,resolved:resolveSpec(s.path,spec)});
  }
  return {sources,defs,imports};
}

const CODE=/\.(ts|mjs)$/;
const SKIP=new Set(['node_modules','dist','backups','coverage']);
/** Fontes de código do motor (sem node_modules, dist e backups). */
export function loadSources(root='.',dirs=['packages','tools','tests']):Source[]{
  const out:Source[]=[];
  const walk=(rel:string)=>{
    let st;try{st=statSync(join(root,rel));}catch{return;}
    if(st.isDirectory()){for(const name of readdirSync(join(root,rel)).sort()){if(SKIP.has(name))continue;walk(`${rel}/${name}`);}}
    else if(CODE.test(rel))out.push({path:rel,text:readFileSync(join(root,rel),'utf8')});
  };
  for(const d of dirs)walk(d);
  return out;
}

/** Definições com o nome pedido; sem igual exato, as que contêm o texto. */
export function lookup(index:CodeIndex,name:string):Def[]{
  const exact=index.defs.filter(d=>d.name===name);
  if(exact.length)return exact;
  const lower=name.toLowerCase();
  return index.defs.filter(d=>d.name.toLowerCase().includes(lower));
}

export type RefHit={path:string;line:number;text:string;definition:boolean};
/** Onde o nome aparece no código, marcando a linha que o define. */
export function references(index:CodeIndex,name:string,limit=40):{total:number;hits:RefHit[]}{
  const escaped=name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const re=new RegExp(`\\b${escaped}\\b`);
  const defs=new Set(index.defs.filter(d=>d.name===name||d.name.endsWith(`.${name}`)).map(d=>`${d.path}:${d.line}`));
  const hits:RefHit[]=[];let total=0;
  for(const s of index.sources){
    const lines=s.text.split('\n');
    for(let i=0;i<lines.length;i++)if(re.test(lines[i])){
      total++;
      if(hits.length<limit)hits.push({path:s.path,line:i+1,text:lines[i].trim().slice(0,120),definition:defs.has(`${s.path}:${i+1}`)});
    }
  }
  return {total,hits};
}

export type Impact={files:string[];direct:string[];indirect:string[];tests:string[]};
/** Quem depende de um arquivo (ou do arquivo que define um símbolo): diretos, um nível além e testes. */
export function impactOf(index:CodeIndex,target:string):Impact{
  const known=index.sources.some(s=>s.path===target);
  const files=known?[target]:[...new Set(lookup(index,target).map(d=>d.path))];
  const direct=new Set<string>();const indirect=new Set<string>();
  for(const imp of index.imports)if(imp.resolved&&files.includes(imp.resolved)&&!files.includes(imp.from))direct.add(imp.from);
  for(const imp of index.imports)if(imp.resolved&&direct.has(imp.resolved)&&!files.includes(imp.from)&&!direct.has(imp.from))indirect.add(imp.from);
  return {files,direct:[...direct],indirect:[...indirect],tests:[...files,...direct,...indirect].filter(p=>p.startsWith('tests/'))};
}

/** Pedaços de um caminho como `project.settings` ou `recipes[2].inputs`. */
export function pathParts(path:string):(string|number)[]{
  const out:(string|number)[]=[];const re=/([^.[\]]+)|\[(\d+)\]/g;let m:RegExpExecArray|null;
  while((m=re.exec(path)))out.push(m[2]!==undefined?Number(m[2]):m[1]);
  return out;
}

/** Valor num caminho do JSON; undefined quando o caminho não existe. */
export function getPath(value:unknown,path:string):unknown{
  let cur:unknown=value;
  for(const part of pathParts(path)){
    if(cur==null)return undefined;
    if(typeof part==='number'){if(!Array.isArray(cur))return undefined;cur=cur[part];}
    else{if(typeof cur!=='object'||Array.isArray(cur))return undefined;cur=(cur as Record<string,unknown>)[part];}
  }
  return cur;
}

/** Forma do JSON em poucas linhas: chaves, tamanhos e o primeiro item de cada lista. */
export function shape(value:unknown,depth=2,limit=16):string[]{
  const lines:string[]=[];
  const walk=(v:unknown,path:string,d:number)=>{
    const label=path||'(raiz)';
    if(Array.isArray(v)){
      const sample=v.find(x=>x&&typeof x==='object'&&!Array.isArray(x));
      const keys=sample?Object.keys(sample as object).slice(0,limit):[];
      lines.push(`${label}: [${v.length}]${keys.length?` cada item: ${keys.join(', ')}`:''}`);
      if(d<depth&&sample)walk(sample,`${label}[0]`,d+1);
    }else if(v&&typeof v==='object'){
      const keys=Object.keys(v);
      lines.push(`${label}: {${keys.length}} ${keys.slice(0,limit).join(', ')}${keys.length>limit?' …':''}`);
      if(d<depth)for(const k of keys.slice(0,limit))walk((v as Record<string,unknown>)[k],path?`${path}.${k}`:k,d+1);
    }else lines.push(`${label} = ${JSON.stringify(v)}`);
  };
  walk(value,'',0);
  return lines;
}

/** Onde um texto aparece nos dados do jogo (valores de texto, sem diferenciar maiúsculas). */
export function findText(value:unknown,needle:string,limit=40):{total:number;hits:{path:string;value:string}[]}{
  const re=new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i');
  const hits:{path:string;value:string}[]=[];let total=0;
  const walk=(v:unknown,path:string)=>{
    if(typeof v==='string'){
      if(re.test(v)){total++;if(hits.length<limit)hits.push({path,value:v.length>120?`${v.slice(0,117)}...`:v});}
    }else if(Array.isArray(v))v.forEach((x,i)=>walk(x,`${path}[${i}]`));
    else if(v&&typeof v==='object')for(const [k,x] of Object.entries(v))walk(x,path?`${path}.${k}`:k);
  };
  walk(value,'');
  return {total,hits};
}

/** JSON pronto para a resposta: listas compridas cortadas com a conta do que sobrou. */
export function limited(value:unknown,limit=20):unknown{
  if(Array.isArray(value))return value.length>limit?[...value.slice(0,limit),`… +${value.length-limit} itens`]:value;
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).slice(0,limit));
  return value;
}

export type Group={name:string;files:number;lines:number;exports:number};
const groupOf=(path:string)=>{const parts=path.split('/');return parts[0]==='packages'?`${parts[0]}/${parts[1]}`:parts[0];};
/** Tamanho do código por pasta e os maiores arquivos — o mapa que evita ler tudo. */
export function codeMap(index:CodeIndex,top=8):{groups:Group[];biggest:{path:string;lines:number;exports:number}[];total:{files:number;lines:number}}{
  const groups=new Map<string,Group>();const lines=new Map<string,number>();const exports=new Map<string,number>();
  for(const s of index.sources)lines.set(s.path,s.text.split('\n').length);
  for(const d of index.defs)if(d.exported)exports.set(d.path,(exports.get(d.path)??0)+1);
  for(const s of index.sources){
    const key=groupOf(s.path);const g=groups.get(key)??{name:key,files:0,lines:0,exports:0};
    g.files++;g.lines+=lines.get(s.path)!;g.exports+=exports.get(s.path)??0;groups.set(key,g);
  }
  const biggest=[...lines].map(([path,n])=>({path,lines:n,exports:exports.get(path)??0})).sort((a,b)=>b.lines-a.lines).slice(0,top);
  return {groups:[...groups.values()].sort((a,b)=>b.lines-a.lines),biggest,total:{files:index.sources.length,lines:[...lines.values()].reduce((a,b)=>a+b,0)}};
}

const nf=(n:number)=>n.toLocaleString('pt-BR');
const pad=(text:string,width:number)=>text.length>=width?text:text+' '.repeat(width-text.length);
const sign=(d:Def)=>`${d.path}:${d.line}  ${pad(d.kind,9)} ${d.exported?'export ':''}${d.signature}`;

export function formatMap(index:CodeIndex,top=8):string[]{
  const {groups,biggest,total}=codeMap(index,top);
  return [
    `código do motor: ${nf(total.files)} arquivos · ${nf(total.lines)} linhas`,
    ...groups.map(g=>`  ${pad(g.name,22)} ${pad(`${g.files} arq`,10)} ${pad(`${nf(g.lines)} linhas`,14)} ${nf(g.exports)} exports`),
    `maiores (linhas · exports):`,
    ...biggest.map(b=>`  ${pad(nf(b.lines),7)} ${b.path}  (${b.exports} exports)`),
    `consultas: symbol <nome> · refs <nome> · impact <arquivo|símbolo> · data <projeto.json> shape|get|find`,
  ];
}

export type CliResult={exit:number;data:unknown;text:string};
export const USAGE=`contexto inteligente do FreeDOM (só leitura)

  map [--json] [--top N]
  symbol <nome> [--json]
  refs <nome> [--limit N] [--json]
  impact <arquivo|símbolo> [--json]
  data <projeto.json> shape [--at <caminho>] [--depth N] [--limit N] [--json]
  data <projeto.json> get <caminho> [--limit N] [--json]
  data <projeto.json> find <texto> [--limit N] [--json]

caminho de exemplo: project.settings · recipes[2].inputs
sai 0 quando acha, 2 em uso errado, 3 quando arquivo ou caminho não existe.`;

function parse(argv:string[]):{flags:Record<string,string|true>;words:string[]}{
  const flags:Record<string,string|true>={};const words:string[]=[];
  for(let i=0;i<argv.length;i++){
    const a=argv[i];
    if(a.startsWith('--')){const next=argv[i+1];if(next!==undefined&&!next.startsWith('--')){flags[a.slice(2)]=next;i++;}else flags[a.slice(2)]=true;}
    else words.push(a);
  }
  return {flags,words};
}
const count=(value:string|true|undefined,fallback:number)=>{
  const n=Number(typeof value==='string'?value:NaN);
  return Number.isInteger(n)&&n>0?n:fallback;
};

/** Roda um comando de contexto. `root` é a pasta do motor (os testes usam outra). */
export function run(argv:string[],root='.'):CliResult{
  const {flags,words}=parse(argv);
  const json=flags.json===true;
  const done=(data:Record<string,unknown>,lines:string[],exit=0):CliResult=>({exit,data,text:json?JSON.stringify({ok:exit===0,...data}):lines.join('\n')});
  const fail=(exit:number,message:string):CliResult=>({exit,data:{error:message},text:json?JSON.stringify({ok:false,error:message}):message});
  const command=words[0];
  if(!command||flags.help===true)return {exit:0,data:{usage:USAGE},text:USAGE};
  if(command==='map'){
    const index=buildCodeIndex(loadSources(root));
    const top=count(flags.top,8);
    return done({...codeMap(index,top),text:formatMap(index,top)},formatMap(index,top));
  }
  if(command==='symbol'||command==='refs'||command==='impact'){
    const name=words[1];
    if(!name)return fail(2,`falta o nome: context ${command} <nome>`);
    const index=buildCodeIndex(loadSources(root));
    if(command==='symbol'){
      const defs=lookup(index,name);
      if(!defs.length)return fail(3,`nenhuma definição com "${name}"`);
      return done({defs},[`${name} · ${defs.length} definição(ões)`,...defs.map(d=>`  ${sign(d)}`)]);
    }
    if(command==='refs'){
      const limit=count(flags.limit,40);
      const {total,hits}=references(index,name,limit);
      if(!total)return fail(3,`"${name}" não aparece no código`);
      return done({total,hits},[`${name} · ${nf(total)} referência(s)${total>hits.length?` (mostrando ${hits.length})`:''}`,
        ...hits.map(h=>`  ${h.path}:${h.line}  ${h.definition?'DEF':'use'}  ${h.text}`)]);
    }
    const impact=impactOf(index,name);
    if(!impact.files.length)return fail(3,`não achei arquivo ou símbolo "${name}"`);
    return done({...impact},[`${impact.files.join(', ')} · ${impact.direct.length} dependente(s) direto(s) · ${impact.indirect.length} além · ${impact.tests.length} teste(s)`,
      `  diretos: ${impact.direct.join(', ')||'nenhum'}`,
      `  além: ${impact.indirect.join(', ')||'nenhum'}`,
      `  testes: ${impact.tests.join(', ')||'nenhum'}`,
      ...(impact.tests.length?[`  rodar: node --test ${impact.tests.join(' ')}`]:[])]);
  }
  if(command==='data'){
    const file=words[1],sub=words[2];
    if(!file||!sub)return fail(2,'falta arquivo ou consulta: context data <projeto.json> shape|get|find');
    let doc:unknown;
    try{doc=JSON.parse(readFileSync(resolve(root,file),'utf8'));}
    catch(error){return fail(3,`não consegui ler "${file}": ${error instanceof Error?error.message:'erro'}`);}
    const limit=count(flags.limit,20);
    const at=typeof flags.at==='string'?flags.at:'';
    if(sub==='shape'){
      const value=at?getPath(doc,at):doc;
      if(value===undefined)return fail(3,`caminho não existe: ${at}`);
      const lines=shape(value,count(flags.depth,2),Math.min(limit,40));
      return done({at:at||'(raiz)',shape:lines},[`${file}${at?` · ${at}`:''}`,...lines.map(l=>`  ${l}`)]);
    }
    if(sub==='get'){
      const path=words[3];
      if(!path)return fail(2,'falta o caminho: context data <projeto.json> get <caminho>');
      const value=getPath(doc,path);
      if(value===undefined)return fail(3,`caminho não existe: ${path}`);
      const cut=limited(value,limit);
      return done({path,value:cut},[`${path} =`,JSON.stringify(cut,null,1)]);
    }
    if(sub==='find'){
      const needle=words[3];
      if(!needle)return fail(2,'falta o texto: context data <projeto.json> find <texto>');
      const {total,hits}=findText(doc,needle,limit);
      if(!total)return fail(3,`"${needle}" não aparece nos dados`);
      return done({total,hits},[`"${needle}" · ${nf(total)} ocorrência(s)${total>hits.length?` (mostrando ${hits.length})`:''}`,
        ...hits.map(h=>`  ${h.path} = "${h.value}"`)]);
    }
    return fail(2,`consulta desconhecida "${sub}": use shape, get ou find`);
  }
  return fail(2,`comando desconhecido "${command}"\n\n${USAGE}`);
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const result=run(process.argv.slice(2));
  if(result.text)console.log(result.text);
  if(result.exit)process.exitCode=result.exit;
}
