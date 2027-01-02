/** CLI do benchmark de criação (Lote F, item F3): as tarefas originais e repetíveis de fabricar
 *  um jogo, cada uma com o seu número — tempo, tamanho do que saiu, código novo, peças
 *  reaproveitadas, erros e se o resultado fecha.
 *
 *  Uso: npm run bench [--repeat N] [--task id[,id]] [--out arquivo.json] [--json]
 *  Sai: 0 tudo fechou, 1 alguma tarefa não fechou, 2 uso errado.
 *  Com --out, salva o JSON e recusa nome que já existe (medição não se sobrescreve). */
import {writeFileSync} from 'node:fs';
import {benchLines,creationTasks,runCreationBench} from '../packages/core/creation-bench.ts';

export type BenchCliResult={text:string;exit:number};

const usage='Use: bench [--repeat N] [--task id[,id]] [--out arquivo.json] [--json]\n'
  +'Tarefas: '+creationTasks().map(t=>t.id).join(', ');

export function run(args:string[]):BenchCliResult{
  const json=args.includes('--json');
  const flag=(name:string)=>{const at=args.indexOf(name);return at<0?undefined:args[at+1];};
  if(args.includes('--repeat')&&flag('--repeat')===undefined)return {text:'--repeat espera um número (2 a 20).\n'+usage,exit:2};
  if(args.includes('--task')&&flag('--task')===undefined)return {text:'--task espera um ou mais ids.\n'+usage,exit:2};
  if(args.includes('--out')&&flag('--out')===undefined)return {text:'--out espera o caminho do arquivo.\n'+usage,exit:2};
  const repeat=flag('--repeat')===undefined?undefined:Number(flag('--repeat'));
  if(repeat!==undefined&&!Number.isFinite(repeat))return {text:'--repeat precisa ser um número.\n'+usage,exit:2};
  const ids=flag('--task')?.split(',').map(s=>s.trim()).filter(Boolean);
  const known=creationTasks().map(t=>t.id);
  const unknown=ids?.filter(id=>!known.includes(id))??[];
  if(unknown.length)return {text:`Tarefa desconhecida: ${unknown.join(', ')}.\n`+usage,exit:2};
  const bench=runCreationBench({repeat,ids});
  const out=flag('--out');
  if(out){
    try{writeFileSync(out,JSON.stringify(bench,null,2)+'\n',{flag:'wx'});}
    catch(e){return {text:'Não deu para gravar: '+String(e instanceof Error?e.message:e),exit:2};}
  }
  const ok=bench.results.every(r=>r.ok);
  if(json)return {text:JSON.stringify(bench,null,2),exit:ok?0:1};
  const lines=benchLines(bench);
  if(out)lines.push('',`Medição gravada em ${out}`);
  return {text:lines.join('\n'),exit:ok?0:1};
}

const invokedDirectly=process.argv[1]?.replace(/\\/g,'/').endsWith('tools/bench.ts');
if(invokedDirectly){
  const result=run(process.argv.slice(2));
  console.log(result.text);
  process.exit(result.exit);
}
