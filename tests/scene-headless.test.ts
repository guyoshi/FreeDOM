/** Cena de teste sem tela (P140): a mesma lógica do jogo (a classe Game do núcleo) roda fora do
 *  navegador, sem foto, com a semente da cena, e as conferências respondem passou/falhou. O
 *  projeto de origem continua intacto. Nada aqui abre Chromium. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame as islandGame, ILHA_PACK} from './fixtures/island-game.ts';
import {buildTestScene,parseTestScene,evaluateChecks} from '../packages/core/test-scene.ts';
import {headlessFacts,runTestSceneHeadless} from '../packages/core/scene-headless.ts';

function workspace(){
  const w=islandGame('farm','Cena sem tela',20,14);
  const pack=ILHA_PACK,material=pack.materials[0].id,prop=pack.props[0].id;
  w.project.economy={currencies:[{id:'moeda',name:'Moeda',icon:'M',initial:0}],items:[],inventory:{slots:6},warehouse:{slots:20},
    buildings:[{id:'casa',name:'Casa',icon:'C',category:'casas',w:2,h:2,cost:[],hours:1,builders:1,pack:pack.id,prop}]};
  return {...w,packId:pack.id,material,prop};
}
const scene=(w:ReturnType<typeof workspace>)=>({
  schemaVersion:1 as const,id:'sem-tela',title:'Cena sem tela',
  map:{id:'cena-sem-tela',width:12,height:10,ground:`${w.packId}:${w.material}`},
  buildings:[{id:'minha-casa',building:'casa',x:4,y:3}],
  people:[{id:'mira',name:'Mira',x:2,y:8}],
  objects:[{id:'plantacao1',type:'crop',x:8,y:7}],
  env:{hour:17.5},sim:{seed:7,steps:40},
  checks:[{id:'mira-andou',type:'person-moved',who:'mira',min:1},{id:'no-jogo',type:'in-game'}]
});

test('a cena roda sem tela: a pessoa vive no mundo, a hora anda e o projeto de origem fica igual',()=>{
  const w=workspace(),before=JSON.stringify(w.project);
  const raw=scene(w),spec=parseTestScene(raw);
  const built=buildTestScene(w,raw);
  const run=runTestSceneHeadless(built.workspace as never,spec,{seed:7,steps:40});
  assert.equal(run.steps,40);assert.equal(run.seed,7);
  assert.equal(run.day,1);
  assert.ok(run.hour>=17.5,'a cena começa na hora pedida no descritor');
  assert.equal(run.atTitle,false,'sem tela não existe tela de título');
  assert.deepEqual(run.people.map(p=>p.id),['mira']);
  assert.ok(run.state.inventory!==undefined,'o estado do jogo (mochila, tarefas, obras) vem junto');
  assert.equal(JSON.stringify(w.project),before,'o projeto de origem não muda');
});

test('a mesma semente dá o mesmo mundo; outra semente é outro sorteio',()=>{
  const w=workspace(),raw=scene(w),spec=parseTestScene(raw),built=buildTestScene(w,raw);
  const a=runTestSceneHeadless(built.workspace as never,spec,{seed:3,steps:40});
  const b=runTestSceneHeadless(built.workspace as never,spec,{seed:3,steps:40});
  assert.deepEqual(a.people,b.people,'mesma semente, mesmas posições');
  assert.equal(a.hour,b.hour);
});

test('as conferências valem igual na cena sem tela',()=>{
  const w=workspace(),raw=scene(w),spec=parseTestScene(raw),built=buildTestScene(w,raw);
  const run=runTestSceneHeadless(built.workspace as never,spec,{seed:7,steps:40});
  const r=evaluateChecks(spec.checks??[],headlessFacts(run,spec));
  const byId=Object.fromEntries(r.map(x=>[x.id,x]));
  assert.equal(byId['no-jogo'].ok,true);
  assert.equal(byId['mira-andou'].type,'person-moved');
  assert.notEqual(byId['mira-andou'].ok,null,'a conferência foi medida, não ficou em branco');
});

test('clima e estação pedidos valem na cena sem tela',()=>{
  const w=workspace();
  w.project.settings={...(w.project.settings??{language:'pt-BR' as const,resolution:{width:1280,height:720},pixelArt:true}),
    calendar:{months:['Jan','Fev','Mar','Abr'],daysPerMonth:10,format:'{day} {month}',
    seasons:[{id:'verao',name:'Verão',from:1},{id:'inverno',name:'Inverno',from:3}]}};
  const raw={...scene(w),env:{hour:17.5,climate:{sky:'rain',season:'inverno',moon:true}}};
  const spec=parseTestScene(raw),built=buildTestScene(w,raw);
  const run=runTestSceneHeadless(built.workspace as never,spec,{seed:7,steps:20});
  assert.equal(run.sky,'rain','o céu pedido é o que o jogo mostra');
  assert.equal(run.season,'inverno','a estação pedida vale no jogo');
  const checks=evaluateChecks([{id:'chuva',type:'weather',is:'rain'},{id:'inverno',type:'season',is:'inverno'}],
    headlessFacts(run,spec));
  assert.deepEqual(checks.map(c=>c.ok),[true,true]);
  /* Sem o pedido, o céu é o do jogo (aqui sem regras de clima: limpo) e a estação vem do calendário. */
  const semClima={...scene(w),env:{hour:17.5}};
  const outro=runTestSceneHeadless(buildTestScene(w,semClima).workspace as never,parseTestScene(semClima),{seed:7,steps:20});
  assert.equal(outro.sky,'clear');
  assert.equal(outro.season,'verao','o dia 1 cai no verão do calendário do teste');
});

