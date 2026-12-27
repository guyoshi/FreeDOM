import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkspace,editWorkspace} from '../packages/core/authoring.ts';
import {ensureBaseTileset} from '../packages/core/base-tileset.ts';
import {projectSettings} from '../packages/core/model.ts';
import type {Project} from '../packages/core/model.ts';

test('new projects start with the base tileset and project settings, not flat colors', () => {
  const w = createWorkspace({id: 'jogo', title: 'Jogo', width: 4, height: 3});
  assert.equal(w.project.tilesets?.[0].id, 'base');
  assert.ok(w.project.scene.tiles.every(t => t === 'ts-base-0'));
  assert.deepEqual(projectSettings(w.project), {language: 'pt-BR', resolution: {width: 1920, height: 1080}, pixelArt: true});
});

test('legacy named tiles migrate to base tiles and other tilesets can coexist', () => {
  const project: Project = {schemaVersion: 1, id: 'old', title: 'Old', scene: {id: 'main', width: 3, height: 1, tileSize: 48, tiles: ['grass', 'sand', 'water'], blocked: [], entities: []}};
  ensureBaseTileset(project);
  assert.deepEqual(project.scene.tiles, ['ts-base-0', 'ts-base-3', 'ts-base-5']);
  ensureBaseTileset(project);
  assert.equal(project.tilesets?.filter(t => t.id === 'base').length, 1);
});

test('authoring can set title, settings, metadata and the starting scene', () => {
  const w = createWorkspace({id: 'jogo', title: 'Jogo', width: 4, height: 3});
  w.project.maps = [{id: 'vila', width: 2, height: 2, tileSize: 48, tiles: Array(4).fill('ts-base-0'), blocked: [], entities: []}];
  const result = editWorkspace(w, [
    {type: 'project.title', title: 'Ilha Viva'},
    {type: 'project.startScene', sceneId: 'vila'},
    {type: 'project.settings', settings: {language: 'en-GB', resolution: {width: 960, height: 540}, pixelArt: true}},
    {type: 'project.metadata', metadata: {author: 'Gui', version: '0.2.0', description: 'Simulador de ilha'}}
  ]);
  assert.equal(result.workspace.project.title, 'Ilha Viva');
  assert.equal(result.workspace.project.scene.id, 'vila');
  assert.equal(result.workspace.project.settings?.language, 'en-GB');
  assert.equal(result.workspace.project.metadata?.author, 'Gui');
});
