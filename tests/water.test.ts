import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';
import {isWater} from '../packages/core/fishing.ts';
import {collisionOf} from '../packages/core/collision.ts';

const d=()=>JSON.parse(readFileSync(new URL('../Projects/island-demo/island-demo.freedom.json',import.meta.url),'utf8'));
const g=()=>{const p=d();return new Game(p.project,p.rules,undefined,()=>.5);};

test('mar: só a primeira faixa dá pé; rio não dá',()=>{
  const game=g(),map=game.map,c=collisionOf(game.project,map),kind=(i:number)=>map.materials![i];
  let shallow=0;
  for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
    const i=y*map.width+x;
    if(c.wading(x,y)){shallow++;assert.equal(kind(i),'ilha:agua');assert.ok(c.passable({x,y}));assert.ok(c.mask(x,y)!==0);
      assert.ok([[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>!isWater(map,{x:x+dx,y:y+dy})));}
    else if(kind(i)==='ilha:rio'&&!map.overlays?.[i]&&!c.deck(x,y))assert.ok(!c.passable({x,y}));
  }
  assert.ok(shallow>100);
});

test('píer: dá para andar nas tábuas e pescar dos lados',()=>{
  const game=g(),c=collisionOf(game.project,game.map);
  for(let x=187;x<=191;x++)assert.ok(c.passable({x,y:99}),'tábua '+x);
  assert.ok(isWater(game.map,{x:191,y:98})&&isWater(game.map,{x:191,y:100}));
});

test('pescar longe da água é recusado',()=>{
  const game=g(),who=game.characters()[0]!;
  assert.throws(()=>game.sim.order({kind:'fish',agentId:who.id,x:who.x,y:who.y,waterX:who.x+9,waterY:who.y}),/perto da água/);
});
