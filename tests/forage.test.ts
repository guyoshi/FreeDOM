import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';
const file='Projects/island-demo/island-demo.freedom.json';
test('island residents feed themselves for days',{skip:!existsSync(file)},()=>{
  const d=JSON.parse(readFileSync(file,'utf8'));d.project.routine={startHour:8,dayLengthMs:240000,...d.project.routine};
  const g=new Game(d.project,d.rules,undefined,()=>0);
  let min=6000,meals=0,was=false;
  for(let i=0;i<6000;i++){g.tick();for(const a of Object.values<any>(g.sim.state().agents)){min=Math.min(min,a.attributes.food);if(a.eating&&!was)meals++;was=!!a.eating;}}
  console.log('min food',min,'meals',meals,Object.values<any>(g.sim.state().agents).map(a=>[a.attributes.food,JSON.stringify(a.inventory)]));
  assert.ok(min>0);
});
