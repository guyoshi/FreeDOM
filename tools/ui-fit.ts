/** "Cabe na tela?" (Lote D, item D4) em linha de comando: mede as telas do jogo em 1280×720,
 *  1920×1080 e 2560×1440 pela mesma conta do Studio (`core/ui-fit.ts`).
 *
 *  Uso: node tools/ui-fit.ts <arquivo.freedom.json | project.json> [--bars N] [--json]
 *  Sai: 0 todas as telas cabem, 1 alguma não cabe, 2 uso errado, 3 arquivo inválido. */
import {readFileSync} from 'node:fs';
import {validateWorkspace} from '../packages/core/authoring.ts';
import {validateProject} from '../packages/core/model.ts';
import {uiOf} from '../packages/core/ui.ts';
import {fitLines,fitUi,fitsAll,viewports} from '../packages/core/ui-fit.ts';

export type Result={exit:number;text:string};
const msg=(e:unknown)=>String(e instanceof Error?e.message:e);
const usage='Use: ui-fit <arquivo> [--bars N] [--json]';

export function run(argv:string[]):Result{
  const json=argv.includes('--json');
  let args=argv.filter(a=>a!=='--json');
  let bars:number|undefined;
  const at=args.indexOf('--bars');
  if(at>=0){
    const value=args[at+1];
    args=[...args.slice(0,at),...args.slice(at+2)];
    const n=Number(value);
    if(!Number.isFinite(n))return {exit:2,text:'--bars precisa ser um número\n'+usage};
    bars=Math.max(1,Math.round(n));
  }
  const [path]=args;
  if(!path)return {exit:2,text:usage};
  let raw:unknown;
  try{raw=JSON.parse(readFileSync(path,'utf8'));}catch(e){return {exit:3,text:'Não deu para ler '+path+': '+msg(e)};}
  let project:Parameters<typeof uiOf>[0];
  let ruleCount=3;
  try{
    const ws=raw as {project?:unknown;rules?:{attributes?:unknown[]}};
    if(ws&&typeof ws==='object'&&ws.project){
      const checked=validateWorkspace(JSON.parse(JSON.stringify(raw)));
      project=checked.project;ruleCount=checked.rules.attributes.length||3;
    }else{
      validateProject(raw);project=raw as Parameters<typeof uiOf>[0];
      ruleCount=((raw as {rules?:{attributes?:unknown[]}}).rules?.attributes?.length)||3;
    }
  }catch(e){return {exit:3,text:'Arquivo inválido: '+msg(e)};}
  const ui=uiOf(project);
  const fits=fitUi(ui,{bars:bars??Math.max(1,ruleCount),borderWidth:ui.theme.borderWidth});
  const ok=fitsAll(fits);
  if(json)return {exit:ok?0:1,text:JSON.stringify({ok,viewports:viewports.map(v=>v.id),screens:ui.screens.map(s=>s.id),fits},null,2)};
  const lines=fitLines(fits).map(l=>l.replace(/(\d+)x(\d+)/g,'$1×$2'));
  return {exit:ok?0:1,text:(ok?'Tudo cabe.':'Algo não cabe.')+` ${ui.screens.length} tela(s) × ${viewports.length} tamanho(s):\n`+lines.join('\n')};
}

const invokedDirectly=process.argv[1]?.replace(/\\/g,'/').endsWith('tools/ui-fit.ts');
if(invokedDirectly){
  const result=run(process.argv.slice(2));
  console.log(result.text);
  process.exit(result.exit);
}
