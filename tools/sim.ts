/** Simulação do jogo sem tela (Lote E, item E1): dá para rodar N dias de jogo com uma semente e ver
 *  o que o mundo virou — sem navegador, sem desenhar.
 *  Uso: npm run sim -- --days 30 [--seed 1] [--template farm] [--day-ms 60000] [--json]
 *  Mesma semente e mesma entrada dão o mesmo hash, em qualquer processo. */
import {newGame} from '../packages/core/new-game.ts';
import {runSimulation} from '../packages/core/sim-runner.ts';

export type SimCliResult={text:string;exit:number};

const templates=['blank','rpg','farm','adventure'] as const;
type TemplateId=typeof templates[number];

export function run(args:string[]):SimCliResult{
  const flag=(name:string)=>{const at=args.indexOf(name);return at<0?undefined:args[at+1];};
  const has=(name:string)=>args.includes(name);
  const days=Number(flag('--days')??'1'),seed=Number(flag('--seed')??'1');
  const tpl=(flag('--template')??'farm') as TemplateId;
  const dayMs=flag('--day-ms')===undefined?undefined:Number(flag('--day-ms'));
  if(!Number.isFinite(days)||days<0)return {text:'Dias inválidos: use --days 30',exit:1};
  if(!Number.isFinite(seed))return {text:'Semente inválida: use --seed 1',exit:1};
  if(!templates.includes(tpl))return {text:`Modelo desconhecido: ${tpl}. Use um destes: ${templates.join(', ')}`,exit:1};
  if(dayMs!==undefined&&(!Number.isFinite(dayMs)||dayMs<1000))return {text:'--day-ms precisa ser pelo menos 1000 (1 segundo de jogo)',exit:1};
  const workspace=newGame(tpl,'Simulação',24,16);
  const result=runSimulation(workspace,{days,seed,dayLengthMs:dayMs});
  const r=result.run;
  if(has('--json'))return {text:JSON.stringify({template:tpl,hash:result.hash,run:r}),exit:0};
  const coins=r.coins===null?'—':String(r.coins);
  const lines=[
    `Simulação sem tela — modelo ${tpl}, semente ${r.seed}, ${r.days} dia(s)${dayMs===undefined?'':`, dia de jogo de ${dayMs} ms`}`,
    `${r.days} dia(s): ${r.ticks} turnos em ${r.ms} ms — dia ${r.day}, hora ${r.hour.toFixed(2)}${r.weather?`, clima ${r.weather}`:''}${r.season?`, estação ${r.season}`:''}`,
    `Gente ${r.people} · tarefas ${r.tasks} · obras ${r.builds} · colheita ${r.crops} · animais ${r.animals} · moedas ${coins} · itens no armazém ${r.items}`,
    `hash ${result.hash}`,
    ...r.notes.map(n=>`nota: ${n}`)
  ];
  return {text:lines.join('\n'),exit:0};
}

const invokedDirectly=process.argv[1]?.replace(/\\/g,'/').endsWith('tools/sim.ts');
if(invokedDirectly){
  const result=run(process.argv.slice(2));
  console.log(result.text);
  process.exit(result.exit);
}
