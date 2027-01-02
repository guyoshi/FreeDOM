/** Linha do tempo de cutscene (Lote D, item D3): cada marca — fala, câmera, espera, efeito — vira um
 *  passo de evento de apresentação que o motor já sabe tocar, então a cutscene roda no jogo com o
 *  mesmo executor (e é pulável pela marca `skippable` da receita). Dado puro, sem renderizador: o
 *  Studio, a linha de comando e o jogo usam as mesmas funções. */
import * as z from 'zod';
import type {DraftRecipe,DraftStep} from './event-editor.ts';

export const cueKinds=['fala','camara','espera','efeito'] as const;
export type CueKind=typeof cueKinds[number];
/** O nome de cada marca como o criador lê (o mesmo no Studio e na CLI). */
export const cueLabels:Record<CueKind,string>={fala:'Fala',camara:'Câmera',espera:'Espera',efeito:'Efeito'};
export const effectCues=['shake','flash','fade-out','fade-in'] as const;
export type EffectCue=typeof effectCues[number];
export const effectLabels:Record<EffectCue,string>={shake:'tremor',flash:'clarão','fade-out':'escurecer','fade-in':'clarear'};

const words=z.string().min(1).max(600);
const name=z.string().regex(/^[a-z][a-z0-9_-]*$/).max(100);
const ms=z.number().int().min(0).max(600_000);
const hex=z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const cueSchema=z.discriminatedUnion('kind',[
  z.strictObject({kind:z.literal('fala'),speaker:words,text:words,/** Fala presa a um personagem do mapa. */entityId:name.optional()}),
  z.strictObject({kind:z.literal('camara'),entityId:name,zoom:z.number().min(1).max(3),durationMs:ms}),
  z.strictObject({kind:z.literal('espera'),durationMs:ms}),
  z.strictObject({kind:z.literal('efeito'),effect:z.enum(effectCues),durationMs:ms,intensity:z.number().min(0).max(.08).optional(),color:hex.optional()})
]);
export type Cue=z.infer<typeof cueSchema>;
/** Marca por marca, é isso que a CLI aceita como tipo. */
export function cueKindOf(text:string):CueKind|undefined{
  const want=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  return cueKinds.find(k=>k===want||cueLabels[k].normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()===want);
}

/** A marca vira o passo de evento que o motor já toca (o mesmo em qualquer executor). */
export function cueStep(cue:Cue):DraftStep{
  const c=cueSchema.parse(cue);
  if(c.kind==='fala')return {action:'dialogue.show',speaker:c.speaker,text:c.text,...(c.entityId?{entityId:c.entityId}:{})};
  if(c.kind==='camara')return {action:'camera.focus',entityId:c.entityId,zoom:c.zoom,durationMs:c.durationMs};
  if(c.kind==='espera')return {action:'wait',durationMs:c.durationMs};
  if(c.effect==='shake')return {action:'camera.shake',durationMs:c.durationMs,intensity:c.intensity??.01};
  if(c.effect==='flash')return {action:'camera.flash',durationMs:c.durationMs,color:c.color??'#ffffff'};
  return {action:'transition.fade',direction:c.effect==='fade-in'?'in':'out',durationMs:c.durationMs,color:c.color??'#000000'};
}
/** O caminho de volta: o passo de evento lido como marca (undefined quando o passo não é uma marca). */
export function stepCue(step:DraftStep):Cue|undefined{
  const s=step as Record<string,unknown>;
  let made:unknown;
  if(s.action==='dialogue.show')made={kind:'fala',speaker:s.speaker,text:s.text,...(s.entityId?{entityId:s.entityId}:{})};
  else if(s.action==='camera.focus')made={kind:'camara',entityId:s.entityId,zoom:s.zoom,durationMs:s.durationMs};
  else if(s.action==='wait')made={kind:'espera',durationMs:s.durationMs};
  else if(s.action==='camera.shake')made={kind:'efeito',effect:'shake',durationMs:s.durationMs,...(typeof s.intensity==='number'?{intensity:s.intensity}:{})};
  else if(s.action==='camera.flash')made={kind:'efeito',effect:'flash',durationMs:s.durationMs,...(s.color?{color:s.color}:{})};
  else if(s.action==='transition.fade')made={kind:'efeito',effect:s.direction==='in'?'fade-in':'fade-out',durationMs:s.durationMs,...(s.color?{color:s.color}:{})};
  else return undefined;
  const parsed=cueSchema.safeParse(made);
  return parsed.success?parsed.data:undefined;
}

