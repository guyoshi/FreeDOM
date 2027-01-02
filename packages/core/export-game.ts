/** Exportar jogo independente (Lote F, item F1): as peças puras de uma pasta que abre o jogo sem o
 *  Studio, sem conta e sem chave de IA. Aqui ficam as contas e os textos (página, servidorzinho
 *  estático em Node, atalhos e leia-me); quem lê e copia arquivos é `tools/export.ts`.
 *  O jogo é sempre servido pela raiz da pasta: a página construída pede `/assets/...`. */
export const EXPORT_NAMES={page:'index.html',game:'jogo.freedom.json',server:'servir.mjs',
  bat:'Jogar.bat',sh:'jogar.sh',readme:'COMO-JOGAR.txt'} as const;

/** A página do jogo: a mesma construída, com o título do projeto no lugar de "Jogo". */
export function exportHtml(playHtml:string,title:string):string{
  return playHtml.replace(/<title>[^<]*<\/title>/i,`<title>${escapeHtml(title)}</title>`);
}
const escapeHtml=(text:string)=>text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

/** Arquivos de `/assets/...` que a página pede diretamente (scripts, estilos, fontes). */
export function assetsFromHtml(html:string):string[]{
  const found=new Set<string>();
  for(const match of html.matchAll(/(?:src|href)="\/([^"]+)"/g)){
    const path=match[1];
    if(path.startsWith('assets/'))found.add(path);
  }
  return [...found].sort();
}

/** Arquivos do `/assets` que um pedaço de JS puxa por import (o que fecha a conta do que levar). */
export function assetImports(js:string):string[]{
  const found=new Set<string>();
  for(const match of js.matchAll(/(?:from|import)\s*"\.\/([^"]+\.(?:js|css|woff2?))"/g))
    found.add('assets/'+match[1]);
  for(const match of js.matchAll(/(?:from|import)\s*'\.\/([^']+\.(?:js|css|woff2?))'/g))
    found.add('assets/'+match[1]);
  return [...found].sort();
}

/** Arquivos soltos da raiz que a página pede (ícone, por exemplo). */
export function rootFilesFromHtml(html:string):string[]{
  const found=new Set<string>();
  for(const match of html.matchAll(/(?:src|href)="\/([^"]+)"/g)){
    const path=match[1];
    if(!path.startsWith('assets/')&&!path.startsWith('http'))found.add(path);
  }
  return [...found].sort();
}

/** Servidor estático mínimo em Node (sem dependência nenhuma), para abrir o jogo com um duplo
 *  clique. Serve a própria pasta como raiz, entende os tipos que o jogo usa e recusa sair dela. */
export function serverScript():string{
  return `// Servidor do jogo: node servir.mjs [--port 8123] [--no-open]
// So serve esta pasta. Sem Studio, sem conta, sem chave de IA.
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {extname,join,normalize,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const here=fileURLToPath(new URL('.',import.meta.url));
const arg=(name,fallback)=>{const at=process.argv.indexOf(name);return at<0?fallback:process.argv[at+1];};
const port=Number(arg('--port','8123'));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8',
  '.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp',
  '.gif':'image/gif','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.woff2':'font/woff2','.woff':'font/woff',
  '.txt':'text/plain; charset=utf-8','.wasm':'application/wasm','.ico':'image/x-icon'};

const server=createServer(async (req,res)=>{
  try{
    const url=new URL(req.url??'/','http://localhost');
    let path=decodeURIComponent(url.pathname);
    if(path==='/'||path==='')path='/index.html';
    const file=normalize(join(here,path));
    if(!file.startsWith(here.endsWith(sep)?here:here+sep)){res.writeHead(403).end('Fora da pasta do jogo');return;}
    const info=await stat(file).catch(()=>null);
    if(!info||!info.isFile()){res.writeHead(404,{'content-type':'text/plain; charset=utf-8'}).end('Nao encontrado');return;}
    res.writeHead(200,{'content-type':types[extname(file).toLowerCase()]??'application/octet-stream',
      'cache-control':'no-cache'});
    res.end(await readFile(file));
  }catch(error){
    res.writeHead(500,{'content-type':'text/plain; charset=utf-8'}).end(String(error));
  }
});
server.listen(port,'127.0.0.1',()=>{
  console.log('Jogo em http://127.0.0.1:'+port+'/');
  if(!process.argv.includes('--no-open'))import('node:child_process').then(({exec})=>{
    const url='http://127.0.0.1:'+port+'/';
    exec(process.platform==='win32'?'start "" "'+url+'"':process.platform==='darwin'?'open "'+url+'"':'xdg-open "'+url+'"',
      ()=>{});
  }).catch(()=>{});
});
`;
}

