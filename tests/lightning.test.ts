import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';
import {newStorm,stormTick,BOLT_WAIT} from '../packages/core/lightning.ts';

const blow=(s:ReturnType<typeof newStorm>,period:number,chance=0)=>{for(let i=0;i<BOLT_WAIT+2;i++)stormTick(s,true,period,'seed',chance);};

test('the first storm always strikes; later ones follow the chance',()=>{
  const s=newStorm();blow(s,10);
  assert.equal(s.count,1);assert.equal(s.wait,0);
  delete s.wait;blow(s,11);
  assert.equal(s.count,1,'the same storm going on');assert.equal(s.wait,undefined);
  stormTick(s,false,12,'seed',0);blow(s,14);
  assert.equal(s.count,2);assert.equal(s.wait,undefined);
  stormTick(s,false,15,'seed',100);blow(s,17,100);
  assert.equal(s.wait,0);
});

test('a due bolt fells the nearest tree once and is kept in the save',()=>{
  const file=JSON.parse(readFileSync('Projects/island-demo/island-demo.freedom.json','utf8'));
  const g=new Game(file.project,file.rules,{...new Game(file.project,file.rules).save(),storm:{count:1,period:0,wait:0}});
  const trees=()=>(g.map.packProps??[]).filter(p=>file.project.settings.lightning.props.includes(p.pack+':'+p.prop));
  const before=trees(),near={x:before[0].x,y:before[0].y};
  assert.equal(g.strikeDue,true);
  const hit=g.strike(near);
  assert.ok(hit);assert.equal(trees().length,before.length-1);assert.equal(g.strikeDue,false);assert.equal(g.strike(near),undefined);
  const again=new Game(file.project,file.rules,g.save());
  assert.equal((again.map.packProps??[]).filter(p=>p.id===hit.source.id).length,0);
});
