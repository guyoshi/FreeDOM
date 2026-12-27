import test from 'node:test';
import assert from 'node:assert/strict';
import {actionsFor,bindingLabel,conflicts,controlsOf,controlsSchema,topDownControls} from '../packages/core/input.ts';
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
  const route=game.route({x:me.x+3,y:me.y})!;
  assert.equal(route.path.length,3);
  assert.equal(route.face,undefined);
  assert.equal(game.route({x:99,y:99}),null);
});
