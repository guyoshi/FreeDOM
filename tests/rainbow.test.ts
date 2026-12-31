import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rainbowArcs,rainbowColour,rainbowHalfSpan} from '../packages/core/rainbow.ts';

test('the rainbow runs edge to edge, feet off both sides of the screen',()=>{
  for(const [w,h] of [[1920,1080],[1280,720],[800,600],[390,844],[2560,1080]] as const){
    assert.ok(rainbowHalfSpan(w,h)>w/2,`${w}x${h}: half-span ${rainbowHalfSpan(w,h)} past ${w/2}`);
    const {cx,cy,arcs}=rainbowArcs(w,h);
    assert.equal(cx,w/2,'centred on the screen');
    assert.ok(cy>h*.9,'centre near or below the foot of the screen');
    const crown=cy-Math.max(...arcs.map(a=>a.radius));
    assert.ok(crown>-h*.2&&crown<h*.15,`${w}x${h}: crown near the top, ${crown}`);
  }
});

test('dissolved, not dry bands: many thin arcs, colour flowing, alpha to nothing at the edges',()=>{
  const {arcs}=rainbowArcs(1920,1080);
  assert.ok(arcs.length>=80,`${arcs.length} arcs`);
  const main=arcs.slice(-56);
  assert.ok(main[0].alpha<.02&&main[main.length-1].alpha<.02,'both edges fade out');
  const peak=Math.max(...main.map(a=>a.alpha));
  assert.ok(peak>.25&&peak<.45,`soft peak, ${peak}`);
  for(let i=1;i<main.length;i++)
    assert.ok(Math.abs(main[i].alpha-main[i-1].alpha)<.05,'no hard step between arcs');
  const colours=new Set(main.map(a=>a.color));
  assert.ok(colours.size>30,`${colours.size} interpolated colours, not seven flat bands`);
  assert.equal(rainbowColour(0),'#ff6a5e');
  assert.equal(rainbowColour(1),'#b878ff');
  // A faint secondary bow outside, colours reversed.
  const secondary=arcs.slice(0,56);
  assert.ok(Math.max(...secondary.map(a=>a.alpha))<.1,'secondary almost vanished');
  assert.ok(secondary[28].radius>main[28].radius,'secondary hangs outside');
});

test('game and title stroke the same shared rainbow',()=>{
  const fx=readFileSync(new URL('../packages/runtime-phaser/stage-fx.ts',import.meta.url),'utf8');
  const title=readFileSync(new URL('../packages/studio/title-screen.ts',import.meta.url),'utf8');
  assert.match(fx,/rainbowArcs\(this\.scale\.width,this\.scale\.height\)/);
  assert.match(title,/rainbowArcs\(W,H\)/);
  assert.ok(!fx.includes("'#ff5a5a'")&&!title.includes("'#ff5a5a'"),'the old seven dry bands are gone');
});
