/** Loopback-only permanent library: library/<project>/<audio|materials>/<file>. */
import {mkdir,readdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {listing,validAssetName,validProjectId} from '../packages/core/library.ts';
const TYPES={ogg:'audio/ogg',mp3:'audio/mpeg',wav:'audio/wav',m4a:'audio/mp4',png:'image/png',webp:'image/webp'};
const LIMIT=12*1024*1024;
export function libraryPlugin(root=fileURLToPath(new URL('../library/',import.meta.url))){
 const handler=async(req,res)=>{
  const send=(code,body,type='application/json')=>{res.statusCode=code;res.setHeader('content-type',type);res.setHeader('x-content-type-options','nosniff');res.end(type==='application/json'?JSON.stringify(body):body);};
  const host=req.headers.host??'';
  if(!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)||!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress??'')||(req.headers.origin&&req.headers.origin!=='http://'+host))return send(403,{error:'Apenas acesso local.'});
  try{
   const url=new URL(req.url??'/','http://'+host),[project='',kind,file,...rest]=url.pathname.split('/').filter(Boolean);
   if(!validProjectId(project)||rest.length)return send(400,{error:'Caminho inválido.'});
   if(!kind){
    if(req.method!=='GET')return send(405,{error:'Use GET.'});
    const list=async k=>{try{return await readdir(join(root,project,k));}catch{return [];}};
    return send(200,listing(await list('audio'),await list('materials')));
   }
   if(!file||!validAssetName(kind,file))return send(400,{error:'Nome inválido.'});
   const path=join(root,project,kind,file);
   if(req.method==='GET')return send(200,await readFile(path),TYPES[file.slice(file.lastIndexOf('.')+1)]);
   // The custom header cannot be sent cross-site without a preflight we never approve.
   if(req.method!=='PUT'||req.headers['x-freedom']!=='1')return send(405,{error:'Operação não permitida.'});
   const chunks=[];let size=0;
   for await(const chunk of req){size+=chunk.length;if(size>LIMIT)return send(413,{error:'Arquivo maior que 12 MB.'});chunks.push(chunk);}
   await mkdir(join(root,project,kind),{recursive:true});
   await writeFile(path,Buffer.concat(chunks),{flag:url.searchParams.get('replace')==='1'?'w':'wx'});
   return send(200,{ok:true});
  }catch(e){
   if(e.code==='EEXIST')return send(409,{error:'Já existe.'});
   return send(e.code==='ENOENT'?404:500,{error:'Falha na biblioteca.'});
  }
 };
 const use=server=>{server.middlewares.use('/__freedom/library',(req,res)=>void handler(req,res));};
 return {name:'freedom-local-library',configureServer:use,configurePreviewServer:use};
}
