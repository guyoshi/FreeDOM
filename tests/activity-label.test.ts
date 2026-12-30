import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ACTIVITY_PRIORITY as P,ActivityLabels,ambienceLabel,chooseActivity,sightingLabel} from '../packages/core/activity-label.ts';

const cand=(id:string,label:string,priority:number)=>({id,label,priority});

test('the strongest candidate wins, urgent over order over routine over sighting',()=>{
  const board=new ActivityLabels();
  assert.equal(board.label('a',[cand('idle','Anda ao acaso',P.idle),cand('s','Viu uma borboleta',P.sighting)],0),'Viu uma borboleta');
  assert.equal(board.label('b',[cand('s','Viu um passarinho',P.sighting),cand('r','Regando as plantas',P.routine)],0),'Regando as plantas');
  assert.equal(board.label('c',[cand('o','Cortando madeira',P.order),cand('u','Pedindo comida',P.urgent)],0),'Pedindo comida');
});

test('a line holds for a few seconds instead of flickering between near equals',()=>{
  const board=new ActivityLabels();
  assert.equal(board.label('a',[cand('s','Viu uma borboleta',P.sighting)],0),'Viu uma borboleta');
  // A bird shows up a tick later: the butterfly finishes its line first.
  assert.equal(board.label('a',[cand('t','Viu um passarinho',P.sighting)],1),'Viu uma borboleta');
  assert.equal(board.label('a',[cand('t','Viu um passarinho',P.sighting)],20),'Viu um passarinho');
});

test('urgent and clearly stronger doings cut in at once',()=>{
  const board=new ActivityLabels();
  board.label('a',[cand('s','Admirando o mar',P.ambience)],0);
  assert.equal(board.label('a',[cand('o','Pescando',P.order)],1),'Pescando');
  assert.equal(board.label('a',[cand('u','Exausto',P.urgent)],2),'Exausto');
});

test('the same doing keeps its place, and an ended line finishes its hold',()=>{
  let shown=chooseActivity(undefined,[cand('r','Conversando com Mira',P.social)],0);
  shown=chooseActivity(shown,[cand('r','Conversando com Mira',P.social),cand('s','Viu uma borboleta',P.sighting)],5);
  assert.equal(shown?.label,'Conversando com Mira');assert.equal(shown?.since,0);
  shown=chooseActivity(shown,[cand('i','Anda ao acaso',P.idle)],6);
  assert.equal(shown?.label,'Conversando com Mira','still finishing');
  shown=chooseActivity(shown,[cand('i','Anda ao acaso',P.idle)],30);
  assert.equal(shown?.label,'Anda ao acaso');
});

test('sighting lines come from the behaviour catalogue, with game overrides',()=>{
  assert.equal(sightingLabel({id:'borboleta-azul',behavior:'flit'}),'Viu uma borboleta');
  assert.equal(sightingLabel({id:'gaivota',behavior:'gull'}),'Olhando as gaivotas');
  assert.equal(sightingLabel({id:'x',behavior:'flit'},{x:'Viu a borboleta azul'}),'Viu a borboleta azul');
  assert.equal(sightingLabel({id:'y',behavior:'???'}),'Viu um bichinho');
});

test('ambience reads the place and hour, and rotates slowly per resident',()=>{
  const sea={hour:18,weather:'clear',dark:false,nearWater:true,nearFlowers:false,nearTree:false,nearFire:false};
  assert.equal(ambienceLabel('a',0,sea),'Vendo o pôr do sol no mar');
  const night={...sea,hour:22,dark:true,nearWater:false};
  assert.match(ambienceLabel('a',0,night)!,/estrelas|vagalumes/);
  const plain={hour:10,weather:'clear',dark:false,nearWater:false,nearFlowers:false,nearTree:false,nearFire:false};
  assert.equal(ambienceLabel('a',0,plain),undefined,'nothing around, no invented line');
  assert.equal(ambienceLabel('a',0,sea),ambienceLabel('a',100,sea),'same window, same line');
});
