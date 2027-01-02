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

test('the clock has one speed button that cycles, beside pause',()=>{
  const ts=readFileSync(new URL('../packages/runtime-phaser/game-hud.ts',import.meta.url),'utf8');
  // Play, fast and fastest are a single button showing the speed in use;
  // each click steps to the next and wraps back to normal.
  assert.match(ts,/const speeds=\[\['play',tx\('hud\.tempo_normal'\)\],\['fast',tx\('hud\.tempo_rapido'\)\],\['fastest',tx\('hud\.tempo_muito_rapido'\)\]\] as const/);
  assert.match(ts,/nextSpeed=knownSpeed\?\(atSpeed\+1\)%speeds\.length:0/);
  assert.match(ts,/speedButton\(speeds\[atSpeed\]\[0\]/,'the button wears the current speed icon');
  assert.match(ts,/clique para \$\{speeds\[nextSpeed\]\[1\]\.toLowerCase\(\)\} \(1, 2, 3\)/,'the tooltip names the next speed');
  assert.match(ts,/speedCycle\.dataset\.key='speed-cycle'/,'focus survives the label changing');
  assert.doesNotMatch(ts,/speedButton\('(play|fast|fastest)'/,'no separate speed buttons left');
  // Pause is still its own button, and 1/2/3 still jump straight there.
  assert.match(ts,/speedButton\('pause',tx\('hud\.pausar_o_tempo_espaco'\)/);
  assert.match(ts,/host\.setSpeed\(Number\(action\.slice\(-1\)\)-1\)/);
});

test('the sleep strip is a drawn day, and the about text sits with Jeito',()=>{
  const ts=readFileSync(new URL('../packages/runtime-phaser/game-hud.ts',import.meta.url),'utf8');
  // The strip itself is styled: a bordered day bar, dark sleep bands, the
  // late edge, sun/moon marks and the red now tick — none of it floating.
  assert.match(hud,/\.gh-night\{position:relative;height:26px;border:2px solid var\(--gk-ink\);border-radius:99px/);
  assert.match(hud,/\.gh-night i\{position:absolute;top:0;bottom:0;background:#232a45\}/);
  assert.match(hud,/\.gh-night i\.late\{background:repeating-linear-gradient/);
  assert.match(hud,/\.gh-night \.mark\{position:absolute;top:50%;transform:translate\(-50%,-50%\)/);
  assert.match(hud,/\.gh-night \.now\{position:absolute;top:0;bottom:0;width:3px/);
  // Marks are kit icons, not emoji.
  assert.match(ts,/mark\(n\.wake,'sun'/);
  assert.match(ts,/mark\(n\.sleep,'moon'/);
  assert.doesNotMatch(ts,/☀️|🌙/,'no sun/moon emoji left in the sheet');
  // Personalidade, then Sono, then the bio folded in "Sobre X" — the
  // description never reads as a description of the sleep.
  const jeito=ts.indexOf("div('gh-sub',tx('hud.personalidade'))"),sono=ts.indexOf("tx('hud.sono')),el('strong'"),about=ts.indexOf('bio(p,about?.about)');
  assert.ok(jeito>-1&&sono>jeito&&about>sono,'Personalidade, Sono, then Sobre');
});
