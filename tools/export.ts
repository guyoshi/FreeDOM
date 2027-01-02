/** Exportar jogo independente (Lote F, item F1): monta uma pasta que abre o jogo no navegador
 *  **sem o Studio, sem conta e sem chave de IA** — a página do jogador, os pedaços do motor que ela
 *  pede, a mídia deste jogo, o jogo em si e um servidorzinho estático em Node.
 *  Uso: npm run export -- --project Projects/<jogo>/<jogo>.freedom.json [--out <pasta>]
 *       [--root <pasta do motor>] [--build] [--no-media] [--json]
 *  Lê o build (`npm run build`); com `--build` ele roda antes. */
import {cpSync,existsSync,mkdirSync,readFileSync,readdirSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {execSync} from 'node:child_process';
import {EXPORT_NAMES,assetImports,assetsFromHtml,exportPlan,readme,rootFilesFromHtml} from '../packages/core/export-game.ts';

export type ExportCliResult={text:string;exit:number};
export type ExportSummary={out:string;projectId:string;title:string;assets:string[];
  playerBytes:number;mediaBytes:number;gameBytes:number;studioIncluded:boolean;notes:string[]};

const mb=(n:number)=>(n/1048576).toFixed(1).replace('.',',')+' MB';
const sizeOf=(path:string):number=>{
  if(!existsSync(path))return 0;
  const info=statSync(path);
  if(info.isFile())return info.size;
  let total=0;
  for(const entry of readdirSync(path))total+=sizeOf(join(path,entry));
  return total;
};

/** Fecha a conta do que o jogador baixa: o que a página pede e o que esses arquivos importam. */
export function playerAssets(dist:string,playHtml:string):{assets:string[];missing:string[]}{
  const pending=[...assetsFromHtml(playHtml)],seen=new Set<string>(),missing:string[]=[];
  while(pending.length){
    const asset=pending.shift()!;
    if(seen.has(asset))continue;
    seen.add(asset);
    const file=join(dist,asset);
    if(!existsSync(file)){missing.push(asset);continue;}
    if(!/\.(js|mjs)$/.test(asset))continue;
    for(const next of assetImports(readFileSync(file,'utf8')))
      if(!seen.has(next))pending.push(next);
  }
  return {assets:[...seen].sort(),missing};
}

export function run(args:string[]):ExportCliResult{
  const flag=(name:string)=>{const at=args.indexOf(name);return at<0?undefined:args[at+1];};
  const has=(name:string)=>args.includes(name);
  const root=resolve(flag('--root')??process.cwd());
  const projectFile=flag('--project');
  if(!projectFile)return {text:'Diga o jogo: npm run export -- --project Projects/<jogo>/<jogo>.freedom.json',exit:1};
  const projectPath=resolve(root,projectFile);
  if(!existsSync(projectPath))return {text:`Projeto não encontrado: ${projectFile}`,exit:1};
  let workspace:unknown;
  try{workspace=JSON.parse(readFileSync(projectPath,'utf8'));}
  catch(error){return {text:`Projeto com JSON inválido: ${error instanceof Error?error.message:String(error)}`,exit:1};}
  const doc=workspace as {project?:{id?:string;title?:string};rules?:unknown};
  if(!doc.project?.id||!doc.rules)
    return {text:`Esse arquivo não é um jogo completo (precisa de project e rules): ${projectFile}`,exit:1};
  const dist=join(root,'dist');
  if(has('--build')){
    try{execSync('npm run build',{cwd:root,stdio:'ignore'});}
    catch(error){return {text:`O build falhou: ${error instanceof Error?error.message:String(error)}`,exit:1};}
  }
  const playHtmlPath=join(dist,'play.html');
  if(!existsSync(playHtmlPath))
    return {text:'Sem dist/play.html: rode `npm run build` antes (ou use --build).',exit:1};
  const playHtml=readFileSync(playHtmlPath,'utf8');
  const {assets,missing}=playerAssets(dist,playHtml);
  const rootFiles=rootFilesFromHtml(playHtml).filter(f=>existsSync(join(dist,f)));
  const out=resolve(root,flag('--out')??join('jogo-exportado',doc.project.id));
  const mediaIn=join(root,'Projects',doc.project.id,'media');
  const withMedia=!has('--no-media')&&existsSync(mediaIn);
  const title=doc.project.title??doc.project.id;
  const plan=exportPlan({title,playHtml,assets,rootFiles,hasMedia:withMedia});
  /* Pasta nova a cada exportação: nada de sobra da anterior (menos surpresa para quem abre). */
  rmSync(out,{recursive:true,force:true});
  mkdirSync(out,{recursive:true});
  for(const asset of assets){
    const from=join(dist,asset);
    if(!existsSync(from))continue;
    mkdirSync(join(out,'assets'),{recursive:true});
    cpSync(from,join(out,asset));
  }
  for(const file of rootFiles){
    const from=join(dist,file);
    if(!existsSync(from))continue;
    mkdirSync(join(out,file,'..'),{recursive:true});
    cpSync(from,join(out,file));
  }
  /* Sons, arte e marca do motor (o que todo jogo usa); a mídia dos outros jogos fica fora. */
  for(const shared of ['audio','art','brand'])
    if(existsSync(join(dist,shared)))cpSync(join(dist,shared),join(out,shared),{recursive:true});
  if(withMedia)cpSync(mediaIn,join(out,'media',doc.project.id),{recursive:true});
  else mkdirSync(join(out,'media'),{recursive:true});
  writeFileSync(join(out,EXPORT_NAMES.page),plan.html);
  writeFileSync(join(out,EXPORT_NAMES.game),JSON.stringify(workspace));
  writeFileSync(join(out,EXPORT_NAMES.server),plan.server);
  writeFileSync(join(out,EXPORT_NAMES.bat),plan.bat);
  writeFileSync(join(out,EXPORT_NAMES.sh),plan.sh);
  const playerBytes=['assets','audio','art','brand'].reduce((n,dir)=>n+sizeOf(join(out,dir)),0);
  const mediaBytes=withMedia?sizeOf(join(out,'media')):0;
  const gameBytes=sizeOf(join(out,EXPORT_NAMES.game));
  writeFileSync(join(out,EXPORT_NAMES.readme),readme(title,{gameBytes,mediaBytes,playerBytes}));
  const studioIncluded=assets.some(a=>a.startsWith('assets/main-'));
  const notes=[...plan.notes];
  if(missing.length)notes.push(`faltaram no build: ${missing.join(', ')}`);
  if(studioIncluded)notes.push('o pedaço do Studio entrou junto do jogador (main-*.js): o pacote ficou maior');
  const summary:ExportSummary={out,projectId:doc.project.id,title,assets,
    playerBytes,mediaBytes,gameBytes,studioIncluded,notes};
  if(has('--json'))return {text:JSON.stringify(summary),exit:0};
  return {text:[`Jogo exportado — ${summary.title} (${summary.projectId})`,
    `Pasta: ${out}`,
    `Motor (assets + sons + arte): ${mb(playerBytes)} · mídia do jogo: ${mb(mediaBytes)} · jogo: ${mb(gameBytes)}`,
    `Arquivos do jogador (${assets.length}): ${assets.map(a=>a.replace('assets/','')).join(', ')}`,
    studioIncluded?'ATENÇÃO: o Studio entrou no pacote (main-*.js)':'Sem Studio: o pacote não leva a tela de edição',
    `Abra: duplo clique em ${EXPORT_NAMES.bat} (ou node ${EXPORT_NAMES.server})`,
    ...notes.map(n=>`nota: ${n}`)].join('\n'),exit:0};
}

const invokedDirectly=process.argv[1]?.replace(/\\/g,'/').endsWith('tools/export.ts');
if(invokedDirectly){
  const result=run(process.argv.slice(2));
  console.log(result.text);
  process.exit(result.exit);
}