/** Atalho do Windows. */
export function playBatch():string{
  return ['@echo off','title Jogo','cd /d "%~dp0"',
    'where node >nul 2>nul || (echo Instale Node.js primeiro. & pause & exit /b 1)',
    'node servir.mjs','if errorlevel 1 pause'].join('\r\n')+'\r\n';
}
/** Atalho do macOS/Linux. */
export function playShell():string{
  return ['#!/bin/sh','cd "$(dirname "$0")" || exit 1',
    'command -v node >/dev/null || { echo "Instale Node.js primeiro."; exit 1; }',
    'exec node servir.mjs',''].join('\n');
}
/** Leia-me curto: como abrir e o que tem na pasta. */
export function readme(title:string,info:{gameBytes:number;mediaBytes:number;playerBytes:number}):string{
  const mb=(n:number)=>Math.max(0,n/1048576).toFixed(1).replace('.',',')+' MB';
  return [`${title} — jogo independente (FreeDOM, Lote F / F1)`,'',
    'Como jogar:',
    '  1. Instale Node.js 24 ou mais novo (só para servir os arquivos; o jogo não usa internet).',
    '  2. No Windows, duplo clique em Jogar.bat. No macOS/Linux: ./jogar.sh',
    '     (ou: node servir.mjs)',
    '  3. Abra o endereço que aparecer (http://127.0.0.1:8123/).',
    '     Exige internet só para carregar a fonte da página (Google Fonts); sem ela o jogo abre com a fonte do sistema.',
    '',
    'O que tem aqui:',
    '  index.html         a página do jogo',
    '  assets/            o motor, o renderizador e o validador (o que o jogador baixa)',
    '  media/<jogo>/      as imagens, tilesets e sons deste jogo',
    '  jogo.freedom.json  o jogo em si (projeto, regras, receitas e módulos)',
    '  servir.mjs         servidor local, sem dependências',
    '',
    'Este pacote não tem o Studio (a tela de edição), não pede conta e não chama IA.',
    `Tamanho: jogo ${mb(info.gameBytes)}, mídia ${mb(info.mediaBytes)}, motor ${mb(info.playerBytes)}.`,
    ''].join('\n');
}

export type ExportPlanInput={title:string;playHtml:string;assets:string[];
  rootFiles:string[];hasMedia:boolean};
export type ExportPlan={html:string;server:string;bat:string;sh:string;
  assets:string[];rootFiles:string[];notes:string[]};

/** Junta as peças: a página com o título, os textos de apoio e a lista de arquivos a copiar. */
export function exportPlan(input:ExportPlanInput):ExportPlan{
  const notes:string[]=[];
  if(!input.hasMedia)notes.push('este jogo não tem pasta media/: a pasta media/ da exportação fica vazia');
  notes.push('o Studio (main-*.js) não vai para a exportação: o pacote só leva o que o jogador usa');
  return {html:exportHtml(input.playHtml,input.title),server:serverScript(),bat:playBatch(),sh:playShell(),
    assets:input.assets,rootFiles:input.rootFiles,notes};
}

