import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from './fixtures/island-game.ts';
import {Game} from '../packages/core/game.ts';
import {areaAt,biting,isWater} from '../packages/core/fishing.ts';

const make=()=>{
  const w=newGame('blank','Lago',16,8);w.project.scene.entities=w.project.scene.entities.filter(e=>e.id!=='npc-2');w.project.scene.entities.forEach(e=>delete e.behavior);
  const materials=Array<string>(16*8).fill('ilha:areia');
  for(let y=0;y<8;y++)for(let x=12;x<16;x++)materials[y*16+x]='ilha:agua';
  w.project.scene.materials=materials;
  w.project.scene.blocked=materials.flatMap((m,i)=>m==='ilha:agua'?[{x:i%16,y:Math.floor(i/16)}]:[]);
  return w;
};
test('a click on water sends the character to the shore, where it fishes into its own bag',()=>{
  const w=make(),g=new Game(w.project,w.rules),id=g.sim.state().world.entities[1].id;
  assert.ok(isWater(g.map,{x:13,y:3}));
  assert.throws(()=>g.fish(id,{x:1,y:1}),/água/);
  g.fish(id,{x:13,y:3});
  let got=0,missed=0;
  for(let i=0;i<400&&!got;i++)for(const e of g.tick()){if(e.type==='items.collected')got+=e.items[0].count;if(e.type==='fish.missed')missed++;}
  assert.ok(got===1||missed===5);
  const me=g.sim.state().world.entities.find(e=>e.id===id)!;
  assert.equal(me.x,11,'stands on the shore next to the water');
  if(got){assert.equal(g.sim.state().agents[id].inventory.peixe,1);assert.equal(g.sim.state().agents[id].train!.done.pesca,1);}
});
test('the cast, the wait and the fight happen in order, and a full bag refuses the fish',()=>{
  const w=make(),g=new Game(w.project,w.rules),id=g.sim.state().world.entities[1].id;
  g.fish(id,{x:12,y:3});
  const phases:string[]=[];
  for(let i=0;i<200&&phases.at(-1)!=='reel';i++){g.tick();const f=g.sim.fishing(id);if(f&&phases.at(-1)!==f.phase)phases.push(f.phase);}
  assert.deepEqual(phases,['cast','wait','reel']);
  const full=new Game(w.project,w.rules);
  for(let i=0;i<9;i++)full.sim.changeItem(id,'coisa-'+i,1);
  full.fish(id,{x:12,y:3});
  let reason='';for(let i=0;i<60&&!reason;i++)for(const e of full.tick())if(e.type==='order.failed')reason=e.reason;
  assert.equal(reason,'mochila cheia');
});
test('the fish passes from the character to the player and back, within the slots',()=>{
  const w=make();w.project.economy={currencies:[],items:[],inventory:{slots:1},warehouse:{slots:4}};
  const g=new Game(w.project,w.rules),id=g.sim.state().world.entities[1].id;
  g.sim.changeItem(id,'peixe',3);
  g.exchangeItems(id,'bag',{peixe:2});
  assert.equal(g.store!.inventory.peixe,2);assert.equal(g.sim.state().agents[id].inventory.peixe,1);
  g.exchangeItems(id,'inventory',{peixe:1});
  assert.equal(g.sim.state().agents[id].inventory.peixe,2);
  g.sim.changeItem(id,'pedra',1);
  assert.throws(()=>g.exchangeItems(id,'bag',{pedra:1}),/cheio/);
  assert.equal(g.sim.state().agents[id].inventory.pedra,1,'a refused pass changes nothing');
});
test('a fish may ask for a named water, a month, an hour and a sky',()=>{
  const waters=[{id:'lagoa',name:'Lagoa',map:'m',x:2,y:2,w:2,h:2},{id:'mar',name:'Mar',map:'m',in:['a:agua'],x:0,y:0,w:9,h:9}];
  assert.equal(areaAt(waters,'m',{x:3,y:3},'a:agua'),'lagoa','the first of the list counts');
  assert.equal(areaAt(waters,'m',{x:4,y:3},'a:agua'),'mar');
  assert.equal(areaAt(waters,'m',{x:4,y:3},'a:rio'),undefined);assert.equal(areaAt(waters,'n',{x:3,y:3}),undefined);
  const table=[{item:'x',weight:1},{item:'y',weight:1,areas:['mar'],months:[1,2],weather:['rain' as const]}];
  const at=(around:object)=>biting(table,undefined,12,around)!.map(s=>s.item).join('');
  assert.equal(at({area:'mar',month:2,weather:'rain'}),'xy');
  for(const no of [{area:'lagoa',month:2,weather:'rain'},{area:'mar',month:3,weather:'rain'},{area:'mar',month:2,weather:'clear'},{month:2,weather:'rain'}])assert.equal(at(no),'x');
  assert.equal(at({area:'mar'}),'xy','a game without calendar or weather ignores those conditions');
});
