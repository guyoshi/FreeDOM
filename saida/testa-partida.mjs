/* Temporário: monta a partida da ilha como a página faz (com o perfil de progressão) e mostra o erro. */
import {readFileSync} from 'node:fs';
import {applyProgression} from '../packages/core/progression-profile.ts';
import {Game} from '../packages/core/game.ts';
const doc=JSON.parse(readFileSync('C:/sites/FreeDOM/Projects/island-demo/island-demo.freedom.json','utf8'));
const perfil=JSON.parse(readFileSync('C:/sites/FreeDOM/Projects/island-demo/media/progression.json','utf8'));
try{
  const project=applyProgression(doc.project,perfil);
  const g=new Game(project,doc.rules,undefined,()=>0.5);
  console.log('partida ok; tasks:',JSON.stringify(project.settings?.tasks),'| moradores:',g.characters().length);
}catch(e){
  console.log('ERRO:',e instanceof Error?e.message:String(e));
  console.log(e instanceof Error?String(e.stack).split('\n').slice(0,6).join('\n'):'');
}
