import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaultPlayerPrefs,loadPlayerPrefs,GRAPHICS_PRESETS,graphicsPresetOf,renderPixelRatio,frameDeadline} from '../packages/core/player-prefs.ts';

const load=(raw:unknown)=>loadPlayerPrefs({getItem:()=>JSON.stringify(raw),setItem(){}});

test('old menu-style settings are ignored and other settings keep working',()=>{
  assert.equal('menuStyle' in defaultPlayerPrefs(),false);
  assert.equal('menuStyle' in load({menuStyle:'classico'}),false);
  assert.equal(load({uiScale:115}).uiScale,115);
});
test('menus follow the opaque cream mockup, with no glass and no menu-style setting',()=>{
  const css=readFileSync(new URL('../packages/runtime-phaser/game-hud.css',import.meta.url),'utf8');
  assert.match(css,/\.gh \.gh-window,\.gh-window\{background:var\(--gk-panel\);backdrop-filter:none/);
  assert.doesNotMatch(css,/gh-glass|backdrop-filter:blur/);
  const kit=readFileSync(new URL('../packages/runtime-phaser/ui-kit.css',import.meta.url),'utf8');
  assert.match(kit,/--gk-panel:#f8efd9/);assert.match(kit,/--gk-accent:#ffc94f/);
  assert.match(kit,/\.gh-head\{[^}]*background:var\(--gk-head\)/);
  const titleCss=readFileSync(new URL('../packages/studio/title.css',import.meta.url),'utf8');
  assert.match(titleCss,/\.title-screen \.title-btn\{background:#fffaf0/);
  assert.match(titleCss,/\.title-screen \.title-btn\.main\{background:#ffc94f\}/);
  assert.doesNotMatch(titleCss,/gh-glass|backdrop-filter:blur/);
  const menus=readFileSync(new URL('../packages/runtime-phaser/game-menus.ts',import.meta.url),'utf8');
  assert.doesNotMatch(menus,/choice\('Menus'|Clássicos|Alternativos|menuStyle/);
  // The build menu is a menu too: same opaque cream, not glass left behind.
  const build=readFileSync(new URL('../packages/runtime-phaser/build-hud.css',import.meta.url),'utf8');
  assert.match(build,/\.bh \.bh-build[^}]*background:#f8efd9/);
  assert.doesNotMatch(build,/gh-glass|backdrop-filter:blur/);
  const save=readFileSync(new URL('../packages/studio/save-screen.css',import.meta.url),'utf8');
  assert.doesNotMatch(save,/gh-glass|backdrop-filter:blur/);
  /* The shelter/house interior is not a menu: no cream panel over it. */
  assert.match(css,/\.gh \.gh-window\.gh-shelterwin\{background:transparent;backdrop-filter:none/);
});

test('graphics presets preserve gameplay settings, and old preferences migrate safely',()=>{
  const base=load({quality:'leve',uiScale:115});
  assert.equal(base.renderScale,85);assert.equal(base.frameLimit,60);assert.equal(base.shadows,true);
  assert.equal(load({renderScale:7,frameLimit:500,shadows:'off'}).renderScale,85);
  for(const [name,settings] of Object.entries(GRAPHICS_PRESETS)){
    const prefs={...base,...settings};assert.equal(graphicsPresetOf(prefs),name);assert.equal(prefs.uiScale,115);
  }
  assert.equal(graphicsPresetOf({...base,renderScale:50}),'custom');
  assert.equal(renderPixelRatio(2,50),1);assert.equal(renderPixelRatio(1,65),.65);
  assert.equal(renderPixelRatio(4,100),1.5);
});
test('visual frame deadlines cap work without replaying missed frames',()=>{
  for(const limit of [30,60] as const){
    let deadline=0,frames=0;
    for(let i=0;i<144;i++){const next=frameDeadline(i*1000/144,deadline,limit);if(next!==undefined){deadline=next;frames++;}}
    assert.ok(Math.abs(frames-limit)<=1, String(frames));
    assert.equal(frameDeadline(10000,deadline,limit),10000+1000/limit);
  }
});
