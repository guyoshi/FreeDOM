/** Ficha de jogo (C2): um JSON curto, aceito pelo schema, que vira um jogo jogável de verdade. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {exampleSpec,parseSpec,specSummary,specWorkspace} from '../packages/core/game-spec.ts';
import {validateWorkspace} from '../packages/core/authoring.ts';
import {Game} from '../packages/core/game.ts';
import {run} from '../tools/spec.ts';

/** A ficha de uma ilha pequena: chave no baú, portão que exige a chave, tesouro no fim. */
const ilha=()=>({
  schemaVersion:1,name:'Ilha das Conchas',about:'Achar a chave, abrir o portão e pegar o baú.',
  map:{width:14,height:10,ground:'grass'},
  items:[{id:'chave',name:'Chave',icon:'🔓',about:'Abre o portão.'},{id:'tesouro',name:'Tesouro',icon:'🏆'}],
  people:[{name:'Você',player:true},{name:'Bino',says:'A chave está no baú.',roams:2}],
  things:[
    {id:'bau-chave',name:'Baú velho',actions:[{name:'Abrir',work:3,gives:{item:'chave'}}]},
    {id:'portao',name:'Portão',actions:[{name:'Abrir com a chave',work:4,needs:{item:'chave'},says:'A passagem se abre!'}]},
    {id:'bau-tesouro',name:'Baú do fundo',actions:[{name:'Abrir',work:3,gives:{item:'tesouro'},says:'Você achou o tesouro!'}]}
  ]
});

test('schema da ficha: estrito, com padrão certo e erro que diz o campo',()=>{
  const spec=parseSpec(ilha());
  assert.equal(spec.things![0].actions[0].work,3,'trabalho padrão');
  assert.equal(spec.things![0].actions[0].once,true,'abre uma vez só por padrão');
  assert.equal(spec.things![0].actions[0].gives!.count,1,'um item por padrão');
  assert.throws(()=>parseSpec({schemaVersion:1,name:'X',people:[{name:'A',player:true,extra:1}]}),/people\.0: .*extra/,'campo desconhecido é erro com o nome');
  assert.throws(()=>parseSpec({schemaVersion:2,name:'X'}),/schemaVersion/,'versão errada não passa');
  assert.throws(()=>parseSpec({schemaVersion:1,name:'X',map:{width:4,height:4}}),/map\.width/,'mapa pequeno demais não passa');
  assert.throws(()=>parseSpec({schemaVersion:1,name:'X',things:[{id:'bau',name:'Baú',x:3,actions:[{name:'Abrir'}]}]}),/x e y andam juntos/,'meia posição não passa');
});

test('a ficha vira um jogo válido, com o que ela declarou e o resto do gênero',()=>{
  const w=specWorkspace(exampleSpec());
  assert.deepEqual(validateWorkspace(JSON.parse(JSON.stringify(w))),w,'sobrevive a ir e voltar em JSON');
  const s=specSummary(w);
  assert.equal(s.title,'Gruta do Tesouro');
  assert.deepEqual(s.people,['Você','Guia']);
  assert.deepEqual(s.things,['bau-mapa','bau-chave','portao','bau-tesouro'],'as coisas do gênero ficam quando a ficha não as declara');
  assert.equal(s.player?.id,'voce','o jogador herda o id do gênero: as receitas continuam ligadas');
  assert.ok(s.recipes.includes('vitoria'),'a receita do gênero segue no projeto');
  assert.ok(s.recipes.includes('fala-guia'),'a fala da ficha virou receita');
  assert.equal(w.project.metadata?.description,'Achar a chave, abrir o portão e pegar o tesouro — sem fome nem sono.');
  assert.equal(s.selfWilled,false,'a ficha desligou a vontade própria');
  assert.equal(w.project.scene.entities[1].eventId,'fala-guia','a fala está ligada ao morador');
});

