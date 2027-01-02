/** Missões numa tela (Lote D, item D6): objetivos, passos e recompensa legíveis e editáveis num
 *  lugar só, com o mesmo validador do resto (`validateProject`). Os objetivos de uma missão passam
 *  pelo mesmo auditor dos objetivos dos marcos (`auditProgression`), então herdam as mesmas queixas:
 *  contador que ninguém alimenta, céu que não existe, nível fora da faixa. Dai puro, sem DOM. */
import * as z from 'zod';
import {validateProject} from './model.ts';
import type {Project} from './model.ts';
import {auditProgression,goalSchema} from './milestones.ts';
import {goalText,questRewardSchema,questSchema,questStepSchema,rewardText} from './quests.ts';
import type {Quest,QuestReward,QuestStep} from './quests.ts';

const id=z.string().regex(/^[a-z][a-z0-9_-]*$/),int=z.number().int();
type WithQuests=Pick<Project,'quests'|'settings'|'economy'|'characters'>;

export type QuestStepView={id:string;name:string;hint?:string;goals:string[]};
export type QuestView={id:string;name:string;summary?:string;giver?:string;from:number|undefined;marco:string;
  steps:QuestStepView[];reward:string;problems:string[]};
export type QuestsScreen={quests:QuestView[];problems:string[]};

/** O marco da Jornada em palavras; "sempre" quando a missão aparece desde o começo. */
export function questMarco(project:WithQuests,from:number|undefined):string{
  if(from===undefined)return 'sempre';
  const named=project.settings?.milestones?.list?.[from-1]?.name;
  return named?`marco ${from} — «${named}»`:`marco ${from}`;
}
/** O que não fecha numa missão: objetivos pelo auditor dos marcos, recompensa fora do catálogo,
 *  personagem que não existe e marco além da Jornada. */
export function questProblems(project:WithQuests,quest:Quest):string[]{
  const problems:string[]=[],items=new Set((project.economy?.items??[]).map(i=>i.id));
  const currencies=new Set((project.economy?.currencies??[]).map(c=>c.id));
  const marcos=project.settings?.milestones?.list?.length??0;
  for(const step of quest.steps){
    const owner=`${quest.name} » ${step.name}`;
    const issues=auditProgression({list:[{name:owner,required:step.goals}]});
    for(const line of issues)problems.push(line.replace(/^marco 1 \((.*)\) (pede|repete)/,'$1 $2'));
  }
  for(const [item,n] of Object.entries(quest.reward?.items??{}))
    if(!items.has(item))problems.push(`A recompensa de ${quest.name} dá um item que não existe: ${item} (${n}).`);
  for(const currency of Object.keys(quest.reward?.money??{}))
    if(!currencies.has(currency))problems.push(`A recompensa de ${quest.name} dá uma moeda que não existe: ${currency}.`);
  if(quest.giver&&!project.characters?.some(c=>c.id===quest.giver))
    problems.push(`${quest.name} é dada por um personagem que não existe: ${quest.giver}.`);
  if(quest.from!==undefined&&(quest.from<1||quest.from>marcos))
    problems.push(`${quest.name} abre no marco ${quest.from}, mas a Jornada tem ${marcos} marco(s).`);
  return problems;
}
/** Lê as missões do projeto: passos, objetivos escritos, recompensa escrita e o que não fecha. */
export function questScreen(project:WithQuests):QuestsScreen{
  const quests=(project.quests??[]).map((quest):QuestView=>({
    id:quest.id,name:quest.name,...(quest.summary?{summary:quest.summary}:{}),...(quest.giver?{giver:quest.giver}:{}),
    from:quest.from,marco:questMarco(project,quest.from),
    steps:quest.steps.map(s=>({id:s.id,name:s.name,...(s.hint?{hint:s.hint}:{}),goals:s.goals.map(goalText)})),
    reward:rewardText(quest.reward),problems:questProblems(project,quest)
  }));
  return {quests,problems:quests.flatMap(q=>q.problems)};
}

