/** Cena de teste isolada (P140): o descritor vira um projeto de teste válido, sem tocar no
 *  projeto de origem, e todo pedido impossível é recusado pelo nome do problema. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame as islandGame, ILHA_PACK} from './fixtures/island-game.ts';
import {buildTestScene,parseTestScene,SCENE_OPS,testSceneSchema} from '../packages/core/test-scene.ts';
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
  for(const needed of ['map','buildings','props','objects','people','blocked','light','env.hour','sim','stops'])
    assert.ok(fields.includes(needed),'falta a operação '+needed);
});
