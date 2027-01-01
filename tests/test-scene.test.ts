/** Cena de teste isolada (P140): o descritor vira um projeto de teste válido, sem tocar no
 *  projeto de origem, e todo pedido impossível é recusado pelo nome do problema. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame as islandGame, ILHA_PACK} from './fixtures/island-game.ts';
import {buildTestScene,parseTestScene,SCENE_OPS,testSceneSchema,evaluateChecks,checksText} from '../packages/core/test-scene.ts';
import {validateWorkspace} from '../packages/core/authoring.ts';
import {applyProgression} from '../packages/core/progression-profile.ts';

function workspace(){
  const w=islandGame('farm','Cena de teste',20,14);
  const pack=ILHA_PACK,material=pack.materials[0].id,prop=pack.props[0].id;
  w.project.economy={currencies:[{id:'moeda',name:'Moeda',icon:'M',initial:0}],items:[],inventory:{slots:6},warehouse:{slots:20},
    buildings:[{id:'casa',name:'Casa',icon:'C',category:'casas',w:2,h:2,cost:[],hours:1,builders:1,pack:pack.id,prop}]};
  return {...w,material,prop,packId:pack.id};
}
const scene=(w:ReturnType<typeof workspace>)=>({
  schemaVersion:1 as const,id:'luz-casa',title:'Luz dentro de casa',
  map:{id:'cena-luz',width:12,height:10,ground:`${w.packId}:${w.material}`},
  buildings:[{id:'minha-casa',building:'casa',x:4,y:3}],
  props:[{id:'pedra1',pack:w.packId,prop:w.prop,x:1,y:1,block:true}],
  objects:[{id:'plantacao1',type:'crop',x:8,y:7}],
  people:[{id:'mira',name:'Mira',x:2,y:8}],
  light:{ambient:'#ffffff',points:[{x:5,y:4,radius:6,color:'#ffd27a'}]},
  env:{hour:17.5},sim:{seed:7,steps:40},
  stops:[{name:'entardecer',hour:17.5,shot:true},{name:'noite',hour:22,shot:true}]
});

test('o descritor recusa o que não entende, pelo nome do campo',()=>{
  assert.throws(()=>parseTestScene({schemaVersion:1,id:'x',map:{width:2,height:10}}),/map\.width/);
  assert.throws(()=>parseTestScene({schemaVersion:2,id:'x',map:{width:8,height:8}}),/schemaVersion/);
  assert.throws(()=>parseTestScene({schemaVersion:1,id:'x',map:{width:8,height:8},sobra:1}),/Unrecognized key|sobra/i);
  assert.equal(testSceneSchema.parse(scene(workspace())).id,'luz-casa');
});

test('monta o recorte: mapa, construção, cenário, objeto, pessoa, luz e hora',()=>{
  const w=workspace(),before=JSON.stringify(w.project);
  const {workspace:out,report}=buildTestScene(w,scene(w));
  const p=out.project,s=p.scene;
  assert.equal(s.id,'cena-luz');
  assert.equal(s.width,12);assert.equal(s.height,10);
  assert.equal(s.tiles.length,120);assert.equal(s.materials?.length,120);
  assert.ok(s.materials?.every(m=>m===`${w.packId}:${w.material}`),'chão do recorte todo no material pedido');
  assert.deepEqual(s.packProps?.map(q=>q.id),['minha-casa','pedra1']);
  assert.equal(s.entities.length,1);assert.equal(s.entities[0].id,'mira');
  assert.deepEqual(s.objects?.map(o=>o.id),['plantacao1']);
  assert.deepEqual(s.blocked.sort((a,b)=>a.x-b.x||a.y-b.y).length,5,'4 células da casa + 1 da pedra');
  assert.equal(s.light?.ambient,'#ffffff');assert.equal(s.light?.points.length,1);
  assert.equal(p.routine?.startHour,17.5,'a cena começa na hora pedida');
  assert.equal(report.counts.buildings,1);assert.equal(report.counts.people,1);
  assert.equal(report.hour,17.5);
  assert.ok(report.changes.some(c=>c.includes('construção minha-casa')));
  assert.doesNotThrow(()=>validateWorkspace(out),'o projeto de teste passa no validador da CLI de autoria');
  assert.equal(JSON.stringify(w.project),before,'o projeto de origem fica intacto');
});

test('P138: a cena pode ter um segundo mapa, ligado ao primeiro por uma passagem livre',()=>{
  const w=workspace();
  const raw={...scene(w),second:{id:'vila-cena',map:{id:'cena-vila',width:8,height:6,ground:`${w.packId}:${w.material}`},
    people:[{id:'bia',name:'Bia',x:3,y:3}]}};
  const {workspace:out,report}=buildTestScene(w,raw);
  const p=out.project,second=p.maps?.[0];
  assert.deepEqual(report.maps,['cena-luz','cena-vila'],'o relatório diz os dois mapas, na ordem');
  assert.deepEqual((p.maps??[]).map(m=>m.id),['cena-vila'],'o segundo mapa entra como mapa do projeto de teste');
  const a=p.scene.links?.[0],b=second?.links?.[0];
  assert.equal(a?.toScene,'cena-vila');assert.equal(b?.toScene,'cena-luz');
  assert.equal(a?.x,b?.toX,'a passagem leva ao ponto de volta do outro lado');
  assert.equal(a?.y,b?.toY);
  assert.ok(!(p.scene.blocked??[]).some(c=>c.x===a!.x&&c.y===a!.y),'a passagem não cai em cima de nada bloqueado');
  assert.ok(!(second?.blocked??[]).some(c=>c.x===b!.x&&c.y===b!.y));
  assert.deepEqual(second?.entities?.map(e=>e.id),['bia'],'quem está no segundo mapa mora lá');
  assert.deepEqual(p.scene.entities.map(e=>e.id),['mira'],'e o primeiro fica com quem é dele');
  assert.ok(report.changes.some(c=>c.includes('segundo mapa cena-vila')),'o relatório conta o que fez');
  assert.doesNotThrow(()=>validateWorkspace(out),'o projeto de dois mapas passa no validador');
});

test('P138: dois mapas com o mesmo id, ou conferência de mapa que não existe, são recusados no plano',()=>{
  const w=workspace();
  const second={id:'vila-cena',map:{id:'cena-vila',width:8,height:6,ground:`${w.packId}:${w.material}`}};
  assert.throws(()=>buildTestScene(w,{...scene(w),second:{...second,map:{...second.map,id:'cena-luz'}}}),
    /precisa de outro id/);
  assert.throws(()=>buildTestScene(w,{...scene(w),checks:[{id:'m',type:'map-advanced',map:'cena-vila',min:5}]}),
    /pergunta pelo mapa "cena-vila", que não está na cena/);
});

test('recusa o pedido impossível nomeando o problema, sem cena quebrada',()=>{
  const w=workspace(),base=scene(w);
  const no=(patch:object,re:RegExp)=>{
    const bad={...base,...patch};
    assert.throws(()=>buildTestScene(w,bad),re);
  };
  no({buildings:[{id:'x',building:'nao-existe',x:1,y:1}]},/Construção desconhecida/);
  no({buildings:[{id:'x',building:'casa',x:11,y:9}]},/não cabe no mapa/);
  no({props:[{id:'x',pack:w.packId,prop:'sumiu',x:1,y:1}]},/Cenário desconhecido/);
  no({objects:[{id:'x',type:'tipo-que-nao-existe',x:1,y:1}]},/não está nas regras do projeto/);
  no({people:[{id:'x',model:'modelo-que-nao-existe',x:1,y:1}]},/Modelo de personagem desconhecido/);
  no({people:[{id:'x',model:undefined,x:5,y:4}]},/está bloqueada/);
  no({people:[{id:'x',x:40,y:1}]},/fora do mapa/);
  no({map:{id:'cena-luz',width:12,height:10,ground:'nada:nenhum'}},/Chão desconhecido/);
  no({people:[{id:'mira',x:1,y:2},{id:'mira',x:1,y:3}]},/Id repetido/);
  no({blocked:[{x:99,y:0}]},/Colisão fora do mapa/);
  no({light:{points:[{x:50,y:0,radius:3,color:'#ffffff'}]}},/Ponto de luz fora do mapa/);
});

test('id de mapa igual a um mapa do projeto é recusado (não sobrescreve mapa real)',()=>{
  const w=workspace();
  w.project.maps=[{...structuredClone(w.project.scene),id:'outra-ilha'}];
  assert.throws(()=>buildTestScene(w,{...scene(w),map:{...scene(w).map,id:'outra-ilha'}}),/Já existe um mapa/);
});

test('o recorte é marcado como cena de teste e não recebe as peças iniciais do perfil',()=>{
  const w=workspace();
  const {workspace:out,report}=buildTestScene(w,scene(w));
  assert.equal(out.project.settings?.testScene,true);
  const profile={version:1 as const,milestones:{list:[{name:'Uma nova vida',day:1}]},
    starterProps:[{id:'peca-inicial',pack:w.packId,prop:w.prop,x:150,y:180}]};
  assert.doesNotThrow(()=>applyProgression(structuredClone(out.project),profile),
    'na cena de teste as peças iniciais do mapa de origem ficam de fora, em vez de quebrar o jogo');
  const real=structuredClone(w.project);
  if(real.settings)delete real.settings.testScene;
  assert.throws(()=>applyProgression(real,profile),/Peça inicial inválida/,
    'no jogo de verdade a regra continua cobrando a peça fora do mapa');
  assert.ok(report.missing.length>0,'o relatório diz o que a cena ainda não monta');
});

test('o catálogo de operações é a lista fechada do que a cena monta',()=>{
  const fields=SCENE_OPS.map(o=>o.at);
  for(const needed of ['map','buildings','props','objects','people','blocked','light','env.hour','sim','stops','checks'])
    assert.ok(fields.includes(needed),'falta a operação '+needed);
});

test('as conferências respondem passou, falhou ou "não deu para medir" — nunca inventam',()=>{
  const facts={
    start:{mira:{x:2,y:8}},
    hour:17.52,weather:'clear',atTitle:false,
    people:[{id:'mira',x:6,y:8,doing:'Colhendo frutas'}]
  };
  const r=evaluateChecks([
    {id:'andou',type:'person-moved',who:'mira',min:2},
    {id:'andou-muito',type:'person-moved',who:'mira',min:9},
    {id:'no-ponto',type:'person-at',who:'mira',x:6,y:8},
    {id:'longe',type:'person-at',who:'mira',x:1,y:1},
    {id:'fazendo',type:'person-doing',who:'mira'},
    {id:'hora',type:'hour',hour:17.5},
    {id:'hora-errrada',type:'hour',hour:22},
    {id:'clima',type:'weather',is:'clear'},
    {id:'clima-errado',type:'weather',is:'rain'},
    {id:'no-jogo',type:'in-game'}
  ],facts);
  const byId=Object.fromEntries(r.map(x=>[x.id,x]));
  assert.equal(byId['andou'].ok,true);
  assert.equal(byId['andou-muito'].ok,false);
  assert.match(byId['andou'].got,/4\.0 célula/);
  assert.equal(byId['no-ponto'].ok,true);
  assert.equal(byId['longe'].ok,false);
  assert.equal(byId['fazendo'].ok,true);
  assert.match(byId['fazendo'].got,/Colhendo frutas/);
  assert.equal(byId['hora'].ok,true,'17,52 está a 0,02 h de 17,5');
  assert.equal(byId['hora-errrada'].ok,false);
  assert.equal(byId['clima'].ok,true);
  assert.equal(byId['clima-errado'].ok,false);
  assert.equal(byId['no-jogo'].ok,true);
  /* O que a cena não mostrou vira `null` com o motivo, em vez de um sim ou não inventado. */
  const nada=evaluateChecks(
    [{id:'hora',type:'hour',hour:8},{id:'clima',type:'weather',is:'rain'},{id:'tela',type:'in-game'},
     {id:'ninguem',type:'person-moved',who:'mira'}],
    {start:{mira:{x:1,y:1}},hour:null,weather:null,atTitle:null,people:[]});
  assert.deepEqual(nada.map(x=>x.ok),[null,null,null,null]);
  assert.ok(nada.every(x=>!!x.why));
  assert.ok(checksText(r).some(l=>l.trim().startsWith('FALHOU')));
});

