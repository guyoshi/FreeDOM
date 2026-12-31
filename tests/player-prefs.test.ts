import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaultPlayerPrefs,loadPlayerPrefs} from '../packages/core/player-prefs.ts';

const load=(raw:unknown)=>loadPlayerPrefs({getItem:()=>JSON.stringify(raw),setItem(){}});

test('menus start classic and old settings keep working',()=>{
  assert.equal(defaultPlayerPrefs().menuStyle,'classico');
  assert.equal(load({}).menuStyle,'classico');
  assert.equal(load({uiScale:115}).menuStyle,'classico');
});
test('alternative menus persist and junk falls back to classic',()=>{
  assert.equal(load({menuStyle:'alternativo'}).menuStyle,'alternativo');
  assert.equal(load({menuStyle:'vidro'}).menuStyle,'classico');
});
test('alternative menus are glass over a blurred scene, light quality drops the blur',()=>{
  const css=readFileSync(new URL('../packages/runtime-phaser/game-hud.css',import.meta.url),'utf8');
  assert.match(css,/\.gh\.gh-glass \.gh-window[^{]*\{[^}]*background:rgba\(255,247,230,\.68\)[^}]*backdrop-filter:blur\(14px\)/);
  assert.match(css,/gh-glass-lite[^{]*\{[^}]*backdrop-filter:none/);
  const menus=readFileSync(new URL('../packages/runtime-phaser/game-menus.ts',import.meta.url),'utf8');
  assert.match(menus,/choice\('Menus',\[\['Clássicos','classico'\],\['Alternativos','alternativo'\]\]/);
});
