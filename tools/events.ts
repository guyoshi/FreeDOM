/** CLI dos eventos (Lote D, item D1): as mesmas operações do editor de eventos do Studio, em
 *  comando — listar os comandos do catálogo, ver e conferir eventos, criar, renomear, apagar,
 *  ligar a uma pessoa/objeto/região e mexer nos passos (acrescentar, mover, remover).
 *
 *  Uso: node tools/events.ts <comando> ... [--json] [--apply]
 *  Sai: 0 feito, 1 o `check` achou problema, 2 uso errado, 3 arquivo ou workspace inválido.
 *  Toda alteração é **ensaio por padrão** (nada grava): só `--apply` grava, com validação do
 *  mesmo validador do Studio e da CLI. */
import {readFileSync,renameSync,writeFileSync} from 'node:fs';
import {validateWorkspace} from '../packages/core/authoring.ts';
import type {Workspace} from '../packages/core/authoring.ts';
import {actionCatalogue,validateRecipe} from '../packages/core/events.ts';
import {addStep,moveStep,newRecipe,removeRecipe,removeStep,renameRecipe,usages} from '../packages/core/event-editor.ts';
import type {DraftRecipe} from '../packages/core/event-editor.ts';

type Ws=Omit<Workspace,'recipes'>&{recipes:DraftRecipe[]};
type Loaded={ok:true;ws:Ws}|{ok:false;exit:number;text:string};
const msg=(e:unknown)=>String(e instanceof Error?e.message:e);
/** Sem acento e em minúscula: é assim que o filtro de comandos compara. */
const norm=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const usage='Use: events actions [filtro] | action <id> | list <ws> | show <ws> <id> | check <ws> | '
  +'add <ws> <id> | rename <ws> <de> <para> | remove <ws> <id> | link <ws> <alvo> <id> | '
  +'step add|move|remove <ws> <id> ... [--apply] [--json]';

const load=(path:string|undefined):Loaded=>{
  if(!path)return {ok:false,exit:2,text:usage};
  let text:string;
  try{text=readFileSync(path,'utf8');}catch(e){return {ok:false,exit:3,text:'Não deu para ler '+path+': '+msg(e)};}
  let raw:unknown;
  try{raw=JSON.parse(text);}catch(e){return {ok:false,exit:3,text:path+' não é JSON válido: '+msg(e)};}
  /* A leitura não valida o workspace inteiro de propósito: `list`, `show` e `check` precisam
     mostrar o que está lá, mesmo torto; quem `--apply` passa pelo validador antes de gravar. */
  const ws=raw as Partial<Ws>|null;
  if(!ws||typeof ws!=='object'||!ws.project)
    return {ok:false,exit:3,text:path+' não parece um workspace do motor (sem `project`).'};
  if(!Array.isArray(ws.recipes))ws.recipes=[];
  return {ok:true,ws:ws as Ws};
};
const scenesOf=(ws:Ws)=>[ws.project.scene,...(ws.project.maps??[])] as unknown as {id:string;entities:{id:string;eventId?:string}[];objects?:{id:string;eventId?:string}[];regions?:{id:string;eventId?:string}[];startEffectsId?:string}[];
const entityIdsOf=(ws:Ws)=>scenesOf(ws).flatMap(s=>s.entities.map(e=>e.id));
/** Quem aponta para o evento: pessoa, objeto, região, efeito inicial do mapa e outro evento. */
function linksOf(ws:Ws,id:string){
  const out:string[]=[];
  for(const sc of scenesOf(ws)){
    for(const e of sc.entities)if(e.eventId===id)out.push('pessoa '+e.id);
    for(const o of sc.objects??[])if(o.eventId===id)out.push('objeto '+o.id);
    for(const r of sc.regions??[])if(r.eventId===id)out.push('região '+r.id);
    if(sc.startEffectsId===id)out.push('efeito inicial do mapa '+sc.id);
  }
  return out;
}
/** Grava (ou ensaia) a biblioteca nova: valida com o validador do workspace antes de tocar no arquivo. */
function commit(path:string,ws:Ws,recipes:DraftRecipe[],apply:boolean,summary:string[],json:boolean){
  const next={...ws,recipes};
  try{validateWorkspace(JSON.parse(JSON.stringify(next)));}
  catch(e){return {exit:3,text:'O workspace não fecharia válido: '+msg(e)};}
  if(!apply)return {exit:0,text:json?JSON.stringify({ok:true,dryRun:true,summary},null,2):`ENSAIO (nada gravado) — ${summary.join('; ')}\nUse --apply para gravar em ${path}`};
  const tmp=`${path}.tmp-${process.pid}`;
  writeFileSync(tmp,JSON.stringify(next,null,2)+'\n','utf8');
  renameSync(tmp,path);
  return {exit:0,text:json?JSON.stringify({ok:true,dryRun:false,written:path,summary},null,2):`Gravado em ${path} — ${summary.join('; ')}`};
}
const brief=(r:DraftRecipe)=>`${r.id}: ${r.steps.length} passo(s)${r.steps.length?' ['+r.steps.map(s=>s.action).join(', ')+']':''}`;

