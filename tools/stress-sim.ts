/** Mede a simulação da ilha com mais moradores e bichos, sem tela: quanto custa cada turno e
 *  quanto trabalho o caminho dos moradores dá. Não muda o jogo: cria uma cópia em memória.
 *
 *    node tools/stress-sim.ts Projects/<jogo>/<jogo>.freedom.json [moradores=15] [bichos=30] [ticks=1200]
 */
import {readFileSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';
import {perf,perfReset} from '../packages/core/perf.ts';
const [file,res='15',ani='30',tks='1200']=process.argv.slice(2);
const raw=JSON.parse(readFileSync(file,'utf8'));
const wantResidents=Number(res),wantAnimals=Number(ani),ticks=Number(tks);
const project=raw.project,scene=project.scene;
const models:string[]=(project.characters??[]).map((c:{id:string})=>c.id);
const camp=scene.entities[0]??{x:Math.floor(scene.width/2),y:Math.floor(scene.height/2)};
/* Mais moradores: entidades novas em volta do acampamento, com os modelos que o projeto já tem. */
for(let k=1;scene.entities.length<wantResidents&&models.length;k++){
  const model=models[k%models.length];
  scene.entities.push({id:'teste-'+k,name:'Teste '+k,model,x:camp.x+(k%7)-3,y:camp.y+Math.floor(k/7)-2});
}
const game=new Game(project,raw.rules);
/* Bichos domésticos: as seis espécies do motor, poucos de cada. */
const species=['galinha','pato','ovelha','cabra','vaca','cavalo'];
let animals=0;
for(let i=0;i<wantAnimals;i++){
  for(let tries=0;tries<60;tries++){
    const at={x:camp.x-5+(i%11)+(tries%3)-1,y:camp.y-5+Math.floor(i/11)+Math.floor(tries/3)};
    try{game.addFarmAnimal(species[i%species.length],at);animals++;break;}catch{/* célula ocupada: tenta outra */}
  }
}
/* Aquecimento: o primeiro turno monta o mapa inteiro e não representa o jogo andando. */
for(let i=0;i<30;i++)game.tick();
perfReset();
let worst=0,worstAt=0;
const spikes:{tick:number;ms:number;day:number}[]=[];
const started=performance.now();
for(let i=0;i<ticks;i++){
  const dayBefore=game.day;
  const before=performance.now();
  game.tick();
  const ms=performance.now()-before;
  if(ms>worst){worst=ms;worstAt=i;}
  if(ms>40&&spikes.length<12)spikes.push({tick:i,ms:+ms.toFixed(1),day:dayBefore});
}
const total=performance.now()-started;
console.log(JSON.stringify({ok:true,moradoresNoMapa:scene.entities.length,bichos:animals,ticks,
  msPorTurno:+(total/ticks).toFixed(3),piorTurnoMs:+worst.toFixed(1),piorTurnoEm:worstAt,
  travadas:spikes,
  buscasDeCaminho:perf.pathCalls,casasAbertasPorBusca:perf.pathCells,copias:perf.simCopies,
  cenasRemontadas:perf.sceneBuilds,murosRefeitos:perf.wallBuilds},null,0));