test('conferência da mochila: mede o que está nela e não inventa sem a mochila',()=>{
  const r=evaluateChecks(
    [{id:'tem-madeira',type:'item-in-bag',item:'madeira',min:6},
     {id:'pouca-madeira',type:'item-in-bag',item:'madeira',min:9},
     {id:'sem-machado',type:'item-in-bag',item:'machado'}],
    {start:{},hour:null,weather:null,atTitle:null,people:[],bag:{madeira:6}});
  const byId=Object.fromEntries(r.map(x=>[x.id,x]));
  assert.equal(byId['tem-madeira'].ok,true,'a madeira pedida está na mochila');
  assert.match(byId['tem-madeira'].got,/6× madeira/);
  assert.equal(byId['pouca-madeira'].ok,false,'pediu 9 e há 6');
  assert.equal(byId['sem-machado'].ok,false);
  /* Sem a mochila na cena, a resposta é "não deu para medir" com motivo. */
  const sem=evaluateChecks([{id:'x',type:'item-in-bag',item:'madeira'}],
    {start:{},hour:null,weather:null,atTitle:null,people:[],bag:null});
  assert.equal(sem[0].ok,null);
  assert.match(sem[0].why??'',/não mostrou a mochila/);
});

test('clima e estação pedidos: o plano aceita o que o projeto tem e recusa o resto',()=>{
  const w=workspace();
  w.project.settings={...(w.project.settings??{language:'pt-BR' as const,resolution:{width:1280,height:720},pixelArt:true}),
    calendar:{months:['Jan','Fev','Mar','Abr'],daysPerMonth:10,format:'{day} {month}',
    seasons:[{id:'verao',name:'Verão',from:1},{id:'inverno',name:'Inverno',from:3}]}};
  const {report}=buildTestScene(w,{...scene(w),env:{hour:12,climate:{sky:'rain',season:'inverno',moon:true}}});
  assert.deepEqual(report.climate,{sky:'rain',season:'inverno',moon:true});
  assert.ok(report.changes.some(c=>c.includes('clima forçado')&&c.includes('céu rain')&&c.includes('estação inverno')));
  assert.throws(()=>buildTestScene(w,{...scene(w),env:{climate:{season:'outono'}}}),/Estação desconhecida: "outono"/);
  assert.throws(()=>buildTestScene(w,{...scene(w),env:{climate:{sky:'neve'}}}),/Cena de teste inválida/);
  const semCal=workspace();
  assert.throws(()=>buildTestScene(semCal,{...scene(semCal),env:{climate:{season:'verao'}}}),/não tem calendário com estações/);
});

