/** Balanceamento do jogo sem abrir o jogo (Lote E, item E2): roda N dias de jogo com uma semente e
 *  mostra quando cada coisa destravou, como as moedas andaram e onde o jogo travou.
 *  Uso: npm run balance -- --days 30 [--seed 1] [--template farm] [--project jogo.freedom.json]
 *       [--day-ms 60000] [--seeds 1,2,3] [--json]
 *  Mesma semente e mesma entrada dão o mesmo relatório. */
import {newGame} from '../packages/core/new-game.ts';
import {runBalance} from '../packages/core/sim-balance.ts';
import type {BalanceReport} from '../packages/core/sim-balance.ts';
import type {Project} from '../packages/core/model.ts';
import type {Rules} from '../packages/core/rules.ts';
import {loadProject} from './agent/knowledge.ts';

export type BalanceCliResult={text:string;exit:number};

const templates=['blank','rpg','farm','adventure'] as const;
type TemplateId=typeof templates[number];

const pct=(n:number)=>String(n).replace('.',',');

export function run(args:string[]):BalanceCliResult{
  const flag=(name:string)=>{const at=args.indexOf(name);return at<0?undefined:args[at+1];};
  const has=(name:string)=>args.includes(name);
  const days=Number(flag('--days')??'1'),seed=Number(flag('--seed')??'1');
  const tpl=(flag('--template')??'farm') as TemplateId;
  const projectFile=flag('--project');
  const dayMs=flag('--day-ms')===undefined?undefined:Number(flag('--day-ms'));
  const seedsArg=flag('--seeds');
  if(!Number.isFinite(days)||days<0)return {text:'Dias inválidos: use --days 30',exit:1};
  if(!Number.isFinite(seed))return {text:'Semente inválida: use --seed 1',exit:1};
  if(dayMs!==undefined&&(!Number.isFinite(dayMs)||dayMs<1000))
    return {text:'--day-ms precisa ser pelo menos 1000 (1 segundo de jogo)',exit:1};
  let workspace:{project:Project;rules?:Rules},label:string;
  if(projectFile){
    const loaded=loadProject(projectFile);
    if(!loaded.workspace)
      return {text:`Esse arquivo é só o projeto (sem as regras): use o arquivo do jogo que o Studio abre — ${projectFile}`,exit:1};
    workspace=loaded.workspace as unknown as {project:Project;rules:Rules};
    label=`projeto ${projectFile}`;
  }else{
    if(!templates.includes(tpl))
      return {text:`Modelo desconhecido: ${tpl}. Use um destes: ${templates.join(', ')}`,exit:1};
    workspace=newGame(tpl,'Balanceamento',24,16);label=`modelo ${tpl}`;
  }
  const seeds=seedsArg===undefined?[seed]:seedsArg.split(',').map(s=>Number(s.trim()));
  if(!seeds.length||seeds.some(s=>!Number.isFinite(s)))
    return {text:'Sementes inválidas: use --seeds 1,2,3',exit:1};
  const reports:BalanceReport[]=[];
  for(const s of seeds)reports.push(runBalance(workspace,{days,seed:s,dayLengthMs:dayMs}));
  if(has('--json'))
    return {text:JSON.stringify({source:projectFile??tpl,reports}),exit:0};
  const out:string[]=[];
  out.push(`Balanceamento — ${label}, ${reports.length>1?`sementes ${seeds.join(', ')}`:`semente ${seed}`}, `+
    `${days} dia(s)${dayMs===undefined?'':`, dia de jogo de ${dayMs} ms`}`);
  for(const r of reports)out.push(...textOf(r,reports.length>1));
  return {text:out.join('\n'),exit:0};
}

function textOf(r:BalanceReport,multi:boolean):string[]{
  const head=multi?`— semente ${r.seed} —`:null;
  const out:string[]=[];
  if(head)out.push(head);
  out.push(`${r.days} dia(s) em ${r.ticks} turnos (${r.ms} ms) · ${pct(r.activeMinutes)} min de jogo ativo`);
  out.push(`Tempo até desbloqueio (${r.unlocks.length}):`);
  for(const u of r.unlocks.slice(0,20))
    out.push(`  dia ${u.day} · ${pct(u.minutes)} min · ${u.kind} ${u.id}${u.label?` "${u.label}"`:''}`);
  if(!r.unlocks.length)out.push('  nada destravou no período');
  if(r.unlocks.length>20)out.push(`  … e mais ${r.unlocks.length-20}`);
  const c=r.coins;
  if(!c.measured)out.push(`Moedas: ${c.note??'sem economia neste projeto'}`);
  else out.push(`Moedas: ${c.start} → ${c.end} (saldo ${c.net}) · ${c.earnDays} dia(s) com entrada`+
    `${c.bestDay?` · melhor dia ${c.bestDay.day} (+${c.bestDay.delta})`:''}`+
    `${c.firstCoinDay!==null?` · primeira moeda no dia ${c.firstCoinDay}`:''}`);
  out.push(`Gargalo: ${r.bottleneck.kind} — ${r.bottleneck.detail}`);
  out.push(`Leitura: ${r.reading}`);
  for(const f of r.flags)out.push(`aviso (${f.level}) ${f.kind}: ${f.detail}`);
  for(const n of r.notes)out.push(`nota: ${n}`);
  out.push(`hash ${r.hash}`);
  return out;
}

const invokedDirectly=process.argv[1]?.replace(/\\/g,'/').endsWith('tools/balance.ts');
if(invokedDirectly){
  const result=run(process.argv.slice(2));
  console.log(result.text);
  process.exit(result.exit);
}
