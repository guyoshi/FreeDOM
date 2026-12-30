/** Opens a game straight in play mode, without the editor: node tools/play.mjs <project.freedom.json> */
import {createServer} from 'vite';
import {existsSync} from 'node:fs';
import {exec} from 'node:child_process';

const project=process.argv[2];
if(!project||!existsSync(project)){console.error('Projeto não encontrado: '+(project??'(nenhum)'));process.exit(1);}
// Always the same port: what is saved in the browser belongs to the address.
const port=5181,page='/play.html?projeto='+encodeURIComponent(project);
const server=await createServer({server:{host:'127.0.0.1',port,strictPort:true}});
try{await server.listen();}
catch(error){
  if(!/already in use/i.test(String(error)))throw error;
  // The game is already being served: only show it.
  await server.close();
  const url='http://127.0.0.1:'+port+page;
  exec(process.platform==='win32'?'start "" "'+url+'"':process.platform==='darwin'?'open "'+url+'"':'xdg-open "'+url+'"');
  process.exit(0);
}
server.config.server.open=page;
server.openBrowser();
console.log('Jogo aberto em http://127.0.0.1:'+port+page+'\nFeche esta janela para encerrar.');
const close=async()=>{await server.close();process.exit(0);};
process.once('SIGINT',close);process.once('SIGTERM',close);
