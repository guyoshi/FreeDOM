/** CLI dos personagens (Lote D, item D2): ver os estados de um modelo, ajustar os quadros de cada
 *  estado (parado, andando, trabalhando…) e a regra de entrada — em que quadro o estado começa ao
 *  ser entrado. São as mesmas operações do painel de personagem do Studio, sobre as mesmas funções
 *  puras (`core/character-editor.ts`, `core/animation-state.ts`).
 *
 *  Uso: node tools/characters.ts <projeto.json> show <modelo> [--json]
 *       node tools/characters.ts <projeto.json> clip <modelo> <estado> <direção|todas> <quadros|null> [--fps 8] [--write]
 *       node tools/characters.ts <projeto.json> entry <modelo> <estado> <descanso|primeiro|padrao> [--write]
 *       node tools/characters.ts <projeto.json> <comandos.json> [--write]   (comandos tipados, como antes)
 *  Sai: 0 feito, 2 uso errado, 3 arquivo, projeto ou comando inválido. Alterar é ensaio por padrão:
 *  só `--write` grava, e o projeto passa pelo validador antes. */
import {readFileSync,renameSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {editCharacters} from '../packages/core/character-editor.ts';
import {directionFromLabel,directions,entryMode,motionFromLabel,motionLabels,motions,playOrder,restFrame,startAt} from '../packages/core/characters.ts';
import type {Facing} from '../packages/core/characters.ts';
import {validateProject} from '../packages/core/model.ts';
import type {Project} from '../packages/core/model.ts';

export type Result={exit:number;text:string};
const msg=(e:unknown)=>String(e instanceof Error?e.message:e);
const usage=[
  'Uso:',
  '  node tools/characters.ts <projeto.json> show <modelo> [--json]',
  '  node tools/characters.ts <projeto.json> clip <modelo> <estado> <direção|todas> <quadros|null> [--fps 8] [--write]',
  '  node tools/characters.ts <projeto.json> entry <modelo> <estado> <descanso|primeiro|padrao> [--write]',
  '  node tools/characters.ts <projeto.json> <comandos.json> [--write]',
  'Estados: '+motions.map(m=>`${motionLabels[m]} (${m})`).join(', ')
].join('\n');

type Loaded={ok:true;project:Project}|{ok:false;exit:number;text:string};
function loadProject(path:string|undefined):Loaded{
  if(!path)return {ok:false,exit:2,text:usage};
  let text:string;
  try{text=readFileSync(path,'utf8');}catch(e){return {ok:false,exit:3,text:'Não deu para ler '+path+': '+msg(e)};}
  let raw:unknown;
  try{raw=JSON.parse(text);}catch(e){return {ok:false,exit:3,text:path+' não é JSON válido: '+msg(e)};}
  try{validateProject(raw);}catch(e){return {ok:false,exit:3,text:path+' não fechou como projeto: '+msg(e)};}
  return {ok:true,project:raw as Project};
}
/** Grava (ou ensaia): o projeto inteiro passa pelo validador antes de tocar no arquivo. */
function save(path:string,next:Project,apply:boolean,summary:string,json:boolean):Result{
  try{validateProject(next);}catch(e){return {exit:3,text:'O projeto não fecharia válido: '+msg(e)};}
  if(!apply)return {exit:0,text:json?JSON.stringify({ok:true,dryRun:true,summary},null,2):`ENSAIO (nada gravado) — ${summary}\nUse --write para gravar em ${path}`};
  const tmp=`${path}.tmp-${process.pid}`;
  writeFileSync(tmp,JSON.stringify(next,null,2)+'\n','utf8');
  renameSync(tmp,path);
  return {exit:0,text:json?JSON.stringify({ok:true,written:true,summary},null,2):`gravado: ${summary}`};
}
const modelOf=(project:Project,id:string)=>(project.characters??[]).find(c=>c.id===id);
const missing=(project:Project,id:string)=>`Modelo inexistente: ${id} (tem: ${(project.characters??[]).map(c=>c.id).join(', ')||'nenhum'})`;

/** O que o modelo tem hoje: cada estado com clipe, por onde começa e qual quadro é o de descanso. */
function describe(project:Project,id:string,json:boolean):Result{
  const model=modelOf(project,id);
  if(!model)return {exit:3,text:missing(project,id)};
  const sprite=model.sprite;
  const rows=motions.map(m=>({motion:m,label:motionLabels[m],entry:entryMode(sprite?.entry,m),written:sprite?.entry?.[m],
    clips:directions.flatMap(d=>{const clip=sprite?.animations.find(a=>a.id===m+'-'+d);
      return clip?[{direction:d,frames:clip.frames,fps:clip.fps,rest:restFrame(clip),plays:playOrder(clip.frames,startAt(clip,m,sprite?.entry))}]:[];})}));
  const used=rows.filter(r=>r.clips.length);
  if(json)return {exit:0,text:JSON.stringify({model:model.id,name:model.name,
    sheet:sprite?{width:sprite.width,height:sprite.height,frames:sprite.frames.length}:null,states:used},null,2)};
  if(!sprite)return {exit:0,text:`${model.name} (${model.id}): sem spritesheet — aparece como um círculo.`};
  const lines=[`${model.name} (${model.id}): folha ${sprite.width}×${sprite.height}, ${sprite.frames.length} quadros`];
  for(const r of used){
    lines.push(`${r.label} (${r.motion}) — entrada: ${r.entry==='rest'?'quadro de descanso':'primeiro quadro'}${r.written?'':' (padrão)'}`);
    for(const c of r.clips)lines.push(`  ${c.direction}: ${c.frames.join(', ')} · ${c.fps} q/s · descanso: quadro ${c.rest} · começa em ${c.plays[0]}`);
  }
  const empty=motions.filter(m=>!used.some(r=>r.motion===m));
  if(empty.length)lines.push('Sem clipe próprio (usa a queda ou o espelho): '+empty.map(m=>motionLabels[m]).join(', '));
  return {exit:0,text:lines.join('\n')};
}

/** Quadros por estado: `0,1,2,1` grava o clipe; `null` tira o clipe (a direção volta à queda/espelho). */
function setClip(path:string,project:Project,args:string[],fps:number|undefined,apply:boolean,json:boolean):Result{
  const [id,stateText,dirText,framesText]=args;
  if(!id||!stateText||!dirText||!framesText)
    return {exit:2,text:'Use: characters <projeto.json> clip <modelo> <estado> <direção|todas> <quadros|null> [--fps 8] [--write]'};
  const motion=motionFromLabel(stateText);
  if(!motion)return {exit:2,text:`Estado desconhecido: ${stateText} (${motions.map(m=>motionLabels[m]).join(', ')})`};
  const only=directionFromLabel(dirText);
  const list:Facing[]=/^(todas|todos|all)$/i.test(dirText)?[...directions]:only?[only]:[];
  if(!list.length)return {exit:2,text:`Direção desconhecida: ${dirText} (baixo, esquerda, direita, cima ou todas)`};
  const model=modelOf(project,id);
  if(!model)return {exit:3,text:missing(project,id)};
  const sprite=model.sprite;
  if(!sprite)return {exit:3,text:`${model.name} ainda não tem spritesheet: a folha vem antes das animações.`};
  const removing=/^(null|nenhum|nenhuma|-)$/i.test(framesText);
  const frames=framesText.split(/[,\s]+/).filter(Boolean).map(Number);
  if(!removing&&(!frames.length||frames.some(n=>!Number.isInteger(n)||n<0||n>=sprite.frames.length)))
    return {exit:3,text:`Quadros inválidos: ${framesText} (a folha tem ${sprite.frames.length} quadros, de 0 a ${sprite.frames.length-1})`};
  const commands=list.map(dir=>{
    const clipId=`${motion}-${dir}` as const;
    if(removing)return {type:'character.clip.remove' as const,id,clipId};
    const before=sprite.animations.find(a=>a.id===clipId);
    return {type:'character.clip' as const,id,clip:{id:clipId,frames,fps:fps??before?.fps??8}};
  });
  const next=editCharacters(project,commands);
  const rate=fps??sprite.animations.find(a=>a.id===`${motion}-${list[0]}`)?.fps??8;
  const summary=`${model.name}: ${motionLabels[motion]} (${list.join(', ')}) `+(removing?'sem clipe próprio':'= '+frames.join(', ')+` · ${rate} q/s`);
  return save(path,next,apply,summary,json);
}

/** Regra de entrada do estado: começa no quadro de descanso, no primeiro, ou volta ao padrão. */
function setEntry(path:string,project:Project,args:string[],apply:boolean,json:boolean):Result{
  const [id,stateText,modeText]=args;
  if(!id||!stateText||!modeText)
    return {exit:2,text:'Use: characters <projeto.json> entry <modelo> <estado> <descanso|primeiro|padrao> [--write]'};
  const motion=motionFromLabel(stateText);
  if(!motion)return {exit:2,text:`Estado desconhecido: ${stateText} (${motions.map(m=>motionLabels[m]).join(', ')})`};
  const plain=modeText.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const mode=plain==='rest'||plain==='descanso'?'rest':plain==='first'||plain==='primeiro'?'first':
    plain==='padrao'||plain==='default'||plain==='-'?null:undefined;
  if(mode===undefined)return {exit:2,text:`Entrada desconhecida: ${modeText} (descanso, primeiro ou padrao)`};
  const model=modelOf(project,id);
  if(!model)return {exit:3,text:missing(project,id)};
  const next=editCharacters(project,[{type:'character.entry',id,motion,mode}]);
  const said=mode==='rest'?'começa no quadro de descanso':mode==='first'?'começa no primeiro quadro':'volta à entrada padrão';
  return save(path,next,apply,`${model.name}: ${motionLabels[motion]} ${said}`,json);
}

/** Formato antigo: um arquivo de comandos tipados (o mesmo da IA), com "file" resolvendo um PNG. */
function applyCommands(path:string,project:Project,commandsPath:string,apply:boolean):Result{
  const commands=JSON.parse(readFileSync(commandsPath,'utf8')) as Record<string,unknown>[];
  for(const c of commands)if(typeof c.file==='string'){
    const bytes=readFileSync(resolve(dirname(commandsPath),c.file));
    if(bytes.toString('ascii',1,4)!=='PNG')throw Error('"file" precisa ser um PNG.');
    Object.assign(c,{image:'data:image/png;base64,'+bytes.toString('base64'),width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20)});
    delete c.file;
  }
  const next=editCharacters(project,commands);
  if(apply)writeFileSync(path,JSON.stringify(next,null,2)+'\n');
  return {exit:0,text:JSON.stringify({ok:true,written:apply,characters:(next.characters??[]).map(c=>c.id)})};
}

