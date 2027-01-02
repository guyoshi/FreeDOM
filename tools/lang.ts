/** CLI da localização (Lote D, item D7): os textos do projeto fora do código, numa tabela por idioma
 *  com queda para pt-BR — as mesmas funções puras do painel do Studio (`core/localization-screen.ts`)
 *  e o mesmo validador (`validateWorkspace` → `validateProject`).
 *
 *  Uso: node tools/lang.ts keys <ws> [--lang en-GB] [--json]
 *       node tools/lang.ts missing <ws> [--lang en-GB] [--json]
 *       node tools/lang.ts check <ws> [--lang en-GB] [--json]
 *       node tools/lang.ts set <ws> <chave> <texto...> [--lang en-GB]
 *       node tools/lang.ts remove <ws> <chave> [--lang en-GB]
 *  Sai: 0 feito, 1 o `check` achou problema, 2 uso errado, 3 arquivo/chave inválido.
 *  Toda alteração é **ensaio por padrão**: só `--apply` grava, com o validador antes. */
import {readFileSync,renameSync,writeFileSync} from 'node:fs';
import {validateWorkspace} from '../packages/core/authoring.ts';
import {activeLanguage,editLocalization,localizationScreen} from '../packages/core/localization-screen.ts';
import {languages} from '../packages/core/localization.ts';
import type {LocalizationCommand} from '../packages/core/localization-screen.ts';
import type {Project} from '../packages/core/model.ts';

export type Result={exit:number;text:string};
const msg=(e:unknown)=>String(e instanceof Error?e.message:e);
const usage='Use: lang keys|missing|check <ws> [--lang en-GB] [--json] | set <ws> <chave> <texto> [--lang xx] | remove <ws> <chave> [--lang xx] [--apply]';
class Usage extends Error{}
type Ws=Record<string,unknown>&{project:Project};
const load=(path:string|undefined):{ok:true;ws:Ws}|{ok:false;exit:number;text:string}=>{
  if(!path)return {ok:false,exit:2,text:usage};
  let text:string;
  try{text=readFileSync(path,'utf8');}catch(e){return {ok:false,exit:3,text:'Não deu para ler '+path+': '+msg(e)};}
  let raw:unknown;
  try{raw=JSON.parse(text);}catch(e){return {ok:false,exit:3,text:path+' não é JSON válido: '+msg(e)};}
  const ws=raw as {project?:unknown};
  if(!ws||typeof ws!=='object'||!ws.project)return {ok:false,exit:3,text:path+' não parece um workspace do motor (sem `project`).'};
  return {ok:true,ws:ws as Ws};
};
function commit(path:string,ws:Ws,project:Project,apply:boolean,summary:string,json:boolean):Result{
  const next={...ws,project};
  try{validateWorkspace(JSON.parse(JSON.stringify(next)));}
  catch(e){return {exit:3,text:'O workspace não fecharia válido: '+msg(e)};}
  if(!apply)return {exit:0,text:json?JSON.stringify({ok:true,dryRun:true,summary},null,2):`ENSAIO (nada gravado) — ${summary}\nUse --apply para gravar em ${path}`};
  const tmp=`${path}.tmp-${process.pid}`;
  writeFileSync(tmp,JSON.stringify(next,null,2)+'\n','utf8');
  renameSync(tmp,path);
  return {exit:0,text:json?JSON.stringify({ok:true,written:true,summary},null,2):`gravado: ${summary}`};
}
const known=(lang:string)=>languages.some(l=>l[0]===lang);

