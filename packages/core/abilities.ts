/** Permanent ability choices at trade levels 2 and 4.
 * Level 2 picks one of two branches. Level 4 picks between the evolution of
 * the chosen branch and the other branch's basic ability, so the ability not
 * chosen at level 2 can come back at level 4. A confirmed choice is permanent:
 * there is no redistribution. Only abilities whose system already works are
 * offered; swimming, fishing nets, organisers and programmable routines wait
 * for their systems (docs/ABILITIES.md). */
import {TRADES,levelOfTrade,type Training} from './training.ts';

export type AbilityMods={/** Pace points per trade (10 = base pace before level). */ pace:Record<string,number>;
  /** Extra-item chance points per trade. */ extra:Record<string,number>;
  /** Cooking burn chance points removed. */ burn:number;
  /** Extra bag spaces. */ bag:number;
  /** Extra task-queue spaces. */ queue:number;
  /** Walking speed share added. */ walk:number;
  /** Extra pace only on shared work (a building site with company). */ team:number;
  /** Chance, in a hundred, of recovering one common material. */ salvage:number;
  /** Percent off the material and coin cost of mending tools, capped. */ repair:number;
  /** Extra prepared plots per preparing action. */ garden:number;
  /** Tends the planted area on its own: waters and harvests when free. */ gardenCare:number;
  /** Catch chance points added while fishing. */ catchFish:number};
export type Ability={id:string;name:string;detail:string;mods:Partial<Omit<AbilityMods,'pace'|'extra'>>&
  {pace?:Record<string,number>;extra?:Record<string,number>}};
export type Branch={basic:Ability;evolution:Ability};
const pace=(trade:string,n:number)=>({pace:{[trade]:n}});
const extra=(trade:string,n:number)=>({extra:{[trade]:n}});
/** Two branches per trade. Numbers are a first cut, to tune by playing. */
export const ABILITIES:Record<string,[Branch,Branch]> = {
  agricultura:[
    {basic:{id:'horta-organizada',name:'Horta organizada',detail:'Prepara dois quadrados de solo de uma vez.',mods:{garden:1}},
     evolution:{id:'cuidador-da-horta',name:'Cuidador da horta',detail:'Cuida da horta sozinho quando está livre: rega e colhe o que está maduro.',mods:{gardenCare:1}}},
    {basic:{id:'colheita-cuidadosa',name:'Colheita cuidadosa',detail:'Às vezes colhe um item a mais.',mods:extra('agricultura',10)},
     evolution:{id:'colheita-especializada',name:'Colheita especializada',detail:'Colhe um item a mais com mais frequência.',mods:extra('agricultura',10)}}],
  coleta:[
    {basic:{id:'mochila-organizada',name:'Mochila organizada',detail:'Dois espaços a mais na mochila.',mods:{bag:2}},
     evolution:{id:'mochila-maior',name:'Mochila maior',detail:'Mais dois espaços na mochila.',mods:{bag:2}}},
    {basic:{id:'olhos-atentos',name:'Olhos atentos',detail:'Às vezes coleta um item a mais.',mods:extra('coleta',10)},
     evolution:{id:'coletor-experiente',name:'Coletor experiente',detail:'Coleta um item a mais com mais frequência.',mods:extra('coleta',10)}}],
  lenhador:[
    {basic:{id:'trabalho-de-lenhador',name:'Trabalho de lenhador',detail:'Corta um pouco mais rápido.',mods:pace('lenhador',1)},
     evolution:{id:'lenhador-experiente',name:'Lenhador experiente',detail:'Corta ainda mais rápido.',mods:pace('lenhador',1)}},
    {basic:{id:'trabalhador-nato',name:'Trabalhador nato',detail:'Um espaço a mais na fila de tarefas.',mods:{queue:1}},
     evolution:{id:'fila-organizada',name:'Fila organizada',detail:'Trabalha um pouco mais rápido em tudo.',mods:pace('*',1)}}],
  mineracao:[
    {basic:{id:'minerador-resistente',name:'Minerador resistente',detail:'Minera um pouco mais rápido.',mods:pace('mineracao',1)},
     evolution:{id:'trabalho-na-pedreira',name:'Trabalho na pedreira',detail:'Minera ainda mais rápido.',mods:pace('mineracao',1)}},
    {basic:{id:'golpe-preciso',name:'Golpe preciso',detail:'Às vezes tira uma pedra a mais.',mods:extra('mineracao',10)},
     evolution:{id:'prospeccao',name:'Prospecção',detail:'Tira um item a mais com mais frequência.',mods:extra('mineracao',10)}}],
  pesca:[
    {basic:{id:'pescador-paciente',name:'Pescador paciente',detail:'Pesca um pouco mais rápido.',mods:pace('pesca',1)},
     evolution:{id:'pescador-nato',name:'Pescador nato',detail:'Pesca ainda mais rápido.',mods:pace('pesca',1)}},
    {basic:{id:'maos-firmes',name:'Mãos firmes',detail:'O peixe escapa menos.',mods:{catchFish:10}},
     evolution:{id:'maos-de-pescador',name:'Mãos de pescador',detail:'O peixe escapa ainda menos e às vezes vem um a mais.',mods:{catchFish:10,extra:{pesca:10}}}}],
  culinaria:[
    {basic:{id:'cozinheiro-atento',name:'Cozinheiro atento',detail:'Queima comida com menos frequência.',mods:{burn:20}},
     evolution:{id:'cozinheiro-experiente',name:'Cozinheiro experiente',detail:'Queima comida ainda menos.',mods:{burn:20}}},
    {basic:{id:'porcoes-bem-feitas',name:'Porções bem feitas',detail:'Às vezes rende uma porção a mais.',mods:extra('culinaria',10)},
     evolution:{id:'preparo-caprichado',name:'Preparo caprichado',detail:'Rende uma porção a mais com mais frequência.',mods:extra('culinaria',10)}}],
  construir:[
    {basic:{id:'construtor-resistente',name:'Construtor resistente',detail:'Constrói um pouco mais rápido.',mods:pace('construir',1)},
     evolution:{id:'aproveitamento',name:'Aproveitamento',detail:'Às vezes recupera um material comum da obra ou da receita.',mods:{salvage:25}}},
    {basic:{id:'trabalhador-em-equipe',name:'Trabalhador em equipe',detail:'Ajuda mais nas obras com outros. Sozinho, não muda nada.',mods:{team:2}},
     evolution:{id:'especialista-em-reparos',name:'Especialista em reparos',detail:'Conserta ferramentas gastando menos material e moedas.',mods:{repair:50}}}],
  caminhada:[
    {basic:{id:'passo-firme',name:'Passo firme',detail:'Anda um pouco mais rápido.',mods:{walk:.06}},
     evolution:{id:'caminhante',name:'Caminhante',detail:'Anda ainda mais rápido.',mods:{walk:.06}}},
    {basic:{id:'folego',name:'Fôlego',detail:'Anda um pouco mais rápido.',mods:{walk:.04}},
     evolution:{id:'passo-longo',name:'Passo longo',detail:'Anda ainda mais rápido.',mods:{walk:.06}}}],
};
export const abilityOf=(id:string):Ability|undefined=>
  Object.values(ABILITIES).flatMap(b=>b.flatMap(x=>[x.basic,x.evolution])).find(a=>a.id===id);
