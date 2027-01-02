/** Custo por módulo (Lote E, item E4): quanto pesa cada módulo do catálogo — o tamanho das
 *  bibliotecas que ele traz e o custo por turno do núcleo com ele ligado e desligado.
 *
 *  Dito na cara: os módulos do catálogo (phaser, sprites, lighting, audio…) ligam subsistemas do
 *  **renderizador** (`runtime-phaser/module-wiring.ts`); o núcleo do jogo não lê a seleção. Então a
 *  medição "com o módulo desligado" roda o mesmo núcleo e dá o mesmo tempo — e o relatório diz isso
 *  em vez de inventar um ganho. O que muda de verdade com um módulo é o que o navegador desenha e
 *  toca, que não se mede aqui (é o `npm run benchmark` / `benchmark:core`). Só mede: não muda o jogo. */
import {Game} from './game.ts';
import {seededRandom} from './rng.ts';
import {defaultRoutine} from './residents.ts';
import {moduleCatalogue} from './modules.ts';
import {moduleGate,requiredModules} from './module-gate.ts';
import type {Project} from './model.ts';
import type {Rules} from './rules.ts';

export type PackageBytes={raw:number;gz:number};
/** Quem o módulo traz e quanto pesa: medido pelo comando (fs), injetado aqui para o núcleo seguir puro. */
export type PackageMeasure=(name:string)=>PackageBytes|null;

export type ModuleCostRow={id:string;title:string;kind:string;availability:string;
  /** Está ligado na seleção do projeto (ou pelos módulos obrigatórios). */
  on:boolean;required:boolean;
  /** Pacotes npm que o módulo declara. */
  packages:string[];
  /** Tamanho das bibliotecas ainda não contadas por outro módulo. `null` = pacote não instalado. */
  bytes:PackageBytes|null;
  /** Módulos que já tinham contado esse mesmo pacote (o peso é dividido, não somado duas vezes). */
  sharedWith:string[];
  /** Custo por turno do núcleo, em ms, e a diferença contra a referência (com tudo ligado). */
  msPerTick:number|null;deltaMs:number|null;
  /** Ruído da medição (ms) e se a diferença cai dentro dele — aí ela não diz nada. */
  noiseMs:number|null;withinNoise:boolean;
  note:string};
export type CostReport={ticks:number;repeats:number;msPerTick:number;min:number;max:number;
  modules:ModuleCostRow[];notes:string[]};
export type MeasureOptions={ticks:number;repeats?:number;dayLengthMs?:number;seed?:number};

const round2=(n:number)=>Math.round(n*100)/100;
const median=(values:number[])=>{
  const sorted=[...values].sort((a,b)=>a-b);
  const middle=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2;};

/** Uma passagem: mundo novo com a mesma semente, alguns turnos de aquecimento e o tempo por turno
 *  dos `ticks` seguintes. */
function pass(workspace:{project:Project;rules?:Rules},opts:MeasureOptions):number{
  const ticks=Math.round(opts.ticks);
  const base=workspace.project.routine??defaultRoutine;
  const dayLengthMs=opts.dayLengthMs??base.dayLengthMs;
  const project=dayLengthMs===base.dayLengthMs?workspace.project
    :{...workspace.project,routine:{...base,dayLengthMs}};
  const warmup=Math.min(ticks,30);
  const game=new Game(project,workspace.rules!,undefined,seededRandom(opts.seed??1));
  for(let i=0;i<warmup;i++)game.tick();
  const t0=performance.now();
  for(let i=0;i<ticks;i++)game.tick();
  return (performance.now()-t0)/ticks;
}

function guard(workspace:{rules?:Rules},opts:MeasureOptions){
  if(!workspace.rules)throw Error('Medir o turno precisa das regras do projeto (workspace.rules).');
  const ticks=Math.round(opts.ticks);
  if(!Number.isFinite(ticks)||ticks<1)throw Error('Turnos inválidos: '+String(opts.ticks));
  return ticks;}

const spread=(runs:number[])=>({median:median(runs),min:Math.min(...runs),max:Math.max(...runs)});

/** Custo por turno do núcleo do jogo, em ms: aquece, marca o tempo de `ticks` turnos e repete.
 *  Cada passagem começa do mesmo mundo (mesma semente), então todas medem a mesma coisa; a
 *  primeira é descartada porque o motor ainda está aquecendo (JIT). */
export function measureTickMs(workspace:{project:Project;rules?:Rules},
    opts:MeasureOptions):{median:number;min:number;max:number}{
  guard(workspace,opts);
  const repeats=Math.max(1,Math.round(opts.repeats??3));
  const runs:number[]=[];
  for(let r=0;r<=repeats;r++){
    const perTick=pass(workspace,opts);
    if(r>0)runs.push(perTick);
  }
  return spread(runs);
}

