/** Onde está o Chromium do agente: reaproveita o navegador já instalado pelo Playwright
 *  (Python ou Node), sem baixar outro. FREEDOM_CHROMIUM manda; depois a pasta padrão
 *  do Playwright no sistema (ms-playwright), a versão mais nova primeiro. */
import {existsSync,readdirSync} from 'node:fs';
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
  return undefined;
}
