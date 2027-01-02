/** Simulador de balanceamento (Lote E, item E2): em cima da simulação sem tela (E1), rodar N dias
 *  de jogo com uma semente e ler o que interessa a quem ajusta números — **quando** cada coisa
 *  destravou, **como** as moedas andaram e **onde** o jogo travou (o gargalo). Mesma semente e mesma
 *  entrada dão o mesmo relatório. Nada aqui muda o jogo: só lê o que a simulação produziu. */
import {runSimulation} from './sim-runner.ts';
import type {SimOptions} from './sim-runner.ts';
import type {Project} from './model.ts';
import type {Rules} from './rules.ts';

export type BalanceOptions=SimOptions&{
  /** Minutos sem novidade que já contam como seca no veredito do gargalo (padrão 30). */
  droughtMinutes?:number};

const round2=(n:number)=>Math.round(n*100)/100;
const minutes=(ms:number)=>round2(ms/60000);

/** Um destrave com hora marcada: um marco alcançado, um desbloqueio, uma conquista ou um achado. */
export type BalanceUnlock={kind:'marco'|'desbloqueio'|'conquista'|'achado';id:string;label?:string;
  day:number;minutes:number};
/** A linha de um marco: o que as metas pediam, quando ficaram prontas e quando o marco saiu. */
export type BalanceMilestoneRow={n:number;name?:string;minDay?:number;goalsDoneDay?:number;
  reachedDay?:number;minutesToReach?:number;minutesSincePrevious?:number;
  calendarWaitDays?:number;waitingOnCalendar?:boolean};
/** Uma amostra do fluxo de moedas: o que havia no começo do dia e quanto mudou desde o anterior. */
export type BalanceCoinDay={day:number;coins:number|null;delta:number|null};
export type BalanceCoins={measured:boolean;start:number|null;end:number|null;net:number|null;
  perDay:BalanceCoinDay[];earnDays:number;bestDay:{day:number;delta:number}|null;
  firstCoinDay:number|null;note?:string};
/** Onde o jogo travou: um só veredito, com o motivo em palavras e os números que o sustentam. */
export type BalanceBottleneck={kind:'calendario'|'material'|'moedas'|'seca'|'nada';detail:string;
  milestone?:number;name?:string;waitDays?:number;item?:string;missing?:number;sites?:number;
  gapMinutes?:number;from?:string;to?:string};
export type BalanceReport={
  seed:number;days:number;ticks:number;ms:number;hash:string;activeMinutes:number;
  /** Tempo até desbloqueio, do mais cedo para o mais tarde. */
  unlocks:BalanceUnlock[];
  milestones:BalanceMilestoneRow[];
  coins:BalanceCoins;
  bottleneck:BalanceBottleneck;
  /** Leituras de alerta do próprio jogo (P137), com os limiares repetidos. */
  flags:{kind:string;level:string;detail:string}[];
  /** Uma frase com o resumo do período. */
  reading:string;
  notes:string[]};

type BalanceState={construction:readonly {done:boolean;missing:Record<string,number>}[]};

/** Fluxo de moedas a partir das amostras por dia: quanto havia, quanto mudou, em que dias entrou.
 *  Sem economia no projeto (`coins: null` em todas as amostras) a leitura diz isso em vez de zeros. */
export function summarizeCoins(trace:readonly {day:number;coins:number|null}[]):BalanceCoins{
  const perDay:BalanceCoinDay[]=[];
  let previous:number|null=null;
  for(const day of trace){
    const coins=day.coins;
    perDay.push({day:day.day,coins,delta:coins===null||previous===null?null:coins-previous});
    previous=coins;
  }
  const measured=perDay.some(d=>d.coins!==null);
  const withCoins=perDay.filter((d):d is BalanceCoinDay&{coins:number}=>d.coins!==null);
  const start=withCoins.length?withCoins[0].coins:null,end=withCoins.length?withCoins[withCoins.length-1].coins:null;
  const earnDays=withCoins.filter(d=>(d.delta??0)>0);
  const bestDay=earnDays.reduce<{day:number;delta:number}|null>((best,d)=>
    !best||(d.delta??0)>best.delta?{day:d.day,delta:d.delta??0}:best,null);
  const firstCoinDay=withCoins.find(d=>d.coins>0)?.day??null;
  return {measured,start,end,net:start!==null&&end!==null?end-start:null,
    perDay,earnDays:earnDays.length,bestDay,firstCoinDay,
    ...(measured?{}:{note:'o projeto não tem economia: não há moedas a medir'})};
}

