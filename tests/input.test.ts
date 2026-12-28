import test from 'node:test';
import assert from 'node:assert/strict';
import {actionsFor,bindingLabel,conflicts,controlsOf,controlsSchema,padButton,topDownControls} from '../packages/core/input.ts';
import {newGame} from '../packages/core/new-game.ts';
import {validateProject} from '../packages/core/model.ts';
import {editScene} from '../packages/core/scene-editor.ts';
import {Game} from '../packages/core/game.ts';
test('top-down preset is valid, has no conflicts and projects without controls use it',()=>{
  const preset=controlsSchema.parse(topDownControls());
  assert.deepEqual(conflicts(preset),[]);
  const project=newGame('blank','P',8,8).project;
  assert.deepEqual(controlsOf(project),preset);
  validateProject({...project,controls:preset});
  assert.deepEqual(actionsFor(preset,'key:KeyE'),['interact']);
  assert.equal(bindingLabel('pad:b0'),'Controle: A');
});
test('custom actions, conflicts and invalid input codes',()=>{
  const c=topDownControls();c.actions.push({id:'pulo',name:'Pulo',bindings:['key:KeyE'],eventId:'salto',when:'hold'});
  assert.deepEqual(conflicts(controlsSchema.parse(c))[0].names,['Interação','Pulo']);
  assert.throws(()=>controlsSchema.parse({clickToMove:true,actions:[{id:'x',name:'X',bindings:['voz:pular']}]}));
  assert.throws(()=>controlsSchema.parse({clickToMove:true,actions:[c.actions[0],c.actions[0]]}));
});
test('click to walk routes around walls and stops beside a target',()=>{
  const w=newGame('blank','P',8,8);
  const game0=new Game(w.project,w.rules),me=game0.position;
  const project=editScene(w.project,[{type:'light.point',x:0,y:0,radius:1,color:'#ffffff'}]);
  const game=new Game(project,w.rules);
  const route=game.route({x:me.x,y:me.y+3})!;
  assert.equal(route.path.length,3);
  assert.equal(route.face,undefined);
  assert.equal(game.route({x:99,y:99}),null);
});
test('pad bindings follow the printed letter on Nintendo controllers',()=>{
  const nintendo='Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)',xbox='Xbox 360 Controller (XInput STANDARD GAMEPAD)';
  // Right button: A on Nintendo, B on Xbox.
  assert.equal(padButton(nintendo,1),0);assert.equal(padButton(xbox,1),1);
  assert.deepEqual([0,1,2,3,4,12].map(i=>padButton(nintendo,i)),[1,0,3,2,4,12]);
});
