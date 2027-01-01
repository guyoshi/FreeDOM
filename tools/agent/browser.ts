/** Onde está o Chromium do agente: reaproveita o navegador já instalado pelo Playwright
 *  (Python ou Node), sem baixar outro. FREEDOM_CHROMIUM manda; depois a pasta padrão
 *  do Playwright no sistema (ms-playwright), a versão mais nova primeiro. */
import {existsSync,readdirSync} from 'node:fs';
import {delimiter} from 'node:path';
import {homedir} from 'node:os';
import {join} from 'node:path';

export type ChromiumFound={path:string;source:string};

function playwrightCache(){
  const home=homedir();
  const dirs=[
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    process.platform==='win32'&&process.env.LOCALAPPDATA?join(process.env.LOCALAPPDATA,'ms-playwright'):undefined,
    process.platform==='darwin'?join(home,'Library','Caches','ms-playwright'):undefined,
    process.platform==='linux'?join(home,'.cache','ms-playwright'):undefined,
  ];
  return dirs.filter((d):d is string=>!!d&&existsSync(d));
}

function inside(folder:string):string|undefined{
  const tries=process.platform==='win32'
    ?['chrome-win64/chrome.exe','chrome-win/chrome.exe']
    :process.platform==='darwin'
      ?['chrome-mac/Chromium.app/Contents/MacOS/Chromium','chrome-mac-arm64/Chromium.app/Contents/MacOS/Chromium']
      :['chrome-linux/chrome','chrome-linux64/chrome'];
  for(const t of tries){
    const p=join(folder,...t.split('/'));
    if(existsSync(p))return p;
  }
  return undefined;
}

function systemBrowsers():ChromiumFound[]{
  const home=homedir(),found:ChromiumFound[]=[];
  const names=process.platform==='win32'?['chrome.exe','msedge.exe','brave.exe','chromium.exe']:['google-chrome','google-chrome-stable','chromium','chromium-browser','microsoft-edge','brave-browser','brave'];
  for(const dir of (process.env.PATH||'').split(delimiter).filter(Boolean))for(const name of names){const path=join(dir,name);if(existsSync(path))found.push({path,source:'PATH'});}
  const fixed=process.platform==='win32'?[
    ...['ProgramFiles','ProgramFiles(x86)','LOCALAPPDATA'].flatMap(k=>process.env[k]?[
      join(process.env[k]!,'Google','Chrome','Application','chrome.exe'),
      join(process.env[k]!,'Microsoft','Edge','Application','msedge.exe'),
      join(process.env[k]!,'BraveSoftware','Brave-Browser','Application','brave.exe'),
      join(process.env[k]!,'Chromium','Application','chrome.exe')]:[])]
    :process.platform==='darwin'?[
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge','/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
      join(home,'Applications','Google Chrome.app','Contents','MacOS','Google Chrome')]
    :['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser','/snap/bin/chromium','/usr/bin/microsoft-edge','/usr/bin/brave-browser'];
  for(const path of fixed)if(existsSync(path))found.push({path,source:'sistema'});
  return [...new Map(found.map(x=>[x.path,x])).values()];
}
export function findChromium(explicit?:string):ChromiumFound|undefined{
  const asked=explicit??process.env.FREEDOM_CHROMIUM;
  if(asked){
    if(existsSync(asked))return {path:asked,source:explicit?'--chromium':'FREEDOM_CHROMIUM'};
    return undefined;
  }
  for(const cache of playwrightCache()){
    let entries:string[]=[];
    try{entries=readdirSync(cache).filter(n=>n.startsWith('chromium-'));}catch{continue;}
    /* chromium_headless_shell vem no mesmo cache e tem outro formato; fica de fora. */
    entries.sort((a,b)=>b.localeCompare(a,undefined,{numeric:true}));
    for(const name of entries){
      const exe=inside(join(cache,name));
      if(exe)return {path:exe,source:join(cache,name)};
    }
  }
  return systemBrowsers()[0];
}
