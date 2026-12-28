import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Simulation} from '../packages/core/simulation.ts';
const json=(file:string)=>JSON.parse(readFileSync(new URL('../examples/island/'+file,import.meta.url),'utf8'));
test('an action with an effect reports it when it completes',()=>{
  const project=json('project.json'),rules=json('rules.json');
  const object=project.scene.objects[0],type=rules.objectTypes.find((t:{id:string})=>t.id===object.type),action=type.interactions[0];
  action.effectId='fx-colheita';action.requires=[];
  const sim=new Simulation(project,rules),agent=project.scene.entities[0].id;
  sim.order({kind:'interact',agentId:agent,objectId:object.id,interaction:action.id,priority:100,repeat:1});
  const found=[];for(let i=0;i<200;i++)found.push(...sim.tick().filter(e=>e.type==='action.effect'));
  assert.deepEqual(found[0],{type:'action.effect',effectId:'fx-colheita',entityId:agent});
});