test('conferência de céu e de estação: responde o que o jogo mostrou, sem inventar',()=>{
  const r=evaluateChecks(
    [{id:'nublado',type:'weather',is:'cloudy'},{id:'inverno',type:'season',is:'inverno'},{id:'verao',type:'season',is:'verao'}],
    {start:{},hour:null,weather:'clear',sky:'cloudy',season:'inverno',atTitle:null,people:[]});
  assert.deepEqual(r.map(x=>x.ok),[true,true,false],'nublado é céu, não chuva');
  const sem=evaluateChecks([{id:'x',type:'season',is:'inverno'}],
    {start:{},hour:null,weather:null,season:null,atTitle:null,people:[]});
  assert.equal(sem[0].ok,null);
  assert.match(sem[0].why??'',/não tem calendário/);
});

test('conferência que cita pessoa fora da cena é recusada já no plano',()=>{
  const w=workspace();
  assert.throws(()=>buildTestScene(w,{...scene(w),checks:[{id:'x',type:'person-moved',who:'ninguem'}]}),
    /Conferência "x" pede a pessoa "ninguem"/);
  const {report}=buildTestScene(w,{...scene(w),checks:[{id:'ok',type:'in-game'}]});
  assert.deepEqual(report.checks,[{id:'ok',type:'in-game'}]);
  assert.ok(report.changes.some(c=>c.includes('1 conferência')));
});

