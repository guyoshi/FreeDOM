/** Cenários em lote (Lote E, item E3): roda vários mundos (dias, sementes, dia de jogo diferentes) e
 *  **compara os estados** contra o primeiro, dizendo o que mudou e onde. Também serve para provar que
 *  dois cenários iguais dão o mesmo mundo: aí a diferença sai zero. Só lê e compara: não muda o jogo. */
import {runSimulation} from './sim-runner.ts';
import type {SimOptions,SimSummary} from './sim-runner.ts';
import {inspectView} from './sim-inspect.ts';
import type {InspectView} from './sim-inspect.ts';
import type {Project} from './model.ts';
import type {Rules} from './rules.ts';

export type BatchScenario=SimOptions&{name?:string};
export type StateChange={path:string;from:string;to:string};
export type StateDiff={changed:boolean;count:number;entries:StateChange[]};
export type BatchRow={name:string;hash:string;run:SimSummary;view:InspectView;
  /** Diferença contra a base; `null` na própria base. */
  diff:StateDiff|null;
  /** Nome de um cenário anterior com o mesmo hash (mesmo mundo), quando houver. */
  identicalTo?:string};
export type BatchResult={baseline:string;rows:BatchRow[]};

/** Caminhos que não entram na comparação por padrão: são medições de ritmo, não o mundo. */
export const DIFF_IGNORE=['progression.metrics'];

const short=(value:unknown):string=>{
  if(value===undefined)return '(nada)';
  const text=JSON.stringify(value)??String(value);
  return text.length>60?`${text.slice(0,57)}…`:text;};

/** Compara dois estados (o que `inspectState` devolve) e devolve o caminho de cada diferença.
 *  Listas são comparadas por posição; números, textos e booleanos, por valor. `maxEntries` limita o
 *  tamanho da lista, mas `count` diz quantas diferenças existem ao todo. */
export function diffStates(a:unknown,b:unknown,
    opts:{ignore?:readonly string[];maxEntries?:number}={}):StateDiff{
  const ignore=opts.ignore??[],maxEntries=opts.maxEntries??40;
  const entries:StateChange[]=[];
  let count=0;
  const skipped=(path:string)=>ignore.some(prefix=>
    path===prefix||path.startsWith(prefix+'.')||path.startsWith(prefix+'['));
  const walk=(x:unknown,y:unknown,path:string)=>{
    if(skipped(path)||x===y)return;
    const bothObjects=typeof x==='object'&&x!==null&&typeof y==='object'&&y!==null
      &&Array.isArray(x)===Array.isArray(y);
    if(!bothObjects){
      count++;
      if(entries.length<maxEntries)entries.push({path:path||'(raiz)',from:short(x),to:short(y)});
      return;}
    if(Array.isArray(x)&&Array.isArray(y)){
      const length=Math.max(x.length,y.length);
      for(let i=0;i<length;i++)walk(x[i],y[i],`${path}[${i}]`);
      return;}
    const from=x as Record<string,unknown>,to=y as Record<string,unknown>;
    const keys=[...new Set([...Object.keys(from),...Object.keys(to)])].sort();
    for(const key of keys)walk(from[key],to[key],path?`${path}.${key}`:key);
  };
  walk(a,b,'');
  return {changed:count>0,count,entries};
}

/** Roda todos os cenários e compara cada um com o primeiro (a base). */
export function runBatch(workspace:{project:Project;rules?:Rules},
    scenarios:readonly BatchScenario[],opts:{maxEntries?:number;ignore?:readonly string[]}={}):BatchResult{
  if(!scenarios.length)throw Error('Nenhum cenário no lote: diga pelo menos um (dias e semente).');
  const rows:BatchRow[]=[];
  let base:ReturnType<typeof runSimulation>|undefined,baseName='';
  const seen=new Map<string,string>();
  scenarios.forEach((scenario,index)=>{
    const name=scenario.name??`cenário ${index+1}`;
    const result=runSimulation(workspace,scenario);
    const row:BatchRow={name,hash:result.hash,run:result.run,
      view:inspectView(result.state,workspace.project),diff:null};
    if(!base){base=result;baseName=name;}
    else row.diff=diffStates(base.state,result.state,
      {ignore:opts.ignore??DIFF_IGNORE,...(opts.maxEntries!==undefined?{maxEntries:opts.maxEntries}:{})});
    const twin=seen.get(result.hash);
    if(twin)row.identicalTo=twin;else seen.set(result.hash,name);
    rows.push(row);
  });
  return {baseline:baseName,rows};
}
