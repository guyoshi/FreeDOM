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

/** Cena de dois mapas (P138): o segundo recorte é o que continua vivendo sem ninguém olhando. */
const twoMaps=(w:ReturnType<typeof workspace>)=>({...scene(w),
  second:{id:'sem-tela-vila',map:{id:'cena-vila',width:10,height:8,ground:`${w.packId}:${w.material}`},
    people:[{id:'bia',name:'Bia',x:3,y:4}]},
  checks:[{id:'no-jogo',type:'in-game'},{id:'vila-andou',type:'map-advanced',map:'cena-vila',min:30}]});

test('P138: cena de dois mapas — o segundo mapa anda sozinho e a conferência mede isso',()=>{
  const w=workspace(),raw=twoMaps(w),spec=parseTestScene(raw),built=buildTestScene(w,raw);
  const run=runTestSceneHeadless(built.workspace as never,spec,{seed:7,steps:40});
  const by=Object.fromEntries(run.maps.map(m=>[m.id,m]));
  assert.equal(run.maps.length,2,'a cena tem os dois mapas');
  assert.equal(by['cena-sem-tela'].active,true,'o primeiro é o mapa na tela');
  assert.equal(by['cena-vila'].active,false,'o segundo é o que ninguém está olhando');
  assert.equal(by['cena-sem-tela'].tick,40,'o mapa na tela andou um turno por turno do jogo');
  assert.ok((by['cena-vila'].tick??0)>=30,`o segundo andou sozinho (turno ${by['cena-vila'].tick})`);
  assert.equal(by['cena-vila'].people,1,'e a Bia, que mora lá, continua lá');
  assert.ok(run.notes.some(n=>n.includes('passou por "cena-vila"')),'as notas dizem que a cena passou por lá');
  const r=evaluateChecks(spec.checks??[],headlessFacts(run,spec));
  const vila=r.find(x=>x.id==='vila-andou');
  assert.equal(vila?.ok,true,'a conferência do mapa que anda sozinho passou');
  assert.equal(r.find(x=>x.id==='no-jogo')?.ok,true);
});

test('P138: a conferência do mapa mede o que houve, e não inventa o que não deu para medir',()=>{
  const w=workspace();
  const raw={...scene(w),checks:[{id:'m',type:'map-advanced',map:'cena-sem-tela',min:5}]};
  const spec=parseTestScene(raw),built=buildTestScene(w,raw);
  const dez=runTestSceneHeadless(built.workspace as never,spec,{seed:7,steps:10});
  assert.equal(evaluateChecks(spec.checks!,headlessFacts(dez,spec))[0].ok,true,'10 turnos respondem por 5');
  const dois=runTestSceneHeadless(built.workspace as never,spec,{seed:7,steps:2});
  const r2=evaluateChecks([{id:'m',type:'map-advanced',map:'cena-sem-tela',min:99}],headlessFacts(dois,spec));
  assert.equal(r2[0].ok,false,'pedindo mais turnos do que o mapa andou, a resposta é não');
  const r3=evaluateChecks([{id:'x',type:'map-advanced',map:'cena-sem-tela',min:1}],{...headlessFacts(dois,spec),maps:undefined});
  assert.equal(r3[0].ok,null,'sem os mapas, a conferência não deu para medir');
  assert.match(r3[0].why??'',/não mostrou os mapas/);
  const r4=evaluateChecks([{id:'y',type:'map-advanced',map:'nao-existe',min:1}],headlessFacts(dois,spec));
  assert.equal(r4[0].ok,null,'mapa que a cena não tem também não inventa');
});

