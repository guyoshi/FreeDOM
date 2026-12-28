import test from 'node:test';
import assert from 'node:assert/strict';
import {collisionOf} from '../packages/core/collision.ts';
import {editMap} from '../packages/core/scene-editor.ts';
import {createWorkspace} from '../packages/core/authoring.ts';

const room=()=>createWorkspace({id:'holes',title:'Buracos',width:3,height:1,tileSize:32,mobile:false}).project;

test('erased ground is not walkable, but a blank draft map is',()=>{
  const p=room();
  assert.equal(collisionOf(p).passable({x:1,y:0}),true);
  p.scene.tiles=['grass','','grass'];
  const c=collisionOf(p);
  assert.equal(c.passable({x:0,y:0}),true);
  assert.equal(c.passable({x:1,y:0}),false);
  p.scene.overlays=['','pack:bridge',''];
  assert.equal(collisionOf(p).passable({x:1,y:0}),true);
});

test('a map keeps and removes its background image',()=>{
  const p=room();
  const image='data:image/webp;base64,AAAA';
  const set=editMap(p,p.scene.id,[{type:'scene.background',image}]);
  assert.equal(set.scene.background,image);
  assert.equal(editMap(set,set.scene.id,[{type:'scene.background',image:''}]).scene.background,undefined);
});
