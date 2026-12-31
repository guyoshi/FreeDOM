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
  assert.match(title,/chat\.speaker!==a\.id/,'title chat shows one balloon at a time');
  assert.match(title,/squashY/,'and it squashes open and shut like the rest');

  for(const css of [head,ui,build])
    assert.match(css,/prefers-reduced-motion:reduce/,'reduced motion stills every balloon');
});