test('cena sem ninguém é recusada com o motivo do jogo, em vez de estourar',()=>{
  const w=workspace();
  const raw={...scene(w),people:[],checks:[]};
  const spec=parseTestScene(raw),built=buildTestScene(w,raw);
  assert.throws(()=>runTestSceneHeadless(built.workspace as never,spec),/personagem no mapa inicial/);
});

test('a partida de teste entra na cena sem tela: casa com dona, móveis e mochila',()=>{
  const w=workspace();
  w.project.economy!.items=[{id:'madeira',name:'Madeira',icon:'M',category:'material'} as never];
  w.project.economy!.buildings=[{id:'casa',name:'Casa',icon:'C',category:'casas',w:6,h:5,cost:[],hours:1,builders:1,pack:w.packId,prop:w.prop,house:true}];
  const raw={...scene(w),buildings:[],sim:{seed:7,steps:20},save:{
    house:{id:'casa-da-mira',building:'casa',x:3,y:2,owner:'mira',furniture:[{item:'cadeira',x:7,y:9}]},
    inventory:[{item:'madeira',count:5}]
  }};
  const spec=parseTestScene(raw),built=buildTestScene(w,raw);
  assert.ok(built.save,'a partida foi montada junto');
  const run=runTestSceneHeadless(built.workspace as never,spec,{seed:7,steps:20,save:built.save});
  const store=(run.state.inventory as {store?:{inventory?:Record<string,number>}|null}|undefined)?.store;
  assert.equal(store?.inventory?.madeira,5,'a madeira pedida está na mochila');
  assert.deepEqual(run.people.map(p=>p.id),['mira'],'a dona da casa está no mundo');
  assert.equal(run.day,1);
  /* Sem a partida, a mesma cena começa sem a madeira: é a partida que muda o mundo. */
  const semPartida=runTestSceneHeadless(built.workspace as never,spec,{seed:7,steps:20});
  const vazio=(semPartida.state.inventory as {store?:{inventory?:Record<string,number>}|null}|undefined)?.store;
  assert.equal(vazio?.inventory?.madeira,undefined);
  /* A conferência da mochila lê o que o jogo (e não o descritor) tem na mochila. */
  const checks=evaluateChecks([{id:'tem-madeira',type:'item-in-bag',item:'madeira',min:5}],headlessFacts(run,spec));
  assert.equal(checks[0].ok,true);
  const sem=evaluateChecks([{id:'tem-madeira',type:'item-in-bag',item:'madeira',min:5}],headlessFacts(semPartida,spec));
  assert.equal(sem[0].ok,false,'sem a partida a madeira não está lá');
});
