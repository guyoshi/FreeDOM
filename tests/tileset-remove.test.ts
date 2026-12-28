import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from '../packages/core/new-game.ts';
import {removeTileset,tilesetUses} from '../packages/core/tileset-remove.ts';
import {validateProject} from '../packages/core/model.ts';
test('a new game ships with Ilha_Base, which cannot be removed; others erase their tiles',()=>{
  const project=newGame('blank','Teste').project;
  assert.equal(project.packs![0].name,'Ilha_Base');
  assert.throws(()=>removeTileset(project,'ilha'));
  project.packs!.push({...structuredClone(project.packs![0]),id:'extra',name:'Extra'});
  const size=project.scene.width*project.scene.height;
  project.scene.materials=Array(size).fill('');project.scene.materials[0]='extra:grama';project.scene.materials[1]='ilha:grama';
  assert.equal(tilesetUses(project,'extra'),1);
  removeTileset(project,'extra');
  assert.deepEqual([project.scene.materials[0],project.scene.materials[1],project.packs!.length],['','ilha:grama',1]);
  validateProject(project);
});