export function run(argv:string[]):Result{
  let args=[...argv];
  const i=args.indexOf('--lang');
  let lang:string|undefined;
  if(i>=0){lang=args[i+1];args=[...args.slice(0,i),...args.slice(i+2)];}
  const apply=args.includes('--apply'),json=args.includes('--json');
  const [command,path,...more]=args.filter(a=>!a.startsWith('--'));
  const loaded=load(path);
  if(!loaded.ok)return loaded;
  const {ws}=loaded;
  if(!command)return {exit:2,text:usage};
  const language=lang??activeLanguage(ws.project);
  if(lang&&!known(lang))return {exit:2,text:`Idioma desconhecido: ${lang} (o Studio oferece ${languages.map(l=>l[0]).join(', ')})`};
  const recipes=(ws.recipes as {id:string;steps:{action?:string;text?:string}[]}[]|undefined)??[];
  const screen=()=>localizationScreen(ws.project,language,recipes);
  const edit=(...commands:LocalizationCommand[])=>editLocalization(ws.project,commands);
  try{
    if(command==='keys'){
      const s=screen();
      if(json)return {exit:0,text:JSON.stringify({language:s.language,fallback:s.fallback,keys:s.keys},null,2)};
      if(!s.keys.length)return {exit:0,text:'Nenhum texto para traduzir neste projeto ainda.'};
      return {exit:0,text:s.keys.map(k=>`${k.done?'✓':'·'} ${k.key} — ${k.text}${k.translation!==undefined&&k.translation!==k.text?`  →  ${k.translation}`:''}`).join('\n')
        +`\n(${s.keys.length} texto(s) · idioma ${s.language} · queda ${s.fallback})`};
    }
    if(command==='missing'){
      const s=screen(),missing=s.keys.filter(k=>!k.done);
      if(json)return {exit:0,text:JSON.stringify({language:s.language,missing:missing.map(k=>k.key)},null,2)};
      if(!missing.length)return {exit:0,text:`Nada falta em ${s.language}: ${s.keys.length} texto(s) com tradução (ou o próprio original).`};
      return {exit:0,text:`Faltam ${missing.length} de ${s.keys.length} em ${s.language}:\n- `+missing.map(k=>`${k.key} — ${k.text}`).join('\n- ')};
    }
    if(command==='check'){
      const s=screen(),problems=[...s.problems];
      try{validateWorkspace(JSON.parse(JSON.stringify(ws)));}
      catch(e){problems.unshift('workspace inválido: '+msg(e));}
      if(json)return {exit:problems.length?1:0,text:JSON.stringify({ok:!problems.length,language:s.language,keys:s.keys.length,done:s.keys.filter(k=>k.done).length,problems},null,2)};
      if(problems.length)return {exit:1,text:'Localização com problema:\n- '+problems.join('\n- ')};
      return {exit:0,text:`${s.keys.length} texto(s) conferido(s) em ${s.language}: tudo fecha.`};
    }
    if(command==='set'){
      const [key,...words]=more,text=words.join(' ').trim();
      if(!key||!text)throw new Usage('Use: lang set <ws> <chave> <texto> [--lang en-GB]');
      if(!screen().keys.some(k=>k.key===key))return {exit:3,text:`Chave que não existe no projeto: ${key} (veja com: lang keys <ws>)`};
      return commit(path!,ws,edit({type:'text.set',language,key,text}),apply,`${key} em ${language}: ${text}`,json);
    }
    if(command==='remove'){
      const [key]=more;
      if(!key)throw new Usage('Use: lang remove <ws> <chave> [--lang en-GB]');
      if(!screen().keys.some(k=>k.key===key))return {exit:3,text:`Chave que não existe no projeto: ${key}`};
      return commit(path!,ws,edit({type:'text.remove',language,key}),apply,`${key}: tradução de ${language} saiu (volta a mostrar o português)`,json);
    }
    return {exit:2,text:`Comando desconhecido: ${command}\n${usage}`};
  }catch(e){return {exit:e instanceof Usage?2:3,text:msg(e)};}
}

const invokedDirectly=process.argv[1]?.replace(/\\/g,'/').endsWith('tools/lang.ts');
if(invokedDirectly){
  const result=run(process.argv.slice(2));
  console.log(result.text);
  process.exit(result.exit);
}