export function runBalance(workspace:{project:Project;rules?:Rules},opts:BalanceOptions):BalanceReport{
  const result=runSimulation(workspace,{...opts,trace:true});
  const m=result.state.progression.metrics;
  const notes:string[]=[...result.run.notes];

  const unlocks:BalanceUnlock[]=[];
  for(const ms of m.milestones)if(ms.reachedDay!==undefined)
    unlocks.push({kind:'marco',id:String(ms.n),...(ms.name?{label:ms.name}:{}),
      day:ms.reachedDay,minutes:minutes(ms.activeMsToReach??0)});
  for(const u of m.unlocks.items)unlocks.push({kind:'desbloqueio',id:u.id,day:u.day,minutes:minutes(u.activeMs)});
  for(const a of m.achievements.items)
    unlocks.push({kind:'conquista',id:a.id,day:a.day,minutes:minutes(a.activeMs)});
  for(const d of m.discoveries.items)unlocks.push({kind:'achado',id:d.id,day:d.day,minutes:minutes(d.activeMs)});
  unlocks.sort((a,b)=>a.minutes-b.minutes||a.day-b.day);

  const milestones:BalanceMilestoneRow[]=m.milestones.map(x=>({
    n:x.n,...(x.name?{name:x.name}:{}),...(x.minDay?{minDay:x.minDay}:{}),
    ...(x.goalsDoneDay!==undefined?{goalsDoneDay:x.goalsDoneDay}:{}),
    ...(x.reachedDay!==undefined?{reachedDay:x.reachedDay,minutesToReach:minutes(x.activeMsToReach??0)}:{}),
    ...(x.sincePreviousMs!==undefined?{minutesSincePrevious:minutes(x.sincePreviousMs)}:{}),
    ...(x.calendarWaitDays!==undefined?{calendarWaitDays:x.calendarWaitDays}:{}),
    ...(x.waitingOnCalendar?{waitingOnCalendar:true}:{})}));

  /* Fluxo de moedas: uma amostra por dia de jogo (só existe quando o projeto tem economia). */
  const coins=summarizeCoins(result.trace??[]);
  const measured=coins.measured;
  if(measured&&(coins.net??0)===0)
    notes.push('a economia existe, mas nenhuma moeda entrou nem saiu no período (ninguém vendeu)');

  /* Gargalo: um só, na ordem do que mais segura o jogo. */
  const droughtMs=(opts.droughtMinutes??30)*60000;
  const state=result.state as unknown as BalanceState;
  const waiting=m.milestones.find(x=>x.waitingOnCalendar);
  /* Só conta espera de calendário que de fato segurou: o marco saiu no dia do calendário ou depois
   * (um marco liberado antes do dia, como o primeiro num jogo novo, não esperou nada). */
  const waited=[...m.milestones]
    .filter(x=>(x.calendarWaitDays??0)>0&&x.reachedDay!==undefined&&x.reachedDay>=(x.minDay??0))
    .sort((a,b)=>(b.calendarWaitDays??0)-(a.calendarWaitDays??0))[0];
  const lacking:Record<string,{missing:number;sites:number}>={};
  for(const site of state.construction){
    if(site.done)continue;
    for(const [item,count] of Object.entries(site.missing??{})){
      const entry=lacking[item]??={missing:0,sites:0};
      entry.missing+=Number(count)||0;entry.sites++;
    }
  }
  const top=Object.entries(lacking).sort((a,b)=>b[1].missing-a[1].missing)[0];
  const gap=m.relevant.longestGap;
  let bottleneck:BalanceBottleneck;
  if(waiting)bottleneck={kind:'calendario',milestone:waiting.n,...(waiting.name?{name:waiting.name}:{}),
    ...(waiting.calendarWaitDays!==undefined?{waitDays:waiting.calendarWaitDays}:{}),
    detail:`o marco ${waiting.n}${waiting.name?` "${waiting.name}"`:''} já tinha as metas prontas e só espera o dia do calendário`};
  else if(waited)bottleneck={kind:'calendario',milestone:waited.n,...(waited.name?{name:waited.name}:{}),
    waitDays:waited.calendarWaitDays,
    detail:`o marco ${waited.n}${waited.name?` "${waited.name}"`:''} esperou ${waited.calendarWaitDays} dia(s) só pelo calendário`};
  else if(top)bottleneck={kind:'material',item:top[0],missing:top[1].missing,sites:top[1].sites,
    detail:`falta ${top[0]} (${top[1].missing} no total) em ${top[1].sites} obra(s) parada(s)`};
  else if(measured&&(coins.net??0)<=0)bottleneck={kind:'moedas',
    detail:'a economia existe e as moedas não andaram no período'};
  else if(gap&&gap.ms>=droughtMs)bottleneck={kind:'seca',gapMinutes:minutes(gap.ms),from:gap.from,to:gap.to,
    detail:`${minutes(gap.ms)} min sem nenhuma novidade (de ${gap.from} até ${gap.to})`};
  else bottleneck={kind:'nada',detail:'nada travou o período: o jogo andou sem espera longa nem falta'};

  const flags=m.balance.flags.map(f=>({kind:f.kind,level:f.level,detail:String(f.detail??'')}));
  const reachedMilestones=unlocks.filter(u=>u.kind==='marco').length;
  const grantedUnlocks=unlocks.filter(u=>u.kind==='desbloqueio').length;
  const parts=[`${result.run.days} dia(s) de jogo`,`${reachedMilestones} marco(s)`,
    `${grantedUnlocks} desbloqueio(s)`,measured?`moedas ${coins.start} → ${coins.end}`:'sem economia'];
  const reading=`${parts.join(', ')}; gargalo: ${bottleneck.kind}`+
    `${bottleneck.kind==='nada'?'':` — ${bottleneck.detail}`}`;
  if(!unlocks.length)notes.push('nenhum marco, desbloqueio ou achado com hora marcada no período');

  return {seed:result.run.seed,days:result.run.days,ticks:result.run.ticks,ms:result.run.ms,
    hash:result.hash,activeMinutes:m.activeMinutes,unlocks,milestones,coins,bottleneck,flags,reading,notes};
}
