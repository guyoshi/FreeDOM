import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,slug,gameTemplates} from '../packages/core/new-game.ts';
import {editScene,editMap} from '../packages/core/scene-editor.ts';
import {collisionOf} from '../packages/core/collision.ts';
import {findPath} from '../packages/core/pathfinding.ts';
import {validateProject} from '../packages/core/model.ts';
import {Simulation,migrateSave} from '../packages/core/simulation.ts';
import {Game} from '../packages/core/game.ts';
import {autotileIndex,parseRef} from '../packages/core/tileset.ts';

const sheet={id:'base',name:'Base',image:'data:image/png;base64,AAAA',tileSize:16,columns:8,rows:8,
  tiles:{'1':{mask:0xffff},'2':{edges:2},'3':{mask:0x0033},'4':{over:true},'5':{tag:'slow' as const}},autotiles:[{name:'Grama',index:16}]};
const base=()=>{const w=newGame('blank','Teste',8,6);w.project.tilesets=[structuredClone(sheet)];return w;};

test('every template is a valid playable game',()=>{
  for(const t of gameTemplates){const w=newGame(t.id,'Meu Jogo');const g=new Game(w.project,w.rules);assert.equal(g.playerId,'player');g.tick();}
  assert.equal(slug('Ação & Aventura 2'),'acao-aventura-2');assert.equal(slug('2048'),'jogo-2048');
});
test('tile masks, side passage and per-cell override block movement',()=>{
  const p=editScene(base().project,[{type:'tile.paint',x:2,y:1,tile:'ts-base-1',layer:'details'},{type:'tile.paint',x:4,y:1,tile:'ts-base-2',layer:'details'},{type:'tile.paint',x:6,y:1,tile:'ts-base-3',layer:'details'}]);
  const c=collisionOf(p);
  assert.equal(c.passable({x:2,y:1}),false);
  assert.equal(c.canStep({x:4,y:1},{x:5,y:1}),false,'east edge is closed');
  assert.equal(c.canStep({x:4,y:1},{x:4,y:2}),true);
  assert.equal(c.mask(6,1),0x33);assert.equal(c.passable({x:6,y:1}),false,'grid feet overlap the blocked upper-left quarter');
  assert.equal(c.boxFree(6,1,6.4,1.4),false);assert.equal(c.boxFree(6.6,1.6,6.9,1.9),true);
  const open=editScene(p,[{type:'mask.set',x:2,y:1,mask:0}]);
  assert.equal(collisionOf(open).passable({x:2,y:1}),true);
  const path=findPath({x:4,y:1},q=>q.x===5&&q.y===1,8,6,new Set(),c.canStep)!;
  assert.ok(path.length>1,'goes around the closed side');
});
test('autotile picks the piece from its neighbours',()=>{
  const p=editScene(base().project,[{type:'tile.auto',x:2,y:2,tileset:'base',index:16},{type:'tile.auto',x:3,y:2,tileset:'base',index:16}]);
  const at=(x:number,y:number)=>parseRef(p.scene.tiles[y*8+x])!.index;
  assert.equal(at(2,2),autotileIndex(16,8,2));assert.equal(at(3,2),autotileIndex(16,8,8));
});
test('layers, stamps and links survive validation and resize',()=>{
  let p=editScene(base().project,[{type:'prop.place',x:1,y:1,id:'tree',tileset:'base',index:8,w:2,h:3},{type:'tile.paint',x:0,y:0,tile:'ts-base-4',layer:'above'}]);
  assert.equal(p.scene.props![0].base,3);
  p=editScene(p,[{type:'scene.resize',width:10,height:8,fill:'grass'}]);
  assert.equal(p.scene.above!.length,80);assert.equal(p.scene.above![0],'ts-base-4');
  assert.throws(()=>editScene(p,[{type:'scene.resize',width:1,height:1,fill:'grass'}]));
  assert.throws(()=>validateProject({...p,tilesets:[]}),/Missing tileset/);
  assert.throws(()=>editScene(p,[{type:'link.set',x:0,y:0,id:'door',toScene:'nada',toX:0,toY:0}]),/Broken link/);
});
test('the player walks, crosses a link with its inventory and saves',()=>{
  const w=base();
  w.project.maps=[{id:'casa',width:5,height:5,tileSize:32,tiles:Array(25).fill('path'),blocked:[],entities:[]}];
  let p=editScene(w.project,[{type:'link.set',x:4,y:3,id:'door',toScene:'casa',toX:1,toY:1}]);
  p=editMap(p,'casa',[{type:'link.set',x:3,y:1,id:'back',toScene:p.scene.id,toX:3,toY:3}]);
  const g=new Game(p,w.rules);
  assert.deepEqual(g.position,{x:3,y:3});
  g.sim.setState('player','chapter','one');
  const events=g.move('right');
  assert.deepEqual(events.at(-1),{type:'map.entered',mapId:'casa'});
  assert.deepEqual(g.position,{x:1,y:1});assert.equal(g.sim.agentState('player')!.states.chapter,'one');
  const again=new Game(p,w.rules,g.save());
  assert.equal(again.mapId,'casa');assert.deepEqual(again.position,{x:1,y:1});
  again.move('right');again.move('right');
  assert.equal(again.mapId,p.scene.id);assert.deepEqual(again.position,{x:3,y:3});
  again.move('right');assert.equal(again.mapId,'casa','the door works twice');
});
test('interaction orders the object action and runs attached events',()=>{
  const w=newGame('rpg','Vila');
  const g=new Game(w.project,w.rules);
  assert.equal(g.interact().kind,'none');
  g.move('right');g.move('right');g.move('down');g.move('down');g.move('right');g.move('right');
  assert.deepEqual(g.position,{x:7,y:5});
  g.facing='right';assert.deepEqual(g.interact(),{kind:'order',label:'Abrir'});
  for(let i=0;i<4;i++)g.tick();
  assert.equal(g.sim.agentState('player')!.inventory.key,1);
  const talk=new Game(w.project,w.rules);talk.move('right');talk.move('right');talk.facing='right';
  assert.deepEqual(talk.interact(),{kind:'event',eventId:'boas-vindas',owner:'npc-1'});
});
test('the player never acts alone and old saves migrate',()=>{
  const w=newGame('farm','Sítio');
  w.rules.attributes[0].initial=10;
  const g=new Game(w.project,w.rules),start=g.position;
  for(let i=0;i<30;i++)g.tick();
  assert.deepEqual(g.position,start);
  const sim=new Simulation(w.project,w.rules),save=sim.snapshot();
  const old={...save,schemaVersion:1,agents:{player:{attributes:{energy:5},inventory:{},skills:{}}}};
  const restored=new Simulation(w.project,w.rules,old);
  assert.equal(restored.snapshot().schemaVersion,2);
  assert.equal(old.schemaVersion,1,'the original is untouched');
  assert.equal(migrateSave(save),save);
});
test('finishing an action can change a character state',()=>{
  const w=newGame('rpg','Vila');
  w.rules.objectTypes[0].interactions[0].sets={capitulo:'bau-aberto'};
  const sim=new Simulation(w.project,w.rules);
  sim.order({kind:'interact',agentId:'player',objectId:'chest-1',interaction:'open',priority:50});
  for(let i=0;i<30;i++)sim.tick();
  assert.equal(sim.agentState('player')!.states.capitulo,'bau-aberto');
});
