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

test('graphics presets preserve gameplay settings, and old preferences migrate safely',()=>{
  const base=load({quality:'leve',uiScale:115});
  assert.equal(base.renderScale,85);assert.equal(base.frameLimit,60);assert.equal(base.shadows,true);
  assert.equal(load({renderScale:7,frameLimit:500,shadows:'off'}).renderScale,85);
  for(const [name,settings] of Object.entries(GRAPHICS_PRESETS)){
    const prefs={...base,...settings};assert.equal(graphicsPresetOf(prefs),name);assert.equal(prefs.uiScale,115);
  }
  assert.equal(graphicsPresetOf({...base,renderScale:50}),'custom');
  assert.equal(renderPixelRatio(2,50),1);assert.equal(renderPixelRatio(1,65),.65);
  // Fase Final do plano visual (decisão do criador, 31/12/2026): teto de 1,5× em tela de alta densidade.
  assert.equal(renderPixelRatio(4,100),1.5);
  assert.equal(renderPixelRatio(2,100),1.5,'Qualidade em tela de 200% para em 1,5×');
  assert.equal(renderPixelRatio(2,85),1.5,'Equilibrado em tela de 200% para em 1,5× (era 1,7×)');
  assert.equal(renderPixelRatio(2,65),1.3,'Rápido em tela de 200% fica como era');
  assert.equal(renderPixelRatio(1,100),1,'tela normal continua igual');
  assert.equal(renderPixelRatio(1,85),.85);
  assert.equal(renderPixelRatio(1.5,85),1.275,'tela de 150% continua igual');
  assert.equal(renderPixelRatio(1.5,100),1.5);
});
test('visual frame deadlines cap work without replaying missed frames',()=>{
  for(const limit of [30,60] as const){
    let deadline=0,frames=0;
    for(let i=0;i<144;i++){const next=frameDeadline(i*1000/144,deadline,limit);if(next!==undefined){deadline=next;frames++;}}
    assert.ok(Math.abs(frames-limit)<=1, String(frames));
    assert.equal(frameDeadline(10000,deadline,limit),10000+1000/limit);
  }
});
