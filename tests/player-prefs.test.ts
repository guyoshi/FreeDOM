import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaultPlayerPrefs,loadPlayerPrefs} from '../packages/core/player-prefs.ts';

const load=(raw:unknown)=>loadPlayerPrefs({getItem:()=>JSON.stringify(raw),setItem(){}});

test('old menu-style settings are ignored and other settings keep working',()=>{
  assert.equal('menuStyle' in defaultPlayerPrefs(),false);
  assert.equal('menuStyle' in load({menuStyle:'classico'}),false);
  assert.equal(load({uiScale:115}).uiScale,115);
});
test('menus are always glass, light quality drops the blur, and there is no menu-style setting',()=>{
  const css=readFileSync(new URL('../packages/runtime-phaser/game-hud.css',import.meta.url),'utf8');
  assert.match(css,/\.gh \.gh-window[^{]*\{[^}]*background:rgba\(255,247,230,\.68\)[^}]*backdrop-filter:blur\(14px\)/);
  assert.match(css,/gh-glass-lite[^{]*\{[^}]*backdrop-filter:none/);
  assert.doesNotMatch(css,/gh-glass(?!-lite)/);
  const titleCss=readFileSync(new URL('../packages/studio/title.css',import.meta.url),'utf8');
  assert.match(titleCss,/\.title-screen \.title-btn\{background:rgba\(255,246,227,\.68\)/);
  const menus=readFileSync(new URL('../packages/runtime-phaser/game-menus.ts',import.meta.url),'utf8');
  assert.doesNotMatch(menus,/choice\('Menus'|Clássicos|Alternativos|menuStyle/);
  // The build menu is a menu too: same glass, not solid cream left behind.
  const build=readFileSync(new URL('../packages/runtime-phaser/build-hud.css',import.meta.url),'utf8');
  assert.match(build,/\.bh \.bh-build[^}]*background:rgba\(255,246,227,\.68\)[^}]*backdrop-filter:blur\(14px\)/);
  assert.match(build,/\.bh\.gh-glass-lite \.bh-build[^}]*backdrop-filter:none/);
  assert.doesNotMatch(build,/gh-glass(?!-lite)/);
  const buildTs=readFileSync(new URL('../packages/runtime-phaser/build-hud.ts',import.meta.url),'utf8');
  assert.match(buildTs,/applyMenuQuality\(layer\)/);
  /* The shelter/house interior is not a menu: no cream glass panel over it. */
  assert.match(css,/\.gh \.gh-window\.gh-shelterwin\{background:transparent;backdrop-filter:none/);
});
