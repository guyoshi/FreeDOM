import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game,TICK_MS} from '../packages/core/game.ts';
import {EventRunner,validateRecipe} from '../packages/core/events.ts';
import type {EventPort,EventStep} from '../packages/core/events.ts';
import {worldPort} from '../packages/core/event-world.ts';
const json=(f:string)=>JSON.parse(readFileSync(new URL('../examples/island/'+f,import.meta.url),'utf8'));
function setup(){
  const project=json('project.json'),rules=json('rules.json');
  rules.attributes.push({id:'vida',max:10,initial:10,perTick:0});
  const game=new Game(project,rules),runner=new EventRunner(),toasts:string[]=[],choices:string[]=[];
  game.variables=()=>runner.read();
  const port:EventPort={...worldPort(game,{changed(){}}),showDialogue:async()=>{},focusCamera:async()=>{},resetCamera:async()=>{},wait:async()=>{},
    showToast:t=>{toasts.push(t);},chooseDialogue:async()=>choices.shift()??'leave',askInput:async()=>'Gui'};
  const run=(steps:unknown[],library:unknown[]=[])=>runner.run({id:'root',steps:steps as EventStep[]},port,[...game.map.entities.map(e=>e.id)],library);
  const vars=()=>Object.fromEntries(runner.snapshot().values.map(v=>[v.key,v.value]));
  const other=game.map.entities.find(e=>e.id!==game.playerId)!.id;
  return {project,rules,game,runner,run,vars,toasts,choices,other,port};
}
const present=(g:Game,id:string)=>g.characters().some(c=>c.id===id);
test('hide, show, create and remove survive saving and loading',async()=>{
  const {project,rules,game,run,other,runner}=setup();
  await run([{action:'scene.show',targetId:other,visible:false}]);assert.equal(present(game,other),false);
  await run([{action:'scene.create',newId:'gato',kind:'character',name:'Gato',x:2,y:2},{action:'move.face',entityId:'gato',direction:'down'}].slice(0,1));
  assert.ok(present(game,'gato'));
  const loaded=new Game(project,rules,game.save(runner.snapshot()));
  assert.equal(present(loaded,other),false);assert.ok(present(loaded,'gato'));
  await run([{action:'scene.show',targetId:other,visible:true},{action:'scene.remove',targetId:'gato'}]);
  assert.ok(present(game,other));assert.equal(present(game,'gato'),false);
  await run([{action:'scene.remove',targetId:other}]);
  assert.equal(present(new Game(project,rules,game.save()),other),false);
});
test('items, rewards, health and shop use the inventory',async()=>{
  const {game,run,vars,choices}=setup();
  await run([{action:'item.give',item:'moeda',count:12},{action:'item.take',item:'moeda',count:99,storeAs:'deu'},{action:'item.take',item:'moeda',count:2,storeAs:'deu2'},
    {action:'attribute.change',attribute:'vida',delta:-4,storeAs:'hp'},{action:'attribute.change',attribute:'vida',delta:100}]);
  assert.equal(vars().deu,false);assert.equal(vars().deu2,true);assert.equal(vars().hp,6);assert.equal(game.worldValues().get('attr-vida'),10);
  choices.push('offer-0','offer-0','offer-0');
  await run([{action:'shop.open',title:'Loja',currency:'moeda',offers:[{item:'semente',name:'Semente',price:4,count:2}]}]);
  assert.equal(game.worldValues().get('item-moeda'),2);assert.equal(game.worldValues().get('item-semente'),4);
});
test('conditions see items and the hour; missions are variables; maths and repetition work',async()=>{
  const {run,vars,toasts}=setup();
  const library=[{id:'soma',steps:[{action:'state.math',key:'n',op:'add',value:2}]},{id:'sim',steps:[{action:'state.set',key:'ok',value:true}]}];
  await run([{action:'item.give',item:'chave',count:1},
    {action:'event.branch',condition:{op:'all',conditions:[{op:'gte',key:'item-chave',value:1},{op:'gte',key:'game-hour',value:0},{op:'eq',key:'item-nada',value:0}]},then:'sim'},
    {action:'flow.repeat',recipeId:'soma',times:5},{action:'flow.random',recipes:['soma']},
    {action:'random.number',min:3,max:3,storeAs:'r'},{action:'input.text',title:'Nome',text:'Quem?',maxLength:10,storeAs:'nome'},
    {action:'quest.start',questId:'q',title:'Achar {nome}'},{action:'quest.task',questId:'q',taskId:'a',done:true},{action:'quest.finish',questId:'q',title:'Q',result:'done'},
    {action:'unlock.set',unlockId:'barco',unlocked:true}],library);
  assert.deepEqual(vars(),{ok:true,n:12,r:3,nome:'Gui','quest-q':'done','quest-q.a':true,'unlock-barco':true});
  assert.equal(toasts[0],'Nova missão: Achar Gui');
});
test('timers fire during play and NPC behaviour can change',async()=>{
  const {game,run,other}=setup();
  const library=[{id:'tocou',steps:[]}];
  await run([{action:'timer.start',timerId:'t',seconds:1,recipeId:'tocou',repeat:false},{action:'npc.freeze',frozen:true},{action:'npc.behavior',entityId:other,behavior:'wander'}],library);
  const fired=[];for(let i=0;i<Math.ceil(1000/TICK_MS)*3;i++)fired.push(...game.tick().filter(e=>e.type==='event.trigger'));
  assert.equal(fired.length,1);
  const at=game.actorCell(other);for(let i=0;i<40;i++)game.tick();assert.deepEqual(game.actorCell(other),at);
  assert.throws(()=>validateRecipe({id:'x',steps:[{action:'timer.start',timerId:'t',seconds:1,recipeId:'nada',repeat:true}]}),/Unknown recipe/);
});