/** Um projeto com economia de verdade: itens na mochila e uma casa do catálogo (house:true). */
function houseWorkspace(){
  const w=workspace();
  w.project.economy!.items=[
    {id:'madeira',name:'Madeira',icon:'M',category:'material'} as never,
    {id:'machado',name:'Machado',icon:'A',category:'tool'} as never
  ];
  w.project.economy!.buildings=[
    {id:'casa',name:'Casa',icon:'C',category:'casas',w:6,h:5,cost:[],hours:1,builders:1,pack:w.packId,prop:w.prop,house:true},
    {id:'armazem',name:'Armazém',icon:'A',category:'casas',w:3,h:2,cost:[],hours:1,builders:1,pack:w.packId,prop:w.prop}
  ];
  return w;
}

test('a partida de teste monta casa mobiliada, dona e mochila pelas regras do jogo',()=>{
  const w=houseWorkspace(),before=JSON.stringify(w.project);
  const raw={...scene(w),buildings:[],save:{
    house:{id:'casa-da-mira',building:'casa',x:3,y:2,owner:'mira',furniture:[{item:'cadeira',x:7,y:9}]},
    inventory:[{item:'madeira',count:6},{item:'machado',count:1}]
  }};
  const {workspace:out,report,save}=buildTestScene(w,raw);
  assert.ok(save,'a partida vem junto do projeto de teste');
  assert.equal(save!.builds?.length,1);
  assert.deepEqual(save!.builds![0].id,'casa-da-mira');
  assert.equal(save!.builds![0].building,'casa');
  assert.equal(save!.builds![0].done,true,'a casa já está pronta');
  assert.equal(save!.builds![0].mapId,'cena-luz');
  assert.equal(save!.houses?.homes['casa-da-mira']?.owner,'mira');
  const furniture=save!.houses!.homes['casa-da-mira'].furniture;
  assert.ok(furniture.some(f=>f.item==='cadeira'&&f.x===7&&f.y===9),'a cadeira entrou no cômodo');
  assert.ok(furniture.some(f=>f.item==='cama_simples'),'os móveis que vêm com a casa continuam lá');
  assert.equal(save!.store?.inventory.madeira,6);
  assert.equal(save!.store?.inventory.machado,1);
  assert.equal(report.save?.house,'casa-da-mira');
  assert.equal(report.save?.owner,'mira');
  assert.equal(report.save?.inventory,2);
  assert.ok(report.save!.furniture>=6,'5 do kit + a cadeira pedida');
  assert.equal(out.project.scene.packProps?.some(p=>p.id==='casa-da-mira')??false,false,'casa é obra, não arte solta');
  assert.ok(out.project.scene.blocked.some(c=>c.x===4&&c.y===3),'a casa fecha as células sólidas');
  assert.ok(out.project.scene.blocked.some(c=>c.x===7&&c.y===4),'até a última célula sólida');
  assert.doesNotThrow(()=>validateWorkspace(out),'o projeto de teste continua válido');
  assert.equal(JSON.stringify(w.project),before,'o projeto de origem fica intacto');
});