/** A seleção de módulos do projeto; sem ela, a padrão (tudo o que o perfil 2d liga). */
export function selectionOf(workspace:{modules?:unknown}):{profile:'2d';enabled:string[];requested:string[]}{
  const given=workspace.modules as {profile?:'2d';enabled?:string[];requested?:string[]}|undefined;
  if(given?.enabled)return {profile:'2d',enabled:[...given.enabled],requested:[...(given.requested??[])]};
  const catalogue=moduleCatalogue();
  return {profile:'2d',requested:[],
    enabled:catalogue.filter(m=>m.profiles.includes('2d')&&['integrated','partial'].includes(m.availability))
      .map(m=>m.id)};
}

/** O custo de cada módulo do catálogo: peso das bibliotecas e turno do núcleo com ele ligado e
 *  desligado. `measure` diz quais módulos são cronometrados desligados (padrão: todos os que não
 *  são obrigatórios); `only` limita as linhas; `packageBytes` mede o pacote (o comando passa a
 *  leitura do disco; sem ele o tamanho sai `null`). */
export function moduleCosts(workspace:{project:Project;rules?:Rules;modules?:unknown},
    opts:MeasureOptions&{only?:readonly string[];measure?:readonly string[];
      packageBytes?:PackageMeasure}={ticks:60}):CostReport{
  const selection=selectionOf(workspace);
  const gate=moduleGate(selection as Parameters<typeof moduleGate>[0]);
  const required=new Set<string>(requiredModules);
  const ticks=guard(workspace,opts);
  const rounds=Math.max(1,Math.round(opts.repeats??3));
  const notes:string[]=[];
  const catalogue=moduleCatalogue().filter(m=>!opts.only||opts.only.includes(m.id));
  const timed=(opts.measure??catalogue.filter(m=>!required.has(m.id)).map(m=>m.id))
    .filter(id=>catalogue.some(m=>m.id===id));
  /* Medição intercalada: em cada rodada o núcleo é cronometrado na referência e em cada módulo
     "desligado", um logo depois do outro; a primeira rodada é descartada (o motor ainda está
     aquecendo, e quem mede primeiro pagaria a conta sozinho). */
  const runs=new Map<string,number[]>();
  const record=(key:string,ms:number)=>{
    const list=runs.get(key)??[];list.push(ms);runs.set(key,list);};
  for(let round=0;round<=rounds;round++){
    const at=pass(workspace,opts);
    const offs=timed.map(()=>pass(workspace,opts));
    if(round===0)continue;
    record('',at);timed.forEach((id,index)=>record(id,offs[index]));
  }
  const reference=spread(runs.get('')??[0]);
  const claimed=new Map<string,string>();
  const rows:ModuleCostRow[]=[];
  for(const module of catalogue){
    const packages=[...module.dependencies];
    const sharedWith:string[]=[];
    let raw=0,gz=0,own=0;
    for(const name of packages){
      const owner=claimed.get(name);
      if(owner){sharedWith.push(owner);continue;}
      const measured=opts.packageBytes?.(name)??null;
      if(!measured)continue;
      claimed.set(name,module.id);
      raw+=measured.raw;gz+=measured.gz;own++;
    }
    const bytes:PackageBytes|null=own?{raw,gz}:null;
    const on=gate.on.includes(module.id)||required.has(module.id);
    /* Desligar o módulo na seleção e medir o turno outra vez. Os módulos do catálogo ligam o
       renderizador e o núcleo não lê a seleção: o número sai igual, e é isso que ele mostra. */
    const offRuns=runs.get(module.id);
    const off=offRuns?spread(offRuns):null;
    const delta=off?round2(off.median-reference.median):null;
    const noise=off?round2(Math.max(0.05,reference.max-reference.min,off.max-off.min)):null;
    rows.push({id:module.id,title:module.title,kind:module.kind,availability:module.availability,
      on,required:required.has(module.id),packages,bytes,sharedWith,
      msPerTick:off?round2(off.median):null,deltaMs:delta,noiseMs:noise,
      withinNoise:delta!==null&&noise!==null&&Math.abs(delta)<=noise,
      note:off?(on?'ligado na seleção do projeto':'desligado na seleção do projeto')
        :'não cronometrado: o módulo não tem liga/desliga no jogo hoje'});
  }
  notes.push('os módulos do catálogo ligam o renderizador; o núcleo do jogo não lê a seleção — por isso o turno não muda ao desligar um');
  notes.push('o peso é das bibliotecas do módulo (pacote npm), não do pedaço do build do jogador (esse é o npm run peso)');
  return {ticks,repeats:Math.max(1,Math.round(opts.repeats??3)),msPerTick:round2(reference.median),
    min:round2(reference.min),max:round2(reference.max),modules:rows,notes};
}