test('P138: mesma semente, mesma cena de dois mapas — turno dos dois e gente iguais (replay)',()=>{
  const w=workspace(),raw=twoMaps(w),spec=parseTestScene(raw),built=buildTestScene(w,raw);
  const a=runTestSceneHeadless(built.workspace as never,spec,{seed:5,steps:40});
  const b=runTestSceneHeadless(built.workspace as never,spec,{seed:5,steps:40});
  assert.deepEqual(a.maps,b.maps,'os dois mapas param no mesmo turno');
  assert.deepEqual(a.people,b.people,'as pessoas param no mesmo lugar');
  assert.equal(a.hour,b.hour);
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

test('a partida de teste dá item à mochila de uma pessoa da cena (`who`) e a conferência lê a mochila dela',()=>{
  const w=workspace();
  w.project.economy!.items=[{id:'lampeao',name:'Lampião',icon:'L',category:'material'} as never];
  const raw={...scene(w),save:{inventory:[{item:'lampeao',count:1,who:'mira'}]},
    checks:[{id:'lampiao-na-mao',type:'item-in-bag',item:'lampeao',min:1,who:'mira'}]};
  const spec=parseTestScene(raw),built=buildTestScene(w,raw);
  /* A partida atravessa o JSON, como acontece com o Agent (partida.json): o que não sobrevive ao
     texto também não chega ao jogo. */
  const ida=JSON.parse(JSON.stringify(built.save));
  const run=runTestSceneHeadless(built.workspace as never,spec,{seed:7,steps:20,save:ida});
  assert.equal(run.people.find(p=>p.id==='mira')?.bag.lampeao,1,'o lampião está na mochila da Mira');
  const store=(run.state.inventory as {store?:{inventory?:Record<string,number>}|null}|undefined)?.store;
  assert.equal(store?.inventory?.lampeao,undefined,'e não na mochila geral');
  const r=evaluateChecks(spec.checks??[],headlessFacts(run,spec));
  assert.equal(r[0].ok,true,'a conferência da mochila da pessoa passou');
  assert.match(r[0].got,/mochila de mira/);
  /* Sem `who` o item vai para a mochila geral, como sempre foi. */
  const geral={...scene(w),save:{inventory:[{item:'lampeao',count:2}]}};
  const outro=runTestSceneHeadless(buildTestScene(w,geral).workspace as never,parseTestScene(geral),
    {seed:7,steps:5,save:buildTestScene(w,geral).save});
  const loja=(outro.state.inventory as {store?:{inventory?:Record<string,number>}|null}|undefined)?.store;
  assert.equal(loja?.inventory?.lampeao,2,'a mochila geral continua sendo a de sempre');
  assert.equal(outro.people.find(p=>p.id==='mira')?.bag.lampeao,undefined);
  /* Pessoa que não está na cena: recusa com o motivo, em vez de calar. */
  assert.throws(()=>buildTestScene(w,{...scene(w),save:{inventory:[{item:'lampeao',count:1,who:'fantasma'}]}}),
    /não está na cena/);
  /* Conferência de pessoa que não mostrou a mochila não inventa resposta. */
  const semBags=evaluateChecks([{id:'x',type:'item-in-bag',item:'lampeao',who:'mira'}],{...headlessFacts(run,spec),bags:null});
  assert.equal(semBags[0].ok,null);
  assert.match(semBags[0].why??'',/não mostrou a mochila de "mira"/);
});

test('a parada que abre uma casa (`open`) é aceita no descritor e, sem tela, só avisa que precisa de tela',()=>{
  const w=workspace();
  const raw={...scene(w),stops:[{name:'dentro',open:'minha-casa',shot:true}],checks:[]};
  const spec=parseTestScene(raw),built=buildTestScene(w,raw);
  const run=runTestSceneHeadless(built.workspace as never,spec,{seed:7,steps:5});
  assert.ok(run.notes.some(n=>n.includes('só acontece na cena com tela')),'sem tela a nota diz que abrir a casa pede tela');
  assert.throws(()=>buildTestScene(w,{...scene(w),stops:[{name:'dentro',open:'nao-existe'}]}),/não está na cena/);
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

/** P140 — porta do relógio: a hora de uma parada que os turnos não alcançam é adiantada pelo painel
 *  DEV (o mesmo `freedom agent dev hour` da cena com tela), com turnos para o mundo reagir, e a nota
 *  diz isso; os turnos próprios da parada (`stops[].steps`) andam depois. */
test('P140: parada com hora adianta pelo painel DEV e diz que o mundo não viveu as horas do meio',()=>{
  const w=workspace();
  const raw={...scene(w),env:{hour:10},sim:{seed:7,steps:10},
    stops:[{name:'meio-dia',hour:12,shot:true},{name:'noite',hour:20,shot:true,steps:4}]};
  const spec=parseTestScene(raw),built=buildTestScene(w,raw);
  const run=runTestSceneHeadless(built.workspace as never,spec,{seed:7,steps:10});
  assert.ok(run.hour>=19.9,`a hora da última parada foi alcançada (${run.hour})`);
  assert.ok(run.notes.some(n=>n.includes('porta do relógio')),'as notas dizem que a hora foi adiantada pelo painel DEV');
  assert.ok(run.notes.some(n=>n.includes('meio-dia')),'a nota nomeia a parada que precisou do relógio');
});
