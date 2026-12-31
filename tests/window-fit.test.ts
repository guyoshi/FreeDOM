import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const kit=readFileSync(new URL('../packages/runtime-phaser/ui-kit.css',import.meta.url),'utf8');
const hud=readFileSync(new URL('../packages/runtime-phaser/game-hud.css',import.meta.url),'utf8');
const title=readFileSync(new URL('../packages/studio/title.css',import.meta.url),'utf8');
test('every window stays whole on screen, however short the viewport',()=>{
  // Truly centred and capped to the stage, not pushed up by a fixed offset:
  // the keys window used to lose its top on a short screen.
  assert.match(kit,/\.gh-window\{[^}]*top:50%;transform:translate\(-50%,-50%\);[^}]*max-width:calc\(100% - 24px\);max-height:calc\(100% - 24px\)/);
  assert.doesNotMatch(kit+hud,/top:calc\(50% - \d+px\)/,'no window is offset above centre by its full height');
  // The guard outranks per-window sizes, and the middle scrolls inside.
  assert.match(hud,/\.gh \.gh-window\.gh-window\{top:50%;transform:translate\(-50%,-50%\);max-width:calc\(100% - 24px\);max-height:calc\(100% - 24px\)\}/);
  assert.match(hud,/\.gh \.gh-window>\.gh-settings[^{]*\{flex:1 1 auto;min-height:0\}/);
  assert.match(hud,/\.gh-settings\{[^}]*min-height:0;[^}]*overflow-y:auto/);
  // Over the title, the options window wins over .gh-config.gh-keys too.
  assert.match(title,/\.title-options \.gh-window\.gh-window\{top:50%;transform:translate\(-50%,-50%\);\s*width:min\(1000px,calc\(100% - 24px\)\);height:min\(680px,calc\(100% - 24px\)\)\}/);
});

test('the selected skill row is never clipped sideways in its column',()=>{
  // The first-points hint pulses in place: no sideways growth past the
  // column edge, where the hidden sideways scroll would cut both sides.
  const hint=hud.match(/@keyframes gh-points-hint\{[^}]*\}/)?.[0]??'';
  assert.match(hint,/background:#ffe58a/);
  assert.match(hint,/border-color:#ffb52e/);
  assert.match(hint,/box-shadow:inset 0 0 0 3px #ffc94d/);
  assert.doesNotMatch(hint,/transform|scale|translate/,'the hint never grows or moves sideways');
  // Symmetric side room inside the training column, borders and the
  // pouring shake included; scrolling is vertical only, without a bar.
  assert.match(hud,/\.gh-training\{overflow-x:hidden;overflow-y:auto;min-width:0;box-sizing:border-box;padding-inline:6px\}/);
  assert.match(hud,/\.gh button\.gh-trade\{width:100%;min-width:0;/,'rows keep their full width');
  assert.match(hud,/\.gh \.gh-training,[^{]*\{scrollbar-width:none\}/,'no scrollbar shown');
  assert.match(hud,/\.gh \.gh-training::-webkit-scrollbar[^{]*\{display:none/);
});
