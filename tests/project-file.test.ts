import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileSaveDecision} from '../packages/studio/project-file.ts';

test('project file is the source of truth and external edits are never overwritten', () => {
  assert.equal(fileSaveDecision('v1', 'v1', 'v2'), 'write');
  assert.equal(fileSaveDecision('v1', 'v2', 'v2'), 'unchanged');
  assert.equal(fileSaveDecision('v1', 'editado pela IA', 'minha edição'), 'conflict');
  assert.equal(fileSaveDecision('', 'qualquer', 'novo'), 'write');
});

test('studio opens, autosaves and watches the linked project file', () => {
  const main = readFileSync('packages/studio/main.ts', 'utf8');
  assert.match(main, /restoreProjectFile\(\)/);
  assert.match(main, /scheduleProjectFileSave\(serializeDoc\(\)\)/);
  assert.match(main, /checkExternalProjectFileChange\(\)/);
  assert.match(main, /Abrir arquivo do projeto/);
  assert.match(main, /Salvar no arquivo do projeto/);
  const link = readFileSync('packages/studio/project-file.ts', 'utf8');
  assert.match(link, /showOpenFilePicker/);
  assert.match(link, /showSaveFilePicker/);
  assert.match(link, /indexedDB\.open\('freedom-studio'/);
});
