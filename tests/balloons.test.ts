import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8');

test('every balloon rises uncrumpling and crumples away before it goes',()=>{
  const head=read('../packages/runtime-phaser/head-layer.css');
  const headTs=read('../packages/runtime-phaser/head-layer.ts');
  assert.match(head,/@keyframes hl-uncrumple/);
  assert.match(head,/@keyframes hl-crumple/);
  assert.match(head,/transform-origin:50% calc\(100% \+ 8px\)/,'hinged on the tail, out of the head');
  assert.match(headTs,/BALLOON_OUT_MS=240/);
  assert.match(headTs,/classList\.add\('leaving'\)/,'the old balloon is held while it crumples');
  assert.match(headTs,/setTimeout\(\(\)=>settle\(u\),BALLOON_OUT_MS\)/,'the next rises only after');

  const ui=read('../packages/runtime-phaser/ui.css');
  const dialogue=read('../packages/runtime-phaser/dialogue.ts');
  assert.match(ui,/@keyframes ui-balloon-in/);
  assert.match(ui,/@keyframes ui-balloon-out/);
  assert.match(dialogue,/ui-balloon-out/);
  assert.match(dialogue,/setTimeout\(\(\)=>d\.close\(\),240\)/,'closing waits for the crumple');

  const build=read('../packages/runtime-phaser/build-hud.css');
  assert.match(build,/@keyframes bh-uncrumple/);
  assert.match(build,/@keyframes bh-crumple/);

  const title=read('../packages/studio/title-screen.ts');
  assert.match(title,/chat\.speaker===a\.id/,'title chat shows one balloon at a time');

  for(const css of [head,ui,build])
    assert.match(css,/prefers-reduced-motion:reduce/,'reduced motion stills every balloon');
});

test('the title chat uses the standard head layer, never a hand-drawn canvas balloon',()=>{
  const title=read('../packages/studio/title-screen.ts');
  assert.match(title,/import \{createHeadLayer,type Head\} from '\.\.\/runtime-phaser\/head-layer\.ts'/,
    'the same component the game puts over heads');
  assert.match(title,/heads\.update\(list,/,'fed every frame with the speaker position and content');
  assert.match(title,/Math\.max\(\.6,Math\.min\(rw\/1280,rh\/800\)\)\*playerPrefs\(\)\.uiScale\/100/,
    'at the game scale for the screen');
  assert.match(title,/bubble:speaking\?\{icons:/,'one speaker at a time, the neighbour waits');
  assert.doesNotMatch(title,/squash|#fffdf4|chat\.from\)\/340|dying-260/,
    'no private balloon drawing or timing left in the title canvas');
  const css=read('../packages/studio/title.css');
  assert.match(css,/\.title-heads\{[^}]*z-index:0/,'over the scene, under menu, veil and options');
});

test('wants to talk is three forming dots, and important talk always keeps the red dot',()=>{
  const sim=read('../packages/studio/sim-view.ts');
  assert.match(sim,/case 'talk':return \{dots:true,\.\.\.b\.important\?\{badge:'' as const\}:\{\}\}/,
    'dots, with the red badge whenever the talk is important');
  assert.doesNotMatch(sim,/case 'talk':return \{icons:\[\{icon:'💬'\}\]/,'no speech emoji balloon');
  const css=read('../packages/runtime-phaser/head-layer.css');
  for(const n of [1,2,3])assert.match(css,new RegExp(`@keyframes hl-dot-${n}`),`dot ${n} forms in turn`);
  assert.match(css,/88%,100%\{opacity:0/,'the dots clear together before repeating');
  assert.match(css,/\.hl-badge\.dot\{[^}]*background:#e7433a|\.hl-badge\{[^}]*background:#e7433a/,'the badge is the red dot');
  assert.match(css,/prefers-reduced-motion:reduce\)\{.*\.hl-bubble i\{animation:none;opacity:1\}/,
    'reduced motion shows the three dots still');
});
