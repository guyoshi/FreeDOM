import test from 'node:test';
import assert from 'node:assert/strict';
import {Autosave} from '../packages/studio/autosave.ts';
import type {StorageLike} from '../packages/studio/autosave.ts';

function fakeStorage(seed: Record<string, string> = {}): StorageLike & {data: Map<string, string>} {
  const data = new Map(Object.entries(seed));
  return {data, getItem: k => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); }};
}
const parse = (raw: string) => {
  const value = JSON.parse(raw) as {title?: unknown};
  if (typeof value.title !== 'string') throw Error('invalid');
  return value as {title: string};
};
const serialize = (value: {title: string}) => JSON.stringify(value);

test('autosave saves, rotates a last-known-good backup and reports the time', () => {
  let now = 1_000_000;
  const storage = fakeStorage();
  const autosave = new Autosave(storage, 'doc', parse, serialize, () => now);
  assert.equal(autosave.save({title: 'Um'}), true);
  assert.equal(autosave.saveState.status, 'saved');
  now += 61_000;
  assert.equal(autosave.save({title: 'Dois'}), true);
  assert.equal(JSON.parse(storage.data.get('doc')!).title, 'Dois');
  assert.equal(JSON.parse(storage.data.get('doc:backup')!).title, 'Um');
});

test('corrupt autosave is preserved and the backup is recovered, never silently replaced', () => {
  const storage = fakeStorage({doc: '{broken', 'doc:backup': JSON.stringify({title: 'Backup bom'})});
  const autosave = new Autosave(storage, 'doc', parse, serialize, () => 5);
  assert.equal(autosave.load(() => ({title: 'Exemplo'})).title, 'Backup bom');
  assert.equal(autosave.saveState.status, 'recovered');
  assert.equal(storage.data.get('doc:corrupt'), '{broken');
  assert.equal(storage.data.get('doc'), '{broken');
});

test('quota failure is reported instead of pretending it saved', () => {
  const storage: StorageLike = {getItem: () => null, setItem: () => { throw Error('quota'); }};
  const autosave = new Autosave(storage, 'doc', parse, serialize, () => 5);
  assert.equal(autosave.save({title: 'Grande'}), false);
  assert.equal(autosave.saveState.status, 'error');
});