export function run(argv:string[]):Result{
  const all=[...argv];
  let fps:number|undefined;
  const at=all.indexOf('--fps');
  if(at>=0){
    fps=Number(all[at+1]);all.splice(at,2);
    if(!Number.isInteger(fps)||fps<1||fps>60)return {exit:2,text:'--fps precisa ser um número inteiro de 1 a 60.'};
  }
  const flags=all.filter(a=>a.startsWith('--'));
  const rest=all.filter(a=>!a.startsWith('--'));
  const json=flags.includes('--json'),write=flags.includes('--write');
  const [path,command,...more]=rest;
  const loaded=loadProject(path);
  if(!loaded.ok)return loaded;
  if(!command)return {exit:2,text:usage};
  if(/\.json$/i.test(command)){
    try{return applyCommands(path!,loaded.project,command,write);}catch(e){return {exit:3,text:msg(e)};}
  }
  try{
    if(command==='show')return describe(loaded.project,more[0]??'',json);
    if(command==='clip')return setClip(path!,loaded.project,more,fps,write,json);
    if(command==='entry')return setEntry(path!,loaded.project,more,write,json);
    return {exit:2,text:`Comando desconhecido: ${command}\n${usage}`};
  }catch(e){return {exit:3,text:msg(e)};}
}

const invokedDirectly=process.argv[1]?.replace(/\\/g,'/').endsWith('tools/characters.ts');
if(invokedDirectly){
  const result=run(process.argv.slice(2));
  console.log(result.text);
  process.exit(result.exit);
}