test('partida de teste impossível é recusada dizendo o motivo, sem cena quebrada',()=>{
  const w=houseWorkspace(),base={...scene(w),buildings:[]};
  const no=(save:object,re:RegExp)=>assert.throws(()=>buildTestScene(w,{...base,save}),re);
  no({inventory:[{item:'nao-existe',count:1}]},/Item desconhecido na mochila/);
  no({house:{id:'casa-da-mira',building:'armazem',x:3,y:2}},/não é casa/);
  no({house:{id:'casa-da-mira',building:'nao-existe',x:3,y:2}},/Construção desconhecida na casa de teste/);
  no({house:{id:'casa-da-mira',building:'casa',x:3,y:2,owner:'ninguem'}},/não está na cena/);
  no({house:{id:'casa-da-mira',building:'casa',x:3,y:2,furniture:[{item:'cadeira',x:0,y:0}]}},/não entrou na casa "casa-da-mira": Fora do cômodo/);
  no({house:{id:'casa-da-mira',building:'casa',x:3,y:2,furniture:[{item:'mesa_que_nao_existe',x:6,y:9}]}},/não entrou na casa/);
  no({house:{id:'casa-da-mira',building:'casa',x:11,y:9}},/não cabe no mapa/);
  assert.throws(()=>buildTestScene(w,{...base,checks:[{id:'y',type:'item-in-bag',item:'nao-existe'}]}),
    /não existe no projeto/);
});
