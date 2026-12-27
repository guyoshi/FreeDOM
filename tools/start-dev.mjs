import {createServer} from 'vite';
const server=await createServer({server:{host:'127.0.0.1',port:5173,strictPort:false,open:!process.argv.includes('--no-open')}});
await server.listen();
server.printUrls();
const close=async()=>{await server.close();process.exit(0);};
process.once('SIGINT',close);process.once('SIGTERM',close);