/** Número curto em português: 1,5 · 0,8 · 2. */
const dec=(n:number,d=2)=>n.toFixed(d).replace(/\.?0+$/,'').replace('.',',');
const secs=(durationMs:number)=>`${dec(durationMs/1000)} s`;
/** O que a marca faz, numa linha, como o criador lê. */
export function describeCue(cue:Cue):string{
  if(cue.kind==='fala')return `Fala de ${cue.speaker}: “${cue.text.length>70?cue.text.slice(0,70)+'…':cue.text}”`;
  if(cue.kind==='camara')return `Câmera em ${cue.entityId}, zoom ${dec(cue.zoom)}×, ${secs(cue.durationMs)}`;
  if(cue.kind==='espera')return `Espera de ${secs(cue.durationMs)}`;
  const extra=cue.effect==='shake'&&cue.intensity!==undefined?`, força ${dec(cue.intensity,3)}`:'';
  return `Efeito: ${effectLabels[cue.effect]} ${secs(cue.durationMs)}${extra}`;
}
/** Quanto tempo a marca ocupa; a fala espera o jogador, então não conta. */
export function cueSeconds(cue:Cue):number{
  return cue.kind==='fala'?0:cue.durationMs/1000;
}
export type TimelineRow={/** Posição entre as marcas (0 é a primeira). */position:number;/** Posição do passo dentro da receita. */step:number;cue:Cue;text:string;seconds:number};
export type Timeline={rows:TimelineRow[];/** Passos que não são marcas (barras de cinema, variáveis…). */others:number;seconds:number};
/** A linha do tempo lida de uma receita: as marcas em ordem, com o texto de cada uma. */
export function timelineOf(recipe:{steps:readonly DraftStep[]}):Timeline{
  const rows:TimelineRow[]=[];let others=0,seconds=0;
  recipe.steps.forEach((step,index)=>{
    const cue=stepCue(step);
    if(!cue){others++;return;}
    const took=cueSeconds(cue);
    rows.push({position:rows.length,step:index,cue,text:describeCue(cue),seconds:took});seconds+=took;
  });
  return {rows,others,seconds};
}
/** Uma receita é uma cutscene quando é pulável e tem pelo menos uma marca. */
export function isCutscene(recipe:{steps:readonly DraftStep[];skippable?:boolean}):boolean{
  return recipe.skippable===true&&timelineOf(recipe).rows.length>0;
}
/** Posições, dentro da receita, dos passos que são marcas. */
export function cuePositions(recipe:{steps:readonly DraftStep[]}):number[]{
  const out:number[]=[];
  recipe.steps.forEach((step,index)=>{if(stepCue(step))out.push(index);});
  return out;
}
/** Uma cutscene nova: barras de cinema ligadas e pulável, ainda sem marcas. */
export function newCutscene(id:string):DraftRecipe{
  if(!/^[a-z][a-z0-9_-]*$/.test(id))throw Error('ID inválido: use minúsculas, números, - ou _');
  return {id,skippable:true,steps:[{action:'cutscene.set',enabled:true}]};
}
/** Acrescenta uma marca: no fim, ou na posição `at` entre as marcas que já existem. */
export function addCue(recipe:DraftRecipe,cue:unknown,at?:number):Cue{
  const parsed=cueSchema.parse(cue);
  const positions=cuePositions(recipe);
  const index=at===undefined||at>=positions.length
    ? (positions.length?positions[positions.length-1]+1:recipe.steps.length)
    : positions[Math.max(0,at)];
  recipe.steps.splice(index,0,cueStep(parsed));
  return parsed;
}
/** Tira a marca pela posição entre as marcas e devolve o que saiu. */
export function removeCue(recipe:DraftRecipe,position:number):Cue{
  const positions=cuePositions(recipe),index=positions[position];
  if(index===undefined)throw Error(`Marca fora da linha do tempo: ${position} (a cutscene tem ${positions.length})`);
  const gone=stepCue(recipe.steps.splice(index,1)[0]!)!;
  return gone;
}
/** Troca duas marcas de lugar (posições entre as marcas). */
export function moveCue(recipe:DraftRecipe,from:number,to:number):void{
  const positions=cuePositions(recipe),a=positions[from],b=positions[to];
  if(a===undefined||b===undefined)throw Error(`Marca fora da linha do tempo: ${from} → ${to} (a cutscene tem ${positions.length})`);
  recipe.steps.splice(b,0,...recipe.steps.splice(a,1));
}
/** O jogador pode pular a cutscene (o jogo mostra "Pular" e o que já foi escrito fica). */
export function setSkippable(recipe:DraftRecipe,on:boolean):void{
  if(on)recipe.skippable=true;else delete recipe.skippable;
}