/** As edições da tela e da linha de comando. Tudo ou nada, como o resto. */
export const questCommandSchema=z.discriminatedUnion('type',[
  z.strictObject({type:z.literal('quest.put'),quest:questSchema}),
  z.strictObject({type:z.literal('quest.remove'),id}),
  z.strictObject({type:z.literal('quest.text'),id,name:z.string().min(1).max(60).optional(),
    summary:z.string().min(1).max(200).nullable().optional(),giver:id.nullable().optional(),from:int.min(1).max(30).nullable().optional()}),
  z.strictObject({type:z.literal('step.put'),quest:id,step:questStepSchema}),
  z.strictObject({type:z.literal('step.remove'),quest:id,step:id}),
  z.strictObject({type:z.literal('step.move'),quest:id,step:id,by:int.min(-6).max(6)}),
  z.strictObject({type:z.literal('goal.put'),quest:id,step:id,at:int.min(0).max(6).optional(),goal:goalSchema}),
  z.strictObject({type:z.literal('goal.remove'),quest:id,step:id,at:int.min(0).max(6)}),
  z.strictObject({type:z.literal('reward.set'),quest:id,reward:questRewardSchema.nullable()})
]);
export type QuestCommand=z.input<typeof questCommandSchema>;

/** Aplica as edições no projeto e passa pelo mesmo validador (`validateProject`). */
export function editQuests(project:Project,commands:readonly unknown[]):Project{
  const next=structuredClone(project);
  const list=()=>next.quests??(next.quests=[]);
  const quest=(questId:string):Quest=>{const q=list().find(x=>x.id===questId);if(!q)throw Error('Missão inexistente: '+questId);return q;};
  const step=(questId:string,stepId:string):QuestStep=>{
    const s=quest(questId).steps.find(x=>x.id===stepId);if(!s)throw Error('Passo inexistente: '+stepId);return s;
  };
  for(const raw of commands){
    const c=questCommandSchema.parse(raw);
    if(c.type==='quest.put'){
      const qs=list(),i=qs.findIndex(x=>x.id===c.quest.id);
      if(i<0)qs.push(c.quest);else qs[i]=c.quest;
    }else if(c.type==='quest.remove'){
      quest(c.id);next.quests=list().filter(x=>x.id!==c.id);
    }else if(c.type==='quest.text'){
      const q=quest(c.id);
      if(c.name!==undefined)q.name=c.name;
      if(c.summary!==undefined){if(c.summary===null)delete q.summary;else q.summary=c.summary;}
      if(c.giver!==undefined){if(c.giver===null)delete q.giver;else q.giver=c.giver;}
      if(c.from!==undefined){if(c.from===null)delete q.from;else q.from=c.from;}
    }else if(c.type==='step.put'){
      const q=quest(c.quest),i=q.steps.findIndex(s=>s.id===c.step.id);
      if(i<0)q.steps.push(c.step);else q.steps[i]=c.step;
    }else if(c.type==='step.remove'){
      const q=quest(c.quest);step(c.quest,c.step);
      if(q.steps.length===1)throw Error('A missão precisa de pelo menos um passo.');
      q.steps=q.steps.filter(s=>s.id!==c.step);
    }else if(c.type==='step.move'){
      const q=quest(c.quest),i=q.steps.findIndex(s=>s.id===c.step);
      if(i<0)throw Error('Passo inexistente: '+c.step);
      const [moved]=q.steps.splice(i,1);
      q.steps.splice(Math.max(0,Math.min(q.steps.length,i+c.by)),0,moved!);
    }else if(c.type==='goal.put'){
      const s=step(c.quest,c.step);
      if(c.at===undefined||c.at>=s.goals.length)s.goals.push(c.goal);else s.goals[c.at]=c.goal;
    }else if(c.type==='goal.remove'){
      const s=step(c.quest,c.step);
      if(c.at>=s.goals.length)throw Error('Objetivo inexistente: '+c.at);
      if(s.goals.length===1)throw Error('O passo precisa de pelo menos um objetivo.');
      s.goals.splice(c.at,1);
    }else{
      const q=quest(c.quest);
      if(c.reward===null)delete q.reward;else q.reward=c.reward as QuestReward;
    }
  }
  validateProject(next);
  return next;
}
