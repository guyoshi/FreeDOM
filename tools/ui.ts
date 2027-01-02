/** CLI das telas: monta a interface em comando, com as mesmas funções puras do editor do
 *  Studio (`core/ui.ts` → `editUi`) e o mesmo validador (`validateProject`).
 *
 *  Uso: node tools/ui.ts <arquivo> show [--json]
 *       node tools/ui.ts <arquivo> check [--json]
 *       node tools/ui.ts <arquivo> <comandos.json> [--apply] [--json]
 *       node tools/ui.ts <arquivo> --restore <backup.json>
 *  <arquivo> pode ser um workspace (`{project:…}`) ou um projeto solto.
 *  Sai: 0 feito, 1 o `check`/validador achou problema, 2 uso errado, 3 arquivo inválido.
 *  Toda alteração é **ensaio por padrão**: só `--apply` grava, depois de validar, e guarda a
 *  tela anterior em `backups/` para `--restore` desfazer. `--json` devolve o diff compacto. */
import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs';
import {basename,dirname,join} from 'node:path';
import {editUi,uiOf} from '../packages/core/ui.ts';
import type {Screen,Ui} from '../packages/core/ui.ts';
import {validateProject} from '../packages/core/model.ts';
import {validateWorkspace} from '../packages/core/authoring.ts';

export type Result={exit:number;text:string};
const msg=(e:unknown)=>String(e instanceof Error?e.message:e);
const usage='Use: ui <arquivo> show|check [--json] | ui <arquivo> <comandos.json> [--apply] [--json] | ui <arquivo> --restore <backup.json>';
class Usage extends Error{}

/** O que mudou, tela por tela: é o diff que a IA lê antes de gravar. */
export type UiDiff={added:string[];removed:string[];changed:{id:string;before:string;after:string}[];theme:boolean;messages:boolean};
const shape=(s:Screen)=>`${s.groups.length} grupo(s), ${s.groups.reduce((n,g)=>n+g.widgets.length,0)} componente(s)`;
export function uiDiff(before:Ui,after:Ui):UiDiff{
  const was=new Map(before.screens.map(s=>[s.id,s])),now=new Map(after.screens.map(s=>[s.id,s]));
  const changed:UiDiff['changed']=[];
  for(const [screenId,s] of now){
    const old=was.get(screenId);if(!old)continue;
    if(JSON.stringify(old)!==JSON.stringify(s))changed.push({id:screenId,before:shape(old),after:shape(s)});
  }
  return {added:[...now.keys()].filter(k=>!was.has(k)),removed:[...was.keys()].filter(k=>!now.has(k)),changed,
    theme:JSON.stringify(before.theme)!==JSON.stringify(after.theme),messages:JSON.stringify(before.messages)!==JSON.stringify(after.messages)};
}
const diffText=(d:UiDiff)=>{const parts:string[]=[];
  if(d.added.length)parts.push('telas novas: '+d.added.join(', '));
  if(d.removed.length)parts.push('telas removidas: '+d.removed.join(', '));
  for(const c of d.changed)parts.push(`tela ${c.id}: ${c.before} → ${c.after}`);
  if(d.theme)parts.push('tema mudou');
  if(d.messages)parts.push('diálogos/alertas mudaram');
  return parts.length?parts.join(' | '):'nada muda';};
type Loaded={path:string;workspace:boolean;raw:Record<string,unknown>;project:Record<string,unknown>&{ui?:Ui}};
function load(path:string|undefined):Loaded{
  if(!path)throw new Usage(usage);
  let text:string;
  try{text=readFileSync(path,'utf8');}catch(e){throw new Usage('Não deu para ler '+path+': '+msg(e));}
  let raw:unknown;
  try{raw=JSON.parse(text);}catch(e){throw new Usage(path+' não é JSON válido: '+msg(e));}
  const box=raw as {project?:unknown};
  if(box&&typeof box==='object'&&box.project&&typeof box.project==='object'){
    return {path,workspace:true,raw:raw as Record<string,unknown>,project:box.project as Record<string,unknown>&{ui?:Ui}};
  }
  return {path,workspace:false,raw:raw as Record<string,unknown>,project:raw as Record<string,unknown>&{ui?:Ui}};
}
/** O arquivo do jeito que ele deve ficar: só a tela do projeto muda, o resto fica intacto. */
const withUi=(loaded:Loaded,ui:Ui)=>loaded.workspace?{...loaded.raw,project:{...loaded.project,ui}}:{...loaded.project,ui};
function check(loaded:Loaded,next:Record<string,unknown>){
  try{
    if(loaded.workspace)validateWorkspace(JSON.parse(JSON.stringify(next)));
    else validateProject(next);
  }catch(e){return msg(e);}
  return undefined;
}
/** A tela anterior vai para `backups/` ao lado do arquivo, como manda a regra do criador.
 *  Projeto que não tinha `ui` nenhuma é guardado como `{ui:null}`: desfazer volta ao estado exato
 *  (sem bloco de telas), não a um tema padrão escrito por cima. */
