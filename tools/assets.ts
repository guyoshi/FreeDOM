/** CLI de identidade visual e assets (C4).
 *
 *  Uso: node tools/assets.ts identity <projeto.freedom.json> [--json]
 *       node tools/assets.ts audit <projeto.freedom.json> [--json]
 *       node tools/assets.ts catalogue <projeto.freedom.json> [--json]
 *  Saída: 0 feito, 1 o audit achou referência quebrada, 2 uso errado, 3 arquivo inválido.
 *  `audit` acusa imagem duplicada, imagem/peça sem uso e referência quebrada; `identity` mostra o
 *  manifesto de identidade visual (declarado no projeto ou derivado); `catalogue` lista o que cada
 *  pacote guarda. */
import {readFileSync} from 'node:fs';
import {assetKb,auditAssets} from '../packages/core/asset-audit.ts';
import {identityProblems,visualIdentityOf} from '../packages/core/visual-identity.ts';
import type {Project} from '../packages/core/model.ts';

type Read={ok:true;project:Project;recipes?:unknown}|{ok:false;exit:number;text:string};

function load(path:string|undefined):Read{
  if(!path)return {ok:false,exit:2,text:'Escolha o projeto: npm run assets -- audit <projeto.freedom.json>'};
  let raw:string;
  try{raw=readFileSync(path,'utf8');}catch(e){return {ok:false,exit:3,text:'Não deu para ler '+path+': '+String(e instanceof Error?e.message:e)};}
  let data:unknown;
  try{data=JSON.parse(raw);}catch(e){return {ok:false,exit:3,text:path+' não é JSON válido: '+String(e instanceof Error?e.message:e)};}
  const ws=data as {project?:Project;recipes?:unknown};
  const project=ws.project??(data as Project);
  if(!project||typeof project!=='object'||!project.scene)
    return {ok:false,exit:3,text:path+' não parece um projeto do motor (sem `scene`).'};
  return {ok:true,project,recipes:ws.recipes};
}

const list=(issues:{asset:string;detail:string}[])=>issues.length?issues.map(i=>`  - ${i.asset}: ${i.detail}`).join('\n'):'  (nenhum)';

export function run(args:string[]){
  const [command,...rest]=args;
  const json=rest.includes('--json');
  const path=rest.find(a=>a!=='--json');
  if(!['identity','audit','catalogue'].includes(command??''))
    return {exit:2,text:'Use: assets identity <projeto> | assets audit <projeto> | assets catalogue <projeto> [--json]'};
  const loaded=load(path);
  if(!loaded.ok)return {exit:loaded.exit,text:loaded.text};
  const project=loaded.project;

  if(command==='identity'){
    const {declared,identity}=visualIdentityOf(project),problems=identityProblems(project);
    if(json)return {exit:0,text:JSON.stringify({declared,identity,problems},null,2)};
    const lines=[
      `Identidade visual de "${identity.name??project.title}" (${declared?'declarada no projeto':'derivada dos dados do projeto'}):`,
      `  estilo: ${identity.style??'—'}`,
      `  peça: ${identity.tileSize??'—'} px`,
      `  ícones: ${identity.icons??'—'}`,
      `  paleta: ${identity.palette?.length?identity.palette.map(c=>`${c.name} ${c.color}`).join(' · '):'—'}${identity.notes?'\n  nota: '+identity.notes:''}`,
      problems.length?'Problemas com o projeto:\n'+problems.map(p=>'  - '+p).join('\n'):'Problemas com o projeto: nenhum'
    ];
    return {exit:0,text:lines.join('\n')};
  }

  if(command==='audit'){
    const report=auditAssets(project,loaded.recipes),problems=identityProblems(project);
    const c=report.counts;
    if(json)return {exit:report.ok?0:1,text:JSON.stringify({...report,identityProblems:problems},null,2)};
    const lines=[
      `Assets de "${project.title}": ${c.packs} pacote(s), ${c.images} imagem(ns), ${c.props} peça(s), ${c.materials} material(is), ${c.items} item(ns), ${c.scenes} mapa(s)`,
      `  em uso: ${c.imagesUsed} de ${c.images} imagem(ns) · postas: ${c.propsPlaced} de ${c.props} peça(s)`,
      `Referências quebradas (${report.broken.length}):`,list(report.broken),
      `Imagens duplicadas (${report.duplicates.length}):`,list(report.duplicates),
      `Sem uso (${report.unused.length}):`,list(report.unused)
    ];
    if(problems.length)lines.push(`O manifesto de identidade sai do projeto (${problems.length}):`,...problems.map(p=>'  - '+p));
    return {exit:report.ok?0:1,text:lines.join('\n')};
  }

  if(command==='catalogue'){
    const report=auditAssets(project,loaded.recipes);
    const packs=project.packs??[];
    const placed=new Set<string>(),used=new Set<string>();
    for(const sc of [project.scene,...(project.maps??[])])for(const pp of sc.packProps??[])placed.add(`${pp.pack}:${pp.prop}`);
    for(const p of packs){for(const d of p.props)used.add(`${p.id}:${d.image}`);for(const m of p.materials)used.add(`${p.id}:${m.image}`);}
    const catalogue=packs.map(p=>({
      pack:p.id,tileSize:p.tileSize,
      images:p.images.map(i=>({id:i.id,kb:assetKb(i.src),used:used.has(`${p.id}:${i.id}`)})),
      props:p.props.map(d=>({id:d.id,image:d.image,placed:placed.has(`${p.id}:${d.id}`)})),
      materials:p.materials.map(m=>({id:m.id,image:m.image}))
    }));
    if(json)return {exit:0,text:JSON.stringify({catalogue,counts:report.counts},null,2)};
    const lines:string[]=[];
    for(const p of catalogue){
      lines.push(`Pacote ${p.pack} (peça ${p.tileSize} px): ${p.images.length} imagem(ns), ${p.props.length} peça(s), ${p.materials.length} material(is)`);
      for(const img of p.images)lines.push(`  imagem  ${img.id.padEnd(22)} ${String(img.kb).padStart(5)} KB  ${img.used?'usada':'SEM USO'}`);
      for(const d of p.props)lines.push(`  peça    ${d.id.padEnd(22)} imagem ${d.image.padEnd(18)} ${d.placed?'posta':'fora do mapa'}`);
    }
    return {exit:0,text:lines.join('\n')||'O projeto não tem pacotes de tileset.'};
  }

  return {exit:2,text:'Use: assets identity <projeto> | assets audit <projeto> | assets catalogue <projeto> [--json]'};
}

const invokedDirectly=process.argv[1]?.replace(/\\/g,'/').endsWith('tools/assets.ts');
if(invokedDirectly){
  const result=run(process.argv.slice(2));
  console.log(result.text);
  process.exit(result.exit);
}
