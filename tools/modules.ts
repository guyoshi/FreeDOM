import {readFileSync} from 'node:fs';
import {moduleCatalogue} from '../packages/core/modules.ts';
import {moduleGate} from '../packages/core/module-gate.ts';

const file=process.argv[2];
if(!file){
  console.log(JSON.stringify({version:1,profile3dAvailable:false,modules:moduleCatalogue()},null,2));
}else{
  // Um projeto (.freedom.json): mostra o que o jogo liga de verdade, o que fica fora e por quê.
  const doc=JSON.parse(readFileSync(file,'utf8')) as {modules?:unknown};
  if(!doc.modules)throw Error('Arquivo sem seleção de módulos (modules): '+file);
  const gate=moduleGate(doc.modules as Parameters<typeof moduleGate>[0]);
  console.log(JSON.stringify({version:1,project:file,profile3dAvailable:false,runtime:gate,modules:moduleCatalogue()},null,2));
}
