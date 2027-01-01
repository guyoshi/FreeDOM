import test from 'node:test';
import assert from 'node:assert/strict';
import {discoveryPresentation,missingToolGuide} from '../packages/runtime-phaser/discovery-ui.ts';
const base={selected:true,ordering:false,choices:false,queueFull:false,paused:false,placing:false,itemName:'Madeira',buildingName:'Bancada'};
test('the first selected resident gets a visible action with the resource count',()=>{
  const h={kind:'order',item:'wood',have:2,need:8} as const;
  const cue=discoveryPresentation(h,base);assert.equal(cue.target,'order');assert.match(cue.text,/Nova ordem/);assert.match(cue.text,/2\/8/);
  assert.equal(discoveryPresentation(h,{...base,selected:false}).target,'people');
  assert.equal(discoveryPresentation(h,{...base,ordering:true,hasTarget:true}).target,'resource');
  assert.equal(discoveryPresentation(h,{...base,ordering:true,choices:true}).target,'choice');
  assert.equal(discoveryPresentation(h,{...base,queueFull:true}).target,undefined);
  assert.equal(discoveryPresentation(h,{...base,paused:true}).target,'resume');
});
test('construction, abandoned work, craft and planting point to the relevant control',()=>{
  assert.equal(discoveryPresentation({kind:'build'},base).target,'build');
  assert.equal(discoveryPresentation({kind:'build',site:'site-1'},base).target,'site');
  assert.equal(discoveryPresentation({kind:'craft'},base).target,'craft');
  assert.equal(discoveryPresentation({kind:'bag'},base).target,'bag');
  assert.equal(discoveryPresentation({kind:'plant'},base).target,'inventory');
  assert.equal(discoveryPresentation({kind:'plant'},{...base,placing:true}).target,undefined);
  assert.equal(discoveryPresentation({kind:'sell'},base).target,'shop');
});

test('only an available tool actually requested by a resident is suggested',()=>{
  const people=[{id:'one',name:'One',missingItems:['axe']},{id:'two',name:'Two',missingItems:['pick','wood']}];
  const tools=new Set(['axe','pick']),stock={axe:1,pick:1,wood:3};
  assert.deepEqual(missingToolGuide(people,'two',tools,stock,''),{person:'two',name:'Two',item:'pick',holding:false});
  assert.deepEqual(missingToolGuide(people,'two',tools,stock,'axe'),{person:'one',name:'One',item:'axe',holding:true});
  assert.equal(missingToolGuide(people,'two',tools,stock,'wood'),undefined);
  assert.equal(missingToolGuide(people,'two',tools,{wood:3},''),undefined);
  assert.equal(missingToolGuide([{id:'one',name:'One',missingItems:[]}],'one',tools,stock,''),undefined);
});
