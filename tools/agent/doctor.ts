/** doctor: o ambiente está pronto para o agente? Sempre devolve a lista de conferências
 *  (para humano e para --json). Nada aqui mexe em save, projeto ou configuração do sistema. */
import {existsSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {findChromium} from './browser.ts';
import {agentHome,sessionsDir} from './session.ts';
import {validateWorkspace} from '../../packages/core/authoring.ts';

export type Check={id:string;label:string;ok:boolean;detail:string};
export type DoctorReport={
  ok:boolean;
  code:'OK'|'NO_CHROMIUM'|'INVALID_PROJECT'|'NOT_READY';
  engineVersion:string;
  checks:Check[];
  environment:{node:string;platform:string;agentHome:string};
};

export const ROOT=join(import.meta.dirname,'..','..');

export function engineVersion():string{
  try{return JSON.parse(readFileSync(join(ROOT,'package.json'),'utf8')).version as string;}catch{return '?';}
}

export function softwareRenderer(renderer:string){
  return /swiftshader|llvmpipe|software|basic render|angle \(google/i.test(renderer);
}

/** Abre um Chromium escondido só o tempo de ler o renderizador (WebGL) e fecha. */
export async function probeRenderer(chromium:string):Promise<{renderer:string;software:boolean}>{
  const {chromium:pw}=await import('playwright-core');
  const args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'];
  if(process.platform==='linux')args.push('--no-sandbox');
  const browser=await pw.launch({headless:true,executablePath:chromium,args});
  try{
    const page=await browser.newPage();
    const renderer=await page.evaluate(()=>{
      const g=document.createElement('canvas').getContext('webgl');
      const info=g&&g.getExtension('WEBGL_debug_renderer_info');
      return info?String(g.getParameter(info.UNMASKED_RENDERER_WEBGL)):'?';
    });
    return {renderer,software:softwareRenderer(renderer)};
  }finally{await browser.close();}
}

export async function runDoctor(options:{project?:string;browser?:boolean;chromium?:string}={}):Promise<DoctorReport>{
  const checks:Check[]=[];
  const add=(id:string,label:string,ok:boolean,detail:string)=>checks.push({id,label,ok,detail});

  const node=process.versions.node;
  add('node','Node 24 ou superior',Number(node.split('.')[0])>=24,`v${node}`);

  add('vite','Vite instalado (servidor do jogo)',
    existsSync(join(ROOT,'node_modules','vite','bin','vite.js')),'node_modules/vite/bin/vite.js');

  let pwVersion='';
  try{pwVersion=String(createRequire(import.meta.url)('playwright-core/package.json').version);}catch{pwVersion='';}
  add('playwright','Playwright (Node) instalado',!!pwVersion,pwVersion||'instale com npm i -D playwright-core');

  const chromium=findChromium(options.chromium);
  add('chromium','Chromium disponível',!!chromium,chromium?`${chromium.path} (${chromium.source})`:'rode python -m playwright install chromium ou aponte FREEDOM_CHROMIUM');

  const dir=sessionsDir();
  let writeOk=false,writeDetail=dir;
  try{
    writeFileSync(join(tmpdir(),'freedom-doctor-probe'),'ok','utf8');
    rmSync(join(tmpdir(),'freedom-doctor-probe'),{force:true});
    mkdirSync(dir,{recursive:true});
    writeFileSync(join(dir,'.probe'),'ok','utf8');
    rmSync(join(dir,'.probe'),{force:true});
    writeOk=true;
  }catch(e){writeDetail=String(e);}
  add('write','Pode gravar sessões e arquivos de saída',writeOk,writeDetail);

  let projectOk=true;
  if(options.project){
    const abs=join(ROOT,options.project);
    if(!existsSync(abs)){projectOk=false;add('project','Projeto abre e valida',false,`não encontrado: ${options.project}`);}
    else{
      try{
        const w=validateWorkspace(JSON.parse(readFileSync(abs,'utf8')));
        add('project','Projeto abre e valida',true,`${w.project.id} — ${w.project.title} (${w.project.scene.width}x${w.project.scene.height})`);
      }catch(e){projectOk=false;add('project','Projeto abre e valida',false,String(e).slice(0,200));}
    }
  }

  if(options.browser!==false&&chromium&&pwVersion){
    try{
      const {renderer,software}=await probeRenderer(chromium.path);
      add('renderer','Leitura do WebGL (renderizador)',true,`${renderer}${software?' — desenho por software':''}`);
    }catch(e){add('renderer','Leitura do WebGL (renderizador)',false,String(e).slice(0,200));}
  }else if(options.browser===false){
    add('renderer','Leitura do WebGL (renderizador)',true,'pulada (--no-browser)');
  }

  const chromiumOk=!!chromium;
  const ok=checks.every(c=>c.ok);
  const code:DoctorReport['code']=ok?'OK':!chromiumOk?'NO_CHROMIUM':!projectOk?'INVALID_PROJECT':'NOT_READY';
  return {
    ok,code,engineVersion:engineVersion(),checks,
    environment:{node:`v${node}`,platform:`${process.platform}-${process.arch}`,agentHome:agentHome()},
  };
}
