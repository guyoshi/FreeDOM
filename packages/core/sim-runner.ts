/** Simulação determinística do jogo no Node (Lote E, item E1): roda a **mesma** lógica do jogo — a
 *  classe Game do núcleo, a que o navegador usa — sem navegador, com semente, por vários dias, e
 *  devolve uma impressão digital do que o mundo virou. Mesma semente + mesma entrada = mesmo hash,
 *  em qualquer processo. Nada aqui desenha, salva em disco nem toca em DOM. */
import {Game,TICK_MS} from './game.ts';
import type {GameSave} from './game.ts';
import {seededRandom} from './rng.ts';
import {digest} from './digest.ts';
import {defaultRoutine} from './residents.ts';
import type {Project} from './model.ts';
import type {Rules} from './rules.ts';

export type SimOptions={
  /** Dias de jogo a simular (o dia conta pelo relógio do jogo). */
  days:number;
  /** Semente. Mesma semente e mesma entrada dão o mesmo hash. */
  seed?:number;
  /** Quanto dura um dia de jogo, em ms (padrão: o do projeto). Dia mais curto = roda mais depressa
   *  sem mudar a regra: o mundo continua vivendo turno a turno. */
  dayLengthMs?:number;
  /** Começa de um save em vez de um jogo novo. */
  save?:GameSave;
  /** Teto de turnos, para uma simulação que não anda não girar para sempre. */
  maxTicks?:number;
  /** Turnos extras depois de fechar os dias (para ver o mundo reagir a mais um pouco). */
  extraTicks?:number;
  /** Guarda uma amostra por dia de jogo (moedas, itens, gente) para ler o fluxo depois. */
  trace?:boolean;
};
/** Amostra do começo de um dia de jogo (o que dá para ler sem desenhar nem inspecionar tudo). */
export type SimDay={day:number;coins:number|null;items:number;people:number};
export type SimSummary={
  seed:number;days:number;ticks:number;ms:number;
  day:number;hour:number;weather:string|null;season:string|null;
  people:number;tasks:number;builds:number;crops:number;animals:number;
  coins:number|null;items:number;
  /** Frase curta do que mais mexeu no período (para o relatório). */
  notes:string[];
};
export type SimResult={run:SimSummary;hash:string;state:ReturnType<Game['inspectState']>;
  /** Só com `trace: true`: uma amostra por dia de jogo, na ordem. */trace?:SimDay[]};

/** Roda a simulação sem tela. `workspace.rules` é obrigatório: é o mesmo contrato da cena sem tela. */
export function runSimulation(workspace:{project:Project;rules?:Rules},opts:SimOptions):SimResult{
  if(!workspace.rules)throw Error('A simulação sem tela precisa das regras do projeto (workspace.rules).');
  if(!Number.isFinite(opts.days)||opts.days<0)throw Error('Dias inválidos: '+String(opts.days));
  const seed=opts.seed??1;
  const base=workspace.project.routine??defaultRoutine;
  const dayLengthMs=opts.dayLengthMs??base.dayLengthMs;
  if(!(dayLengthMs>=1000))throw Error('Dia de jogo inválido: '+String(dayLengthMs));
  /* O dia pedido entra pelo projeto (o Game trabalha numa cópia): a regra do mundo não muda. */
  const project=dayLengthMs===base.dayLengthMs?workspace.project:{...workspace.project,routine:{...base,startHour:base.startHour,dayLengthMs}};
  const ticksPerDay=Math.max(1,Math.round(dayLengthMs/TICK_MS));
  const game=new Game(project,workspace.rules,opts.save,seededRandom(seed));
  const startDay=game.day;
  const targetDay=startDay+Math.round(opts.days);
  const maxTicks=opts.maxTicks??Math.max(1,Math.round(opts.days))*ticksPerDay*2+ticksPerDay;
  const t0=Date.now();
  let ticks=0;
  const trace:SimDay[]|undefined=opts.trace?[]:undefined;
  const sample=()=>{if(trace)trace.push({day:game.day,coins:game.store?.money.coins??null,
    items:Object.keys(game.store?.warehouse??{}).length,people:game.characters().length});};
  sample();
  while(game.day<targetDay&&ticks<maxTicks){const before=game.day;game.tick();ticks++;
    if(trace&&game.day!==before)sample();}
  for(let i=0;i<(opts.extraTicks??0);i++){game.tick();ticks++;}
  const state=game.inspectState();
  const hash=digest({day:game.day,hour:+game.hour.toFixed(4),weather:game.weather,state});
  const people=game.characters().length;
  const tasks=Object.values(state.tasks).reduce((n,list)=>n+list.length,0);
  const coins=state.economy.store?state.economy.store.money.coins:null;
  const items=state.inventory.store?Object.keys(state.inventory.store.warehouse??{}).length:0;
  const notes:string[]=[];
  if(ticks>=maxTicks)notes.push(`parou no teto de ${maxTicks} turnos antes de fechar ${opts.days} dia(s)`);
  if(!people)notes.push('nenhuma pessoa no mapa: o jogo não tem quem viva o dia');
  if(opts.days===0)notes.push('nenhum dia pedido: o mundo foi medido como abriu');
  return {
    hash,
    state,
    ...(trace?{trace}:{}),
    run:{seed,days:Math.round(opts.days),ticks,ms:Date.now()-t0,day:game.day,hour:+game.hour.toFixed(2),
      weather:game.weather??null,season:state.climate?.season??null,people,tasks,
      builds:state.construction.length,crops:state.crops.length,animals:state.animals.length,
      coins,items,notes}
  };
}