/** O mesmo que renomear a receita, mas nas ligações do projeto (pessoa, objeto, região, mapa). */
function renameLinks(ws:Ws,from:string,to:string){
  let n=0;
  for(const sc of scenesOf(ws)){
    for(const e of sc.entities)if(e.eventId===from){e.eventId=to;n++;}
    for(const o of sc.objects??[])if(o.eventId===from){o.eventId=to;n++;}
    for(const r of sc.regions??[])if(r.eventId===from){r.eventId=to;n++;}
    if(sc.startEffectsId===from){sc.startEffectsId=to;n++;}
  }
  return n;
}
/** Desfaz as ligações do projeto com um evento apagado (senão o mapa apontaria para o nada). */
function unlink(ws:Ws,id:string){
  let n=0;
  for(const sc of scenesOf(ws)){
    for(const e of sc.entities)if(e.eventId===id){delete e.eventId;n++;}
    for(const o of sc.objects??[])if(o.eventId===id){delete o.eventId;n++;}
    for(const r of sc.regions??[])if(r.eventId===id){delete r.eventId;n++;}
    if(sc.startEffectsId===id){delete sc.startEffectsId;n++;}
  }
  return n;
}

export function run(args:string[]){
  const json=args.includes('--json'),apply=args.includes('--apply');
  const rest=args.filter(a=>a!=='--json'&&a!=='--apply');
  const [command,...w]=rest;

  if(command==='actions'){
    const filter=norm(w.join(' '));
    const list=actionCatalogue().filter(a=>!filter||norm(a.id).includes(filter)||norm(a.category).includes(filter)||norm(a.description).includes(filter));
    if(json)return {exit:0,text:JSON.stringify(list.map(a=>({id:a.id,category:a.category,description:a.description})),null,2)};
    return {exit:0,text:list.map(a=>`${a.id.padEnd(20)} ${a.category.padEnd(18)} ${a.description}`).join('\n')||'Nenhum comando com "'+filter+'"'};
  }
  if(command==='action'){
    const a=actionCatalogue().find(x=>x.id===w[0]);
    if(!a)return {exit:3,text:'Comando de evento desconhecido: '+String(w[0]??'(vazio)')};
    if(json)return {exit:0,text:JSON.stringify(a,null,2)};
    const schema=a.schema as {required?:string[];properties?:Record<string,unknown>};
    const fields=Object.keys(schema.properties??{}).filter(k=>k!=='action');
    return {exit:0,text:[`${a.id} (${a.category})`,a.description,'',
      'Campos: '+fields.map(k=>k+(schema.required?.includes(k)?'*':'')).join(', ')+'  (* = obrigatório)'].join('\n')};
  }

  /* step <ação> <ws> <evento> ...: o workspace vem depois da ação do passo. */
  const stepMode=command==='step';
  const loaded=load(w[stepMode?1:0]);
  if(!loaded.ok)return {exit:loaded.exit,text:loaded.text};
  const ws=loaded.ws,path=w[stepMode?1:0]!;
  const clone=()=>JSON.parse(JSON.stringify(ws.recipes)) as DraftRecipe[];
  if(stepMode)return stepCommand(path,ws,[w[0],...w.slice(2)],apply,json);

  if(command==='list'){
    if(json)return {exit:0,text:JSON.stringify(ws.recipes.map(r=>({id:r.id,steps:r.steps.length,links:linksOf(ws,r.id),calls:usages(ws.recipes,r.id).filter(x=>x!==r.id)})),null,2)};
    if(!ws.recipes.length)return {exit:0,text:'Nenhum evento no workspace.'};
    return {exit:0,text:ws.recipes.map(r=>{
      const l=linksOf(ws,r.id),c=usages(ws.recipes,r.id).filter(x=>x!==r.id);
      return `${brief(r)} · ${l.length?'ligado a '+l.join(', '):'sem ligação'}${c.length?' · chamado por '+c.join(', '):''}`;
    }).join('\n')};
  }
  if(command==='show'){
    const r=ws.recipes.find(x=>x.id===w[1]);
    if(!r)return {exit:3,text:'Evento não encontrado: '+String(w[1]??'(vazio)')};
    if(json)return {exit:0,text:JSON.stringify({...r,links:linksOf(ws,r.id),calls:usages(ws.recipes,r.id).filter(x=>x!==r.id)},null,2)};
    return {exit:0,text:[brief(r),'ligado a: '+(linksOf(ws,r.id).join(', ')||'—'),'chamado por: '+(usages(ws.recipes,r.id).filter(x=>x!==r.id).join(', ')||'—'),'',
      ...r.steps.map((s,i)=>`${String(i).padStart(2)}. ${JSON.stringify(s)}`)].join('\n')};
  }
  if(command==='check'){
    const ids=entityIdsOf(ws),problems:string[]=[];
    for(const r of ws.recipes){
      try{validateRecipe(r,ids,ws.recipes.filter(x=>x!==r));}
      catch(e){problems.push(`${r.id}: ${msg(e)}`);}
    }
    if(json)return {exit:problems.length?1:0,text:JSON.stringify({ok:problems.length===0,recipes:ws.recipes.length,problems},null,2)};
    return {exit:problems.length?1:0,text:problems.length?`${problems.length} evento(s) com problema:\n`+problems.map(p=>'  - '+p).join('\n'):`${ws.recipes.length} evento(s) conferido(s): todos válidos`};
  }
  if(command==='add'){
    const id=w[1];
    if(!id)return {exit:2,text:'Use: events add <ws> <id> [--apply]'};
    if(ws.recipes.some(r=>r.id===id))return {exit:3,text:'Já existe um evento com esse id: '+id};
    try{const rec=newRecipe(id);return commit(path,ws,[...clone(),rec],apply,[`evento ${id} criado (vazio)`],json);}
    catch(e){return {exit:3,text:msg(e)};}
  }
  if(command==='rename'){
    const [from,to]=[w[1],w[2]];
    if(!from||!to)return {exit:2,text:'Use: events rename <ws> <de> <para> [--apply]'};
    const next=clone();
    try{renameRecipe(next,from,to);}catch(e){return {exit:3,text:msg(e)};}
    const n=renameLinks(ws,from,to);
    return commit(path,ws,next,apply,[`evento ${from} → ${to}${n?' ('+n+' ligação(ões) do projeto também)':''}`],json);
  }
  if(command==='remove'){
    const id=w[1];
    if(!id)return {exit:2,text:'Use: events remove <ws> <id> [--apply]'};
    try{
      const next=removeRecipe(clone(),id);
      const n=unlink(ws,id);
      return commit(path,ws,next,apply,[`evento ${id} apagado${n?' ('+n+' ligação(ões) desfeita(s))':''}`],json);
    }catch(e){return {exit:3,text:msg(e)};}
  }
  if(command==='link'){
    const [target,id]=[w[1],w[2]];
    if(!target||!id)return {exit:2,text:'Use: events link <ws> <alvo: pessoa, objeto, região ou "mapa:<id>"> <evento> [--apply]'};
    if(!ws.recipes.some(r=>r.id===id))return {exit:3,text:'Evento não encontrado: '+id};
    let done='';
    for(const sc of scenesOf(ws)){
      const e=sc.entities.find(x=>x.id===target);if(e){e.eventId=id;done='pessoa '+target;break;}
      const o=(sc.objects??[]).find(x=>x.id===target);if(o){o.eventId=id;done='objeto '+target;break;}
      const r=(sc.regions??[]).find(x=>x.id===target);if(r){r.eventId=id;done='região '+target;break;}
      if(target==='mapa:'+sc.id){sc.startEffectsId=id;done='efeito inicial do mapa '+sc.id;break;}
    }
    if(!done)return {exit:3,text:'Alvo não encontrado (pessoa, objeto ou região): '+target};
    return commit(path,ws,ws.recipes,apply,[`${done} → evento ${id}`],json);
  }
  return {exit:2,text:usage};
}

