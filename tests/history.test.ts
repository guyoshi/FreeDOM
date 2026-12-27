import test from 'node:test';
import assert from 'node:assert/strict';
import {History} from '../packages/core/history.ts';
import {createWorkspace} from '../packages/core/authoring.ts';
import {editMap} from '../packages/core/scene-editor.ts';

test('history is bounded by steps and bytes', () => {
  const h = new History({n: 0}, 3);
  for (let n = 1; n <= 10; n++) h.commit({n});
  assert.equal(h.depth, 3);
  h.undo(); h.undo(); h.undo();
  assert.equal(h.current.n, 7);
  assert.equal(h.canUndo, false);
  h.redo();
  assert.equal(h.current.n, 8);
  const big = new History({text: 'a'.repeat(100)}, 50, 250);
  big.commit({text: 'b'.repeat(100)});
  big.commit({text: 'c'.repeat(100)});
  big.commit({text: 'd'.repeat(100)});
  assert.ok(big.depth <= 2);
});

test('new maps and expanded area start blank, not grass', () => {
  const w = createWorkspace({id: 'jogo', title: 'Jogo', width: 2, height: 2});
  assert.ok(w.project.scene.tiles.every(t => t === ''));
  const grown = editMap(w.project, 'main', [{type: 'scene.resize', width: 3, height: 2, fill: ''}]);
  assert.equal(grown.scene.tiles[2], '');
  assert.equal(grown.scene.tiles[5], '');
});