function saveBackup(path:string,ui:Ui|undefined):string{
  const folder=join(dirname(path),'backups');
  if(!existsSync(folder))mkdirSync(folder,{recursive:true});
  const stamp=new Date().toISOString().replace(/[:.]/g,'-').slice(0,19);
  const file=join(folder,`ui-${basename(path).replace(/\.json$/,'')}-${stamp}.json`);
  writeFileSync(file,JSON.stringify({ui:ui??null},null,2)+'\n','utf8');
  return file;
}
/** O arquivo sem bloco de telas: o jeito que ele era antes de a primeira tela ser escrita. */
const withoutUi=(loaded:Loaded)=>{const project={...loaded.project};delete project.ui;return loaded.workspace?{...loaded.raw,project}:project;};
function writeAtomic(path:string,data:unknown){
  const tmp=`${path}.tmp-${process.pid}`;
  writeFileSync(tmp,JSON.stringify(data,null,2)+'\n','utf8');
  renameSync(tmp,path);
}

export function run(argv:string[]):Result{
  const apply=argv.includes('--apply')||argv.includes('--write'),json=argv.includes('--json');
  const words=argv.filter(a=>!a.startsWith('--'));
  try{
    const restoreAt=argv.indexOf('--restore');
    if(restoreAt>=0){
      const path=words[0],backup=argv[restoreAt+1];
      if(!path||!backup)throw new Usage('Use: ui <arquivo> --restore <backup.json>');
      if(!existsSync(backup))throw new Usage('Backup não encontrado: '+backup);
      const loaded=load(path),box=JSON.parse(readFileSync(backup,'utf8')) as {ui?:Ui|null};
      if(!box||typeof box!=='object'||!('ui' in box))throw new Usage('Isto não é um backup de telas: '+backup);
      const saved=box.ui??null,next=saved?withUi(loaded,saved):withoutUi(loaded),bad=check(loaded,next);
      if(bad)return {exit:1,text:'O backup não fecha válido: '+bad};
      writeAtomic(path,next);
      const screens=saved?saved.screens.map(s=>s.id):[];
      return {exit:0,text:json?JSON.stringify({ok:true,restored:backup,screens},null,2):`telas restauradas de ${backup}`};
    }
    const [path,action]=words;
    const loaded=load(path);
    if(!action)throw new Usage(usage);
    const before=uiOf(loaded.project);
    if(action==='show'){
      const rows=before.screens.map(s=>({id:s.id,name:s.name,kind:s.kind,openWith:s.openWith??null,
        groups:s.groups.map(g=>({id:g.id,anchor:g.anchor,direction:g.direction,widgets:g.widgets.map(w=>w.id+':'+w.type)}))}));
      return {exit:0,text:json?JSON.stringify({ok:true,screens:rows},null,2)
        :rows.map(s=>`${s.id} (${s.kind}): ${s.groups.map(g=>g.id+'='+g.widgets.join('+')).join(' | ')}`).join('\n')};
    }
    if(action==='check'){
      const bad=check(loaded,loaded.workspace?loaded.raw:loaded.project);
      return {exit:bad?1:0,text:json?JSON.stringify(bad?{ok:false,error:bad}:{ok:true,screens:before.screens.map(s=>s.id)},null,2):bad??`ok — ${before.screens.length} tela(s)`};
    }
    if(!existsSync(action))throw new Usage('Arquivo de comandos não encontrado: '+action+'\n'+usage);
    let commands:unknown;
    try{commands=JSON.parse(readFileSync(action,'utf8'));}catch(e){throw new Usage(action+' não é JSON válido: '+msg(e));}
    // Tudo ou nada: um comando ruim no meio do lote não muda nada, nem no ensaio.
    const after=editUi(before,commands as unknown[]);
    const next=withUi(loaded,after),bad=check(loaded,next);
    if(bad)return {exit:1,text:json?JSON.stringify({ok:false,error:bad},null,2):'O projeto não fecharia válido: '+bad};
    const diff=uiDiff(before,after);
    if(!apply)return {exit:0,text:json?JSON.stringify({ok:true,dryRun:true,diff,screens:after.screens.map(s=>s.id)},null,2)
      :`ENSAIO (nada gravado) — ${diffText(diff)}\nUse --apply para gravar em ${path}`};
    const backup=saveBackup(loaded.path,loaded.project.ui);
    writeAtomic(loaded.path,next);
    return {exit:0,text:json?JSON.stringify({ok:true,dryRun:false,diff,backup,screens:after.screens.map(s=>s.id)},null,2)
      :`gravado — ${diffText(diff)}\npara desfazer: node tools/ui.ts ${loaded.path} --restore ${backup}`};
  }catch(e){return {exit:e instanceof Usage?2:3,text:msg(e)};}
}

const invokedDirectly=process.argv[1]?.replace(/\\/g,'/').endsWith('tools/ui.ts');
if(invokedDirectly){
  const result=run(process.argv.slice(2));
  console.log(result.text);
  process.exit(result.exit);
}