/** step add|move|remove <ws> <evento> ... (o workspace já foi lido). */
function stepCommand(path:string,ws:Ws,w:string[],apply:boolean,json:boolean){
  const [action,id]=w;
  if(!action||!id)return {exit:2,text:'Use: events step add <ws> <evento> <comando> | step move <ws> <evento> <de> <para> | step remove <ws> <evento> <posição>'};
  const next=JSON.parse(JSON.stringify(ws.recipes)) as DraftRecipe[];
  const rec=next.find(r=>r.id===id);
  if(!rec)return {exit:3,text:'Evento não encontrado: '+id};
  const scenes=[ws.project.scene,...(ws.project.maps??[])] as unknown as {id:string;entities:{id:string}[]}[];
  const context={entityIds:scenes.flatMap(s=>s.entities.map(e=>e.id)),sceneIds:scenes.map(s=>s.id),attributes:ws.rules.attributes.map(a=>a.id)};
  try{
    if(action==='add'){
      const actionId=w[2];if(!actionId)return {exit:2,text:'Use: events step add <ws> <evento> <comando do catálogo>'};
      const before=rec.steps.length;addStep(next,id,actionId,context);
      return commit(path,ws,next,apply,[`${id}: ${before} → ${rec.steps.length} passo(s), entrou ${actionId}`],json);
    }
    if(action==='move'){
      const [from,to]=[Number(w[2]),Number(w[3])];
      if(!Number.isInteger(from)||!Number.isInteger(to))return {exit:2,text:'Use: events step move <ws> <evento> <de> <para> (posições inteiras)'};
      moveStep(rec,from,to);
      return commit(path,ws,next,apply,[`${id}: passo ${from} → ${to}`],json);
    }
    if(action==='remove'){
      const index=Number(w[2]);
      if(!Number.isInteger(index))return {exit:2,text:'Use: events step remove <ws> <evento> <posição>'};
      const gone=removeStep(rec,index);
      return commit(path,ws,next,apply,[`${id}: saiu o passo ${index} (${gone.action})`],json);
    }
    return {exit:2,text:'Use: events step add|move|remove <ws> <evento> ...'};
  }catch(e){return {exit:3,text:msg(e)};}
}

const invokedDirectly=process.argv[1]?.replace(/\\/g,'/').endsWith('tools/events.ts');
if(invokedDirectly){
  const result=run(process.argv.slice(2));
  console.log(result.text);
  process.exit(result.exit);
}
