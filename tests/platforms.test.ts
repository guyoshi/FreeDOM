import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mobileEnabled, validateProject} from '../packages/core/model.ts';
import {createWorkspace, editWorkspace, inspectWorkspace} from '../packages/core/authoring.ts';
import {newGame} from '../packages/core/new-game.ts';

test('mobile version is opt-in project configuration, off by default', () => {
  const desktop = createWorkspace({id: 'desktop-game', title: 'Desktop', width: 8, height: 8});
  assert.equal(desktop.project.platforms?.mobile, false);
  assert.equal(mobileEnabled(desktop.project), false);
  assert.equal(inspectWorkspace(desktop).platforms.mobile, false);

  const mobile = createWorkspace({id: 'mobile-game', title: 'Mobile', width: 8, height: 8, mobile: true});
  assert.equal(mobileEnabled(mobile.project), true);

  const toggled = editWorkspace(desktop, [{type: 'project.platforms', mobile: true}]).workspace;
  assert.equal(mobileEnabled(toggled.project), true);
  assert.equal(mobileEnabled(editWorkspace(toggled, [{type: 'project.platforms', mobile: false}]).workspace.project), false);
});

test('old projects without platforms stay valid and desktop-only; new games default to desktop', () => {
  const old = createWorkspace({id: 'old-game', title: 'Old', width: 8, height: 8}).project;
  delete old.platforms;
  validateProject(old);
  assert.equal(mobileEnabled(old), false);
  assert.equal(newGame('blank', 'Sem celular').project.platforms?.mobile, false);
  assert.equal(newGame('blank', 'Com celular', 20, 14, true).project.platforms?.mobile, true);
});

test('creator game example has no mobile version and phone UI is conditional', () => {
  const example = JSON.parse(readFileSync('examples/island/project.json', 'utf8'));
  assert.equal(example.platforms.mobile, false);
  const uiView = readFileSync('packages/studio/ui-view.ts', 'utf8');
  assert.match(uiView, /mobile\?frame\('Celular','ui-phone'\):null/);
  const runtime = readFileSync('packages/runtime-phaser/game.ts', 'utf8');
  assert.match(runtime, /mobileEnabled\(doc\.project\)&&/);
});
