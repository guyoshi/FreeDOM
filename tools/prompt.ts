/** CLI do roteiro pedido → protótipo (C3): lê um pedido em português ou inglês, roda os 17 passos
 *  e (com --out) grava o jogo jogável que sai dele.
 *
 *  Uso: node tools/prompt.ts "<pedido>" [--out jogo.freedom.json] [--json]
 *  Saída: 0 feito, 2 uso errado, 3 o protótipo não fechou. O arquivo do --out é o mesmo que o
 *  play.html abre e que `freedom project validate` confere. */
import {writeFileSync} from 'node:fs';
import {PROTOTYPE_REQUEST_EN,PROTOTYPE_REQUEST_PT,prototypeFromPrompt} from '../packages/core/prompt-game.ts';
import type {PromptReport} from '../packages/core/prompt-game.ts';

const usage='Use: prompt "<pedido>" [--out jogo.freedom.json] [--json]\n'
  +'Exemplo (PT): '+PROTOTYPE_REQUEST_PT+'\n'
  +'Exemplo (EN): '+PROTOTYPE_REQUEST_EN;

const icon=(status:string)=>status==='done'?'ok':status==='reused'?'reaproveitado':status==='gap'?'LACUNA':'pulado';

/** O relatório em linhas, para ler no terminal. */
function human(report:PromptReport){
  return [
    ...report.steps.map(s=>`${String(s.n).padStart(2)}. ${s.title} — ${s.ms} ms (${icon(s.status)})${s.detail?': '+s.detail:''}`),
    `Feito em ${report.totalMs} ms — idioma ${report.request.language} — ${report.steps.length} passos — ${report.gaps.length} lacuna(s)`,
    report.gaps.length?'Lacunas: '+report.gaps.join(' · '):'Sem lacunas: o pedido caiu inteiro no que o motor faz.'
  ].join('\n');
}

export function run(args:string[]){
  const json=args.includes('--json');
  const outAt=args.indexOf('--out');
  const out=outAt>=0?args[outAt+1]:undefined;
  if(outAt>=0&&!out)return {exit:2,text:'--out espera o caminho do arquivo.'};
  const words=args.filter((a,i)=>a!=='--json'&&!(outAt>=0&&(i===outAt||i===outAt+1)));
  const request=words.join(' ').trim();
  if(!request)return {exit:2,text:usage};
  try{
    const report=prototypeFromPrompt(request);
    let text=json?JSON.stringify({ok:true,action:'prompt',...report},null,2):human(report);
    if(out){
      try{writeFileSync(out,JSON.stringify(report.workspace,null,2)+'\n',{flag:'wx'});}
      catch(e){return {exit:2,text:'Não deu para gravar: '+String(e instanceof Error?e.message:e)};}
      text+=`\nJogo gravado em ${out} — abra no play.html ou rode: freedom project validate ${out}`;
    }
    return {exit:0,text};
  }catch(e){return {exit:3,text:'O protótipo não fechou: '+String(e instanceof Error?e.message:e)};}
}

const invokedDirectly=process.argv[1]?.replace(/\\/g,'/').endsWith('tools/prompt.ts');
if(invokedDirectly){
  const result=run(process.argv.slice(2));
  console.log(result.text);
  process.exit(result.exit);
}