export type PendingChoice={trade:string;tradeName:string;level:2|4;options:Ability[]};
/** Choices waiting, in order: a level 4 choice only appears after level 2 is
 * decided, so a resident who jumped levels decides one at a time. Old saves
 * above level 2 or 4 get their retroactive choices here, once. */
export function pendingChoices(t:Training|undefined,talent?:string):PendingChoice[]{
  const out:PendingChoice[]=[];
  for(const trade of TRADES){
    const branches=ABILITIES[trade.id];if(!branches)continue;
    const level=levelOfTrade(t,trade.id,talent),chosen=t?.abilities?.[trade.id];
    if(level>=2&&!chosen?.[2])out.push({trade:trade.id,tradeName:trade.name,level:2,options:branches.map(b=>b.basic)});
    else if(level>=4&&!chosen?.[4]){
      const mine=branches.find(b=>b.basic.id===chosen![2]),other=branches.find(b=>b.basic.id!==chosen![2]);
      if(mine&&other)out.push({trade:trade.id,tradeName:trade.name,level:4,options:[mine.evolution,other.basic]});
    }
  }
  return out;
}
/** Confirms a pending choice. Permanent: an already-decided level never changes. */
export function chooseAbility(t:Training,trade:string,level:2|4,id:string,talent?:string):boolean{
  const pending=pendingChoices(t,talent).find(p=>p.trade===trade&&p.level===level);
  if(!pending||!pending.options.some(o=>o.id===id))return false;
  (t.abilities??={})[trade]={...t.abilities[trade],[level]:id};
  return true;
}
export const chosenAbilities=(t:Training|undefined):Ability[]=>
  Object.values(t?.abilities??{}).flatMap(c=>[c[2],c[4]]).flatMap(id=>id&&abilityOf(id)?[abilityOf(id)!]:[]);
export function abilityMods(t:Training|undefined):AbilityMods{
  const mods:AbilityMods={pace:{},extra:{},burn:0,bag:0,queue:0,walk:0,team:0,salvage:0,repair:0,garden:0,gardenCare:0,catchFish:0};
  for(const a of chosenAbilities(t)){
    for(const [k,n] of Object.entries(a.mods.pace??{}))mods.pace[k]=(mods.pace[k]??0)+n;
    for(const [k,n] of Object.entries(a.mods.extra??{}))mods.extra[k]=(mods.extra[k]??0)+n;
    mods.burn+=a.mods.burn??0;mods.bag+=a.mods.bag??0;mods.queue+=a.mods.queue??0;mods.walk+=a.mods.walk??0;
    mods.team+=a.mods.team??0;mods.salvage+=a.mods.salvage??0;mods.repair=Math.min(50,mods.repair+(a.mods.repair??0));
    mods.garden+=a.mods.garden??0;mods.gardenCare+=a.mods.gardenCare??0;mods.catchFish+=a.mods.catchFish??0;
  }
  return mods;
}
