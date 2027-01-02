/** Missões como dado (Lote D, item D6): uma missão é um nome, passos com objetivos e uma
 *  recompensa. Os objetivos falam a mesma língua dos marcos (`goalSchema`: rótulo, contagem, medida),
 *  e as ações de evento `quest.start`, `quest.task` e `quest.finish` usam o id da missão e o id do
 *  passo como chave (`quest-<id>`, `quest-<id>.<passo>`). Dai puro, sem DOM. */
import * as z from 'zod';
import {goalSchema} from './milestones.ts';
import type {Goal} from './milestones.ts';

const id=z.string().regex(/^[a-z][a-z0-9_-]*$/),int=z.number().int();
/** O que a missão dá ao terminar: itens, moedas e/ou chaves de desbloqueio. */
export const questRewardSchema=z.strictObject({
  items:z.record(id,int.min(1).max(999)).optional(),
  money:z.record(id,int.min(1).max(999999)).optional(),
  unlocks:z.array(z.string().min(1).max(160)).max(20).optional()
}).refine(r=>!!(r.items||r.money||r.unlocks),'recompensa sem nada: dê item, moeda ou desbloqueio');
export const questStepSchema=z.strictObject({
  id,name:z.string().min(1).max(60),
  /** Uma linha de ajuda do passo, mostrada ao jogador. */
  hint:z.string().min(1).max(160).optional(),
  /** O que o jogador faz para passar deste passo. */
  goals:z.array(goalSchema).min(1).max(6)
});
export const questSchema=z.strictObject({
  id,name:z.string().min(1).max(60),summary:z.string().min(1).max(200).optional(),
  /** Quem dá a missão: id de um personagem do projeto. */
  giver:id.optional(),
  /** Só aparece depois deste marco da Jornada (1 é o primeiro). */
  from:int.min(1).max(30).optional(),
  steps:z.array(questStepSchema).min(1).max(6),reward:questRewardSchema.optional()
});
export const questsSchema=z.array(questSchema).max(40).superRefine((list,ctx)=>{
  if(new Set(list.map(q=>q.id)).size!==list.length)ctx.addIssue({code:'custom',message:'Missão repetida'});
  for(const q of list){
    const ids=q.steps.map(s=>s.id);
    if(new Set(ids).size!==ids.length)ctx.addIssue({code:'custom',message:'Passo repetido na missão '+q.id});
  }
});
export type QuestReward=z.infer<typeof questRewardSchema>;
export type QuestStep=z.infer<typeof questStepSchema>;
export type Quest=z.infer<typeof questSchema>;

/** O que cada medida conta, em palavras. */
export const goalKindNames:Record<Goal['kind'],string>={
  built:'obras prontas',residents:'moradores',stock:'itens guardados',placed:'coisas no chão',
  tally:'contador do jogo',houses:'casas',species:'espécies pescadas',dishes:'pratos feitos',
  collection:'entradas da coleção',hearts:'corações',skills:'habilidades',weather:'céus vividos',
  seasons:'estações vividas',decor:'decoração',animals:'animais'
};
export const goalKinds=Object.keys(goalKindNames) as Goal['kind'][];
/** O objetivo escrito como o criador lê na tela: rótulo, quantidade e o que isso conta. */
export const goalText=(goal:Goal)=>
  `${goal.label} — ${goal.count} ${goalKindNames[goal.kind]}${goal.of?` (${goal.of})`:''}${goal.items?.length?` [${goal.items.join(', ')}]`:''}`;
/** A recompensa escrita ("5 × madeira, 100 coins, desbloqueia offer:bolo"). */
export function rewardText(reward:QuestReward|undefined):string{
  if(!reward)return 'sem recompensa';
  const parts=[
    ...Object.entries(reward.items??{}).map(([item,n])=>`${n} × ${item}`),
    ...Object.entries(reward.money??{}).map(([currency,n])=>`${n} ${currency}`),
    ...(reward.unlocks?.length?['desbloqueia '+reward.unlocks.join(', ')]:[])
  ];
  return parts.join(', ')||'sem recompensa';
}
/** Missão nova: um passo e um objetivo de exemplo que o criador troca em seguida. */
export const newQuest=(questId:string,name:string):Quest=>({id:questId,name,steps:[newStep('inicio','Primeiro passo')]});
export const newStep=(stepId:string,name:string):QuestStep=>({id:stepId,name,goals:[{label:'Construir',kind:'built',count:1}]});
