import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';
const file=JSON.parse(readFileSync('Projects/island-demo/island-demo.freedom.json','utf8'));

test('a far order warns once, and the walk counts as practice',()=>{
  const g=new Game(file.project,file.rules),who=g.characters().find(c=>!c.hidden)!;
  const sim=(g as unknown as {sim:{order:(i:unknown)=>number;tick:()=>{type:string;tiles?:number}[];state:()=>{agents:Record<string,unknown>};place:(id:string,to:{x:number;y:number})=>boolean}}).sim;
  sim.place(who.id,{x:who.x,y:who.y});
  sim.order({kind:'move',agentId:who.id,x:who.x,y:who.y-70,priority:100});
  const events=[];for(let i=0;i<400;i++)events.push(...sim.tick());
  assert.equal(events.filter(e=>e.type==='walk.long').length,1);
  const a=sim.state().agents[who.id] as unknown as {train?:{done:Record<string,number>}};
  assert.ok((a.train?.done.caminhada??0)>20);
});
