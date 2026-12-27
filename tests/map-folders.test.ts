import test from 'node:test';
import assert from 'node:assert/strict';
import {folderList,moveMap,renameFolder} from '../packages/core/map-folders.ts';
import type {Project} from '../packages/core/model.ts';

const project=()=>({scene:{id:'a'},maps:[{id:'b',folder:'Vila/Casas'}]}) as unknown as Project;
test('folders organise maps without ever losing one',()=>{
  const p=project();
  assert.deepEqual(folderList(p),['Vila','Vila/Casas']);
  moveMap(p,'a','Vila');renameFolder(p,'Vila','Cidade');
  assert.equal(p.scene.folder,'Cidade');assert.equal(p.maps![0].folder,'Cidade/Casas');
  renameFolder(p,'Cidade','');
  assert.equal(p.scene.folder,undefined);assert.equal(p.maps![0].folder,'Casas');
  moveMap(p,'b','');
  assert.deepEqual(folderList(p),['Casas']);
});
