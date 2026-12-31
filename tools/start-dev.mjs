import {createServer} from 'vite';

// Porta do FreeDOM: 5180 (a 5173 e do Lexorune). O start.bat passa
// --port 5180 --strictPort --open; respeitar os argumentos em vez de
// fixar outra porta, senao o navegador abre no projeto errado.
const args=process.argv.slice(2);
const argValue=(name)=>{
  const i=args.indexOf(name);
  if(i>=0&&args[i+1])return args[i+1];
  const inline=args.find((a)=>a.startsWith(`${name}=`));
  return inline?inline.slice(name.length+1):undefined;
};
const port=Number(argValue('--port')??process.env.PORT??5180);
const strictPort=args.includes('--strictPort')||args.includes('--strict-port');
const open=!args.includes('--no-open');
const server=await createServer({server:{host:'127.0.0.1',port,strictPort,open}});
await server.listen();
server.printUrls();
const close=async()=>{await server.close();process.exit(0);};
process.once('SIGINT',close);process.once('SIGTERM',close);