test('ficha do zero: o portão recusa sem a chave, a chave abre e o tesouro entra na bolsa',()=>{
  const w=specWorkspace(ilha()),g=new Game(w.project,w.rules),events:any[]=[];
  const step=(n:number,until:()=>boolean=()=>false)=>{for(let i=0;i<n&&!until();i++)events.push(...g.tick());};
  const eff=()=>events.filter(e=>e.type==='action.effect').map(e=>e.effectId as string);
  const bag=()=>g.sim.agentsView['voce'].inventory;
  assert.equal(w.project.scene.width,14);assert.equal(w.project.scene.height,10);
  assert.equal(w.project.scene.entities[0].id,'voce');
  assert.ok(w.project.scene.objects?.every(o=>o.x<14&&o.y<10),'tudo nasceu dentro do mapa');
  // Sem a chave, o portão não abre.
  g.useObject('voce','portao','abrir-com-a-chave');step(80);
  assert.deepEqual(eff(),[]);assert.equal(bag().chave??0,0);
  // O baú entrega a chave; o portão a gasta e mostra a fala.
  g.useObject('voce','bau-chave','abrir');step(120,()=>(bag().chave??0)>0);
  assert.equal(bag().chave,1);
  g.useObject('voce','portao','abrir-com-a-chave');step(200,()=>eff().length>0);
  assert.deepEqual(eff(),['fala-portao-abrir-com-a-chave']);assert.equal(bag().chave,0);
  // O baú do fundo entrega o tesouro e sua fala.
  g.useObject('voce','bau-tesouro','abrir');step(200,()=>eff().length>1);
  assert.deepEqual(eff(),['fala-portao-abrir-com-a-chave','fala-bau-tesouro-abrir']);
  assert.equal(bag().tesouro,1);
});

test('life desliga fome, sono e vontade própria — e o morador não reclama mais',()=>{
  const w=specWorkspace({schemaVersion:1,name:'Ilha Calma',genre:'colonia',life:{hunger:false,sleep:false,selfWilled:false}});
  const s=specSummary(w);
  assert.equal(s.hunger,false);assert.equal(s.sleep,false);assert.equal(s.selfWilled,false);
  assert.equal(w.rules.autonomy.length,0);
  assert.deepEqual(w.project.scene.entities.map(e=>e.id),['voce','bia','teo'],'os moradores do gênero continuam');
  const g=new Game(w.project,w.rules);
  for(let i=0;i<600;i++)g.tick();
  const bia=g.sim.agentsView['bia']?.attributes??{};
  assert.equal(bia.food,700,'a comida não cai');
  assert.equal(bia.energy,800,'o cansaço não cai');
  // Sem desligar nada, a mesma colônia sente fome e sono.
  const solta=specWorkspace({schemaVersion:1,name:'Ilha Viva',genre:'colonia'}),g2=new Game(solta.project,solta.rules);
  for(let i=0;i<600;i++)g2.tick();
  assert.notEqual(g2.sim.agentsView['bia']?.attributes.food,700,'com fome ligada, a comida cai');
});

test('ficha com erro de autoria diz o que arrumar',()=>{
  assert.throws(()=>specWorkspace({schemaVersion:1,name:'X',people:[{name:'A',player:true},{name:'B',player:true}]}),/exatamente um jogador/);
  assert.throws(()=>specWorkspace({schemaVersion:1,name:'X',people:[{name:'A'}]}),/0/);
  assert.throws(()=>specWorkspace({schemaVersion:1,name:'X',items:[{id:'pao',name:'Pão',icon:'🥖',feeds:200}]}),/não tem fome/);
  assert.throws(()=>specWorkspace({schemaVersion:1,name:'X',things:[{id:'bau',name:'Baú',x:99,y:99,actions:[{name:'Abrir'}]}]}),/fora do mapa/);
  assert.throws(()=>specWorkspace({schemaVersion:1,name:'X',things:[{id:'bau',name:'Baú',actions:[{name:'Abrir',gives:{item:'nada'}}]}]}),/não está na lista de itens/);
  assert.throws(()=>specWorkspace({schemaVersion:1,name:'X',things:[{id:'bau',name:'Baú',actions:[{name:'Abrir'},{name:'abrir'}]}]}),/mesmo nome/);
});

test('CLI da ficha: schema, exemplo, conferir e construir',()=>{
  const schema=run(['schema']);
  assert.equal(schema.exit,0);
  assert.ok(JSON.parse(schema.text).properties.things,'o schema serve para um agente escrever a ficha');
  const example=run(['example']);
  assert.equal(example.exit,0);
  assert.equal(JSON.parse(example.text).genre,'aventura');
  assert.equal(run(['check']).exit,2,'falta o arquivo');
  assert.equal(run(['nada']).exit,2,'comando que não existe');
  assert.equal(run(['build','nao-existe.json']).exit,3,'arquivo que não existe');
});
