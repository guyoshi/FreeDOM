import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from './fixtures/island-game.ts';
import {removeTileset,tilesetUses} from '../packages/core/tileset-remove.ts';
import {validateProject} from '../packages/core/model.ts';
test('the engine base tileset cannot be removed; a removed pack erases its tiles',()=>{
  const project=newGame('blank','Teste').project;
  assert.equal(project.packs![0].name,'Ilha_Base');
  assert.throws(()=>removeTileset(project,'base'));
  project.packs!.push({...structuredClone(project.packs![0]),id:'extra',name:'Extra'});
  const size=project.scene.width*project.scene.height;
  project.scene.materials=Array(size).fill('');project.scene.materials[0]='extra:grama';project.scene.materials[1]='ilha:grama';
  assert.equal(tilesetUses(project,'extra'),1);
  removeTileset(project,'extra');
  assert.deepEqual([project.scene.materials[0],project.scene.materials[1],project.packs!.length],['','ilha:grama',1]);
  validateProject(project);
});
