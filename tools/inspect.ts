/** Inspeção do jogo e cenários em lote (Lote E, item E3): ler o que o mundo virou (gente, mochila,
 *  armazém, moedas, obras, colheita, animais, marcos) e comparar vários mundos de uma vez.
 *  Uso: npm run inspect -- --days 5 [--seed 1] [--template farm] [--project jogo.freedom.json]
 *         npm run inspect -- --batch cenarios.json [--template farm|--project ...] [--json]
 *  Só lê: nada aqui muda o jogo. */
import {readFileSync} from 'node:fs';
import {newGame} from '../packages/core/new-game.ts';
import {runSimulation} from '../packages/core/sim-runner.ts';
import {inspectView,inspectText} from '../packages/core/sim-inspect.ts';
import {runBatch} from '../packages/core/sim-batch.ts';
import type {BatchScenario} from '../packages/core/sim-batch.ts';
import type {Project} from '../packages/core/model.ts';
import type {Rules} from '../packages/core/rules.ts';
import {loadProject} from './agent/knowledge.ts';

export type InspectCliResult={text:string;exit:number};

const templates=['blank','rpg','farm','adventure'] as const;
type TemplateId=typeof templates[number];

export function run(args:string[]):InspectCliResult{
  const flag=(name:string)=>{const at=args.indexOf(name);return at<0?undefined:args[at+1];};
  const has=(name:string)=>args.includes(name);
  const tpl=(flag('--template')??'farm') as TemplateId;
  const projectFile=flag('--project');
  const dayMs=flag('--day-ms')===undefined?undefined:Number(flag('--day-ms'));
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
    workspace=newGame(tpl,'Inspeção',24,16);label=`modelo ${tpl}`;
  }
  const batchFile=flag('--batch');
  if(batchFile)return batch(batchFile,workspace,label,has('--json'),dayMs);
  const days=Number(flag('--days')??'1'),seed=Number(flag('--seed')??'1');
  if(!Number.isFinite(days)||days<0)return {text:'Dias inválidos: use --days 5',exit:1};
  if(!Number.isFinite(seed))return {text:'Semente inválida: use --seed 1',exit:1};
  const result=runSimulation(workspace,{days,seed,dayLengthMs:dayMs});
  const view=inspectView(result.state,workspace.project);
  if(has('--json'))
    return {text:JSON.stringify({source:projectFile??tpl,hash:result.hash,run:result.run,view}),exit:0};
  const text=[`Inspeção sem tela — ${label}, semente ${seed}`,`${inspectText(view)}`,`hash ${result.hash}`,
    ...result.run.notes.map(n=>`nota: ${n}`)].join('\n');
  return {text,exit:0};
}

function batch(file:string,workspace:{project:Project;rules?:Rules},label:string,json:boolean,
    dayMs:number|undefined):InspectCliResult{
  let raw:unknown;
  try{raw=JSON.parse(readFileSync(file,'utf8'));}
  catch(error){return {text:`Não consegui ler o lote ${file}: ${error instanceof Error?error.message:String(error)}`,exit:1};}
  const list=Array.isArray(raw)?raw:(raw&&typeof raw==='object'&&Array.isArray((raw as {scenarios?:unknown}).scenarios)
    ?(raw as {scenarios:unknown[]}).scenarios:null);
  if(!list||!list.length)
    return {text:`O lote ${file} precisa de "scenarios": uma lista de {name?, days, seed?, dayLengthMs?}`,exit:1};
  const scenarios:BatchScenario[]=[];
  for(const [index,entry] of list.entries()){
    if(!entry||typeof entry!=='object')
      return {text:`Cenário ${index+1} inválido: use {"days":3,"seed":1}`,exit:1};
    const e=entry as {name?:unknown;days?:unknown;seed?:unknown;dayLengthMs?:unknown};
    const days=Number(e.days);
    if(!Number.isFinite(days)||days<0)
      return {text:`Cenário ${index+1} sem dias válidos: use {"days":3,"seed":1}`,exit:1};
    const seed=e.seed===undefined?undefined:Number(e.seed);
    if(seed!==undefined&&!Number.isFinite(seed))
      return {text:`Cenário ${index+1} com semente inválida`,exit:1};
    const length=e.dayLengthMs===undefined?dayMs:Number(e.dayLengthMs);
    if(length!==undefined&&(!Number.isFinite(length)||length<1000))
      return {text:`Cenário ${index+1}: dayLengthMs precisa ser pelo menos 1000`,exit:1};
    scenarios.push({...(typeof e.name==='string'?{name:e.name}:{}),days,
      ...(seed!==undefined?{seed}:{}),...(length!==undefined?{dayLengthMs:length}:{})});
  }
  const result=runBatch(workspace,scenarios);
  if(json)return {text:JSON.stringify({source:label,baseline:result.baseline,rows:result.rows}),exit:0};
  const out=[`Cenários em lote — ${label} — base: "${result.baseline}"`];
  for(const row of result.rows){
    const r=row.run;
    out.push(`  "${row.name}" · ${r.days} dia(s), ${r.ticks} turnos · hash ${row.hash} · gente ${r.people}`+
      ` · tarefas ${r.tasks} · obras ${r.builds} · moedas ${r.coins===null?'—':r.coins}`);
    if(!row.diff)out.push('    (base)');
    else if(!row.diff.changed)out.push(`    igual à base${row.identicalTo?` (mesmo mundo de "${row.identicalTo}")`:''}`);
    else{
      out.push(`    ${row.diff.count} diferença(s) contra a base${row.identicalTo?` · mesmo mundo de "${row.identicalTo}"`:''}:`);
      for(const e of row.diff.entries.slice(0,8))out.push(`      ${e.path}: ${e.from} → ${e.to}`);
      if(row.diff.count>8)out.push(`      … e mais ${row.diff.count-8}`);
    }
  }
  return {text:out.join('\n'),exit:0};
}

const invokedDirectly=process.argv[1]?.replace(/\\/g,'/').endsWith('tools/inspect.ts');
if(invokedDirectly){
  const result=run(process.argv.slice(2));
  console.log(result.text);
  process.exit(result.exit);
}
