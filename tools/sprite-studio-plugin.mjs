/** Loopback-only bridge; accepts image bytes and typed options, never arbitrary paths or commands. */
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
export function spriteStudioPlugin(){
 let busy=false;
 return {name:'freedom-local-sprite-studio',configureServer(server){
  server.middlewares.use('/__freedom/sprites',(req,res)=>{
   const send=(code,body)=>{if(res.writableEnded||res.destroyed)return;res.statusCode=code;res.setHeader('content-type','application/json');res.end(JSON.stringify(body));};
   const host=req.headers.host??'';
   if(!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)||!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress??'')||(req.headers.origin&&req.headers.origin!=='http://'+host))return send(403,{ok:false,error:'Apenas acesso local.'});
   if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return send(405,{ok:false,error:'Use POST JSON.'});
   if(busy)return send(429,{ok:false,error:'Aguarde a operação atual.'});
   busy=true;let bytes=0,ended=false;const chunks=[];
   const release=()=>{busy=false;};
   req.on('data',chunk=>{if(ended)return;bytes+=chunk.length;if(bytes>17_000_000){ended=true;release();send(413,{ok:false,error:'Imagem muito grande.'});req.resume();}else chunks.push(chunk);});
   req.on('error',()=>{if(!ended){ended=true;release();send(400,{ok:false,error:'Falha no envio.'});}});
   req.on('aborted',()=>{if(!ended){ended=true;release();}});
   req.on('end',()=>{
    if(ended)return;ended=true;
    const venv=join(root,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
    const python=process.env.FREEDOM_PYTHON||(existsSync(venv)?venv:process.platform==='win32'?'python':'python3');
    const child=spawn(python,[join(root,'tools/sprites/editor_bridge.py')],{cwd:root,windowsHide:true,stdio:['pipe','pipe','pipe']});
    let stdout='',stderr='',done=false;
    const finalize=(code,body)=>{if(done)return;done=true;clearTimeout(timer);release();send(code,body);};
    const timer=setTimeout(()=>{child.kill();finalize(504,{ok:false,error:'Processamento demorou demais.'});},60000);
    child.stdout.on('data',c=>{stdout+=c;if(stdout.length>32_000_000){child.kill();finalize(413,{ok:false,error:'Atlas muito grande.'});}});
    child.stderr.on('data',c=>{if(stderr.length<2000)stderr+=c;});
    child.stdin.on('error',()=>{});
    child.on('error',()=>finalize(503,{ok:false,error:'Python indisponível. Execute tools/bat/setup-sprites.bat.'}));
    child.on('close',code=>{if(done)return;try{const result=JSON.parse(stdout);finalize(code===0?200:400,result);}catch{finalize(503,{ok:false,error:'Pipeline indisponível. Execute tools/bat/setup-sprites.bat e tente novamente.',detail:stderr.slice(0,400)});}});
    child.stdin.end(Buffer.concat(chunks));
   });
  });
 }};
}
