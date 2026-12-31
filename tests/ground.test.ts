import test from 'node:test';
import assert from 'node:assert/strict';
import {wetGroundLevel,dryDaysBefore,crackLevel,setGroundLook,groundLookNow,wetGroundBrightness} from '../packages/core/ground.ts';
import {readFileSync} from 'node:fs';

test('damp swatches preserve dry pixels and fade smoothly without a colour veil',()=>{
  assert.equal(wetGroundBrightness(0,1),1);
  assert.equal(wetGroundBrightness(1),1);
  assert.equal(wetGroundBrightness(1,0),1);
  assert.equal(wetGroundBrightness(1,.5),.82);
  assert.equal(wetGroundBrightness(1,2),.64);
  const steps=[0,.25,.5,.75,1].map(w=>wetGroundBrightness(w,.5));
  assert.ok(steps.every((v,i)=>!i||v<steps[i-1]!));
});

test('terrain wetness is applied to the organic material swatch, not a resampled cell mask',()=>{
  const painter=readFileSync(new URL('../packages/runtime-phaser/pack-ground.ts',import.meta.url),'utf8');
  assert.match(painter,/wetGroundBrightness\(look\.wet,found\.material\.wet\)/);
  assert.match(painter,/fill=patternOf\(ref,g,true\)/);
  assert.doesNotMatch(painter,/Math\.sin\(x\*1\.7\+y\*2\.3/);
  assert.match(painter,/cellHash\(x\+worldX,y\+worldY,n\)/);
  const cache=readFileSync(new URL('../packages/runtime-phaser/ground-cache.ts',import.meta.url),'utf8');
  assert.match(cache,/position=wet\|\|refs\.some\(ref=>worldPaint\.has\(ref\)\)\?place:''/);
  assert.match(cache,/if\(lastShown\.has\(slot\)\)continue/);
});

test('wet ground: soaked while it rains, drying out over the configured seconds',()=>{
  const rules={wet:{strength:1,drySeconds:120}};
  assert.equal(wetGroundLevel({raining:true,sinceRain:999,rules}),1,'raining: soaked');
  assert.equal(wetGroundLevel({raining:false,sinceRain:0,rules}),1,'just stopped: still soaked');
  assert.equal(wetGroundLevel({raining:false,sinceRain:60,rules}),.5,'half way: half wet');
  assert.equal(wetGroundLevel({raining:false,sinceRain:200,rules}),0,'dry again');
  assert.equal(wetGroundLevel({raining:true,sinceRain:0,rules:{}}),0,'no rules: ground stays as it was');
  assert.equal(wetGroundLevel({raining:true,sinceRain:0,rules:{wet:false}}),0,'switched off');
  assert.equal(wetGroundLevel({raining:true,sinceRain:0,rules:{wet:{strength:2}}}),1,'clamped to 1');
});

test('dry days: whole clear days in a row, ending yesterday',()=>{
  const clear={periodHours:12,day:{rain:0,storm:0},night:{rain:0,storm:0}};
  assert.equal(dryDaysBefore({seed:'ilha',day:10,rules:clear,limit:7}),7,'never rains: capped at the limit');
  assert.equal(dryDaysBefore({seed:'ilha',day:10,rules:clear,limit:30}),10,'counts back to day zero');
  const rainy={periodHours:12,day:{rain:100,storm:0},night:{rain:100,storm:0}};
  assert.equal(dryDaysBefore({seed:'ilha',day:10,rules:rainy}),0,'rains every day');
  assert.equal(dryDaysBefore({seed:'ilha',day:10}),0,'no weather rules: no dry spell');
  const mixed={periodHours:12,day:{rain:50,storm:0},night:{rain:50,storm:0}};
  const days=dryDaysBefore({seed:'ilha',day:40,rules:mixed,limit:7});
  assert.ok(days>=0&&days<=7,'deterministic bounded count');
  assert.equal(days,dryDaysBefore({seed:'ilha',day:40,rules:mixed,limit:7}),'same answer every time');
});

test('heat cracks: only in a hot, long dry spell, growing with the dry days',()=>{
  const rules={cracks:{strength:1,from:2}};
  assert.equal(crackLevel({dryDays:5,hot:false,rules}),0,'not hot: no cracks');
  assert.equal(crackLevel({dryDays:1,hot:true,rules}),0,'short spell: no cracks yet');
  const first=crackLevel({dryDays:2,hot:true,rules}),later=crackLevel({dryDays:5,hot:true,rules});
  assert.ok(first>0&&first<later,'grows with the dry days');
  assert.equal(later,1,'long spell reaches full strength');
  assert.equal(crackLevel({dryDays:9,hot:true}),0,'no rules: no cracks');
});

test('the shared ground look is rounded into steps, so pieces repaint only a few times',()=>{
  setGroundLook({wet:.62,cracks:.5});
  assert.deepEqual(groundLookNow(),{wet:.5,cracks:2/3});
  setGroundLook({wet:0,cracks:0});
  assert.deepEqual(groundLookNow(),{wet:0,cracks:0});
});
