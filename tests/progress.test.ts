import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';
import {gain,levelOf,progressSchema} from '../packages/core/progress.ts';
const file=JSON.parse(readFileSync('Projects/island-demo/island-demo.freedom.json','utf8'));
const rules=progressSchema.parse(file.project.settings.progress);
test('the first time of a thing is worth a lot, repeats little, and much repetition less',()=>{
  const s={xp:0,done:{} as Record<string,number>};
  assert.equal(gain(rules,s,'pescar','peixe'),30);
  assert.equal(gain(rules,s,'pescar','peixe'),4);
  assert.equal(gain(rules,s,'pescar','carpa'),30);
  for(let i=0;i<20;i++)gain(rules,s,'pescar','peixe');
  assert.equal(gain(rules,s,'pescar','peixe'),1);
  assert.equal(gain(rules,s,'unknown'),0);
  assert.equal(levelOf(rules,rules.levels[1]),2);
});
test('finished work adds to the island level and survives a save',()=>{
  const g=new Game(file.project,file.rules),who=g.characters().find(c=>!c.hidden)!.id;
  assert.equal(g.experience()!.xp,0);
  const me=g.sim.state().world.entities.find(e=>e.id===who)!;
  const first=g.gatherTargets('coletar').sort((a,b)=>Math.hypot(a.x-me.x,a.y-me.y)-Math.hypot(b.x-me.x,b.y-me.y))[0];
  g.orderGathering(who,'coletar',first.id);
  for(let i=0;i<4000&&g.experience()!.xp<12;i++)g.tick();
  assert.ok(g.experience()!.xp>=12);
  const again=new Game(file.project,file.rules,JSON.parse(JSON.stringify(g.save())));
  assert.equal(again.experience()!.xp,g.experience()!.xp);
});
