/** Custo por módulo (Lote E, item E4): quanto pesa cada módulo do catálogo (bibliotecas que ele
 *  traz) e quanto custa o turno do núcleo com ele ligado e desligado.
 *  Uso: npm run cost -- [--template farm|--project jogo.freedom.json] [--ticks 120] [--repeats 1]
 *       [--measure audio,lighting,particles,filters,camera] [--json]
 *  Só mede: não muda o jogo. */
import {existsSync,readFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {newGame} from '../packages/core/new-game.ts';
import {moduleCosts} from '../packages/core/module-cost.ts';
import type {PackageBytes} from '../packages/core/module-cost.ts';
import {wiringAll} from '../packages/runtime-phaser/module-wiring.ts';
import type {Project} from '../packages/core/model.ts';
import type {Rules} from '../packages/core/rules.ts';
import {loadProject} from './agent/knowledge.ts';

export type CostCliResult={text:string;exit:number};

const templates=['blank','rpg','farm','adventure'] as const;
type TemplateId=typeof templates[number];

/** Tamanho do arquivo de entrada do pacote (o que o build puxa primeiro), bruto e gzip. */
function packageBytes(root:string,name:string):PackageBytes|null{
  const dir=join(root,'node_modules',...name.split('/'));
  const manifest=join(dir,'package.json');
  if(!existsSync(manifest))return null;
  try{
    const info=JSON.parse(readFileSync(manifest,'utf8')) as {module?:string;main?:string;browser?:string};
    const entry=[info.module,info.main,info.browser].find(x=>typeof x==='string');
    if(entry){
      const file=join(dir,entry);
      if(existsSync(file)&&statSync(file).isFile()){
        const data=readFileSync(file);
        /* Entrada pequena (< 4 KB) costuma ser só um re-export: nesse caso soma o que está na
           pasta do pacote, senão o peso sairia como se a biblioteca fosse vazia. */
        if(data.length>=4096)return {raw:data.length,gz:gzipSync(data).length};}
    }
    /* Sem entrada declarada: soma os .js/.mjs da pasta (sem mapas), com teto de arquivos. */
    let raw=0,gz=0,files=0;
    for(const file of readdirSync(dir)){
      if(!/\.(js|mjs|cjs)$/.test(file)||files>=40)continue;
      const data=readFileSync(join(dir,file));
      raw+=data.length;gz+=gzipSync(data).length;files++;
    }
    return files?{raw,gz}:null;
  }catch{return null;}
}

const kb=(n:number)=>`${(n/1024).toFixed(0)} KB`;

export function run(args:string[]):CostCliResult{
  const flag=(name:string)=>{const at=args.indexOf(name);return at<0?undefined:args[at+1];};
  const has=(name:string)=>args.includes(name);
  const tpl=(flag('--template')??'farm') as TemplateId;
  const projectFile=flag('--project');
  const ticks=Number(flag('--ticks')??'120'),repeats=Number(flag('--repeats')??'1');
  if(!Number.isFinite(ticks)||ticks<1)return {text:'Turnos inválidos: use --ticks 120',exit:1};
  if(!Number.isFinite(repeats)||repeats<1)return {text:'Repetições inválidas: use --repeats 1',exit:1};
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
    workspace=newGame(tpl,'Custo',24,16);label=`modelo ${tpl}`;
  }
  const measureArg=flag('--measure');
  const measure=measureArg===undefined?Object.keys(wiringAll):measureArg.split(',').map(s=>s.trim()).filter(Boolean);
  const report=moduleCosts(workspace,{ticks,repeats,measure,
    packageBytes:(name)=>packageBytes(process.cwd(),name)});
  if(has('--json'))return {text:JSON.stringify({source:projectFile??tpl,...report}),exit:0};
  const out=[`Custo por módulo — ${label} · ${report.ticks} turno(s) × ${report.repeats} medida(s)`,
    `Núcleo: ${report.msPerTick} ms por turno (mediana; mínimo ${report.min}, máximo ${report.max})`,
    `Módulos (${report.modules.length}):`];
  for(const m of report.modules){
    const weight=m.bytes?`${kb(m.bytes.raw)} (gzip ${kb(m.bytes.gz)})`
      :(m.sharedWith.length?`dividido com ${m.sharedWith.join(', ')}`:'sem pacote instalado');
    const turn=m.msPerTick===null?'turno não cronometrado'
      :`turno ${m.msPerTick} ms · delta ${m.deltaMs}${m.withinNoise?` (dentro do ruído ±${m.noiseMs})`:''}`;
    out.push(`  ${m.id.padEnd(11)} ${(m.on?'ligado ':'desligado')}${m.required?' (obrigatório)':''} · `+
      `${m.packages.join('+')||'—'} · ${weight} · ${turn}`);
  }
  for(const n of report.notes)out.push(`nota: ${n}`);
  return {text:out.join('\n'),exit:0};
}

const invokedDirectly=process.argv[1]?.replace(/\\/g,'/').endsWith('tools/cost.ts');
if(invokedDirectly){
  const result=run(process.argv.slice(2));
  console.log(result.text);
  process.exit(result.exit);
}
