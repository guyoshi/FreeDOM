import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MEADOW_DEFAULTS,MEADOW_FRAMES,meadowBlades,meadowRulesOf,meadowWindStep} from '../packages/core/meadow.ts';
import {projectSettings} from '../packages/core/model.ts';

const grid=(width:number,height:number,fill:(x:number,y:number)=>string)=>
  Array.from({length:width*height},(_,i)=>fill(i%width,Math.floor(i/width)));

test('the meadow is opt-in: no rules or no materials means no blades at all',()=>{
  assert.equal(meadowRulesOf({}),undefined);
  assert.equal(meadowRulesOf({settings:{}}),undefined);
  assert.equal(meadowRulesOf({settings:{meadow:{materials:[]}}}),undefined);
  const plan=meadowRulesOf({settings:{meadow:{materials:['ilha:grama']}}});
  assert.ok(plan);
  assert.equal(plan.density,MEADOW_DEFAULTS.density);
  assert.equal(plan.size,MEADOW_DEFAULTS.size);
  assert.equal(plan.alpha,MEADOW_DEFAULTS.alpha);
  assert.equal(plan.cap,MEADOW_DEFAULTS.cap);
  assert.deepEqual(plan.colors,MEADOW_DEFAULTS.colors);
});

test('meadow numbers are clamped to safe ranges and the schema validates them',()=>{
  const plan=meadowRulesOf({settings:{meadow:{materials:['ilha:grama'],density:9,size:9,alpha:0,cap:2}}} as never)!;
  assert.equal(plan.density,1);
  assert.equal(plan.size,.8);
  assert.equal(plan.alpha,.1);
  assert.equal(plan.cap,16);
  const ok=projectSettings({settings:{meadow:{materials:['ilha:grama','chaos:grama-clara'],density:.4,size:.35,alpha:.8,colors:['#67902a','#77a238'],cap:8000}}} as never);
  assert.deepEqual(ok.meadow?.materials,['ilha:grama','chaos:grama-clara']);
  assert.throws(()=>projectSettings({settings:{meadow:{materials:['sem pacote']}}} as never));
  assert.throws(()=>projectSettings({settings:{meadow:{materials:['ilha:grama'],colors:['verde']}}} as never));
  assert.throws(()=>projectSettings({settings:{meadow:{materials:['ilha:grama'],density:0}}} as never));
});

test('blades are deterministic and grow only on the configured materials',()=>{
  const plan=meadowRulesOf({settings:{meadow:{materials:['ilha:grama'],density:1}}})!;
  const map={width:12,height:8,materials:grid(12,8,(x,y)=>y<4?'ilha:grama':'ilha:areia')};
  const wind={x:.8,lean:.12,sway:1,speed:.5};
  const first=meadowBlades(plan,map,48,wind),second=meadowBlades(plan,map,48,wind);
  assert.deepEqual(first,second);
  assert.ok(first.length>0);
  for(const b of first){
    assert.ok(b.y<4*48,'blade outside the grass rows');
    assert.ok(b.frame>=0&&b.frame<MEADOW_FRAMES);
    assert.ok(plan.colors.includes(b.color));
    assert.ok(b.size>48*plan.size*.7&&b.size<48*plan.size*1.25);
    assert.ok(b.alpha>0&&b.alpha<=plan.alpha);
    assert.ok(b.sway>0&&b.period>0&&b.phase>=0&&b.phase<1);
  }
  const dense=meadowBlades(meadowRulesOf({settings:{meadow:{materials:['ilha:grama'],density:.25}}})!,map,48,wind);
  assert.ok(dense.length<first.length,'a lower density must give fewer blades');
  const dry=meadowBlades(plan,{...map,materials:grid(12,8,()=>'ilha:areia')},48,wind);
  assert.equal(dry.length,0);
});

test('the wind leans the blades its way and reduced motion stops the sway',()=>{
  const plan=meadowRulesOf({settings:{meadow:{materials:['ilha:grama'],density:1}}})!;
  const map={width:10,height:6,materials:grid(10,6,()=>'ilha:grama')};
  const mean=(list:readonly {lean:number}[])=>list.reduce((n,b)=>n+b.lean,0)/list.length;
  const east=meadowBlades(plan,map,48,{x:.9,lean:.1,sway:1,speed:.6});
  const west=meadowBlades(plan,map,48,{x:-.9,lean:.1,sway:1,speed:.6});
  const calm=meadowBlades(plan,map,48,undefined);
  assert.ok(mean(east)>.02&&mean(west)<-.02,'the lean must follow the wind direction');
  assert.ok(Math.abs(mean(calm))<.02,'no wind leaves only the small built-in tilt');
  const still=meadowBlades(plan,map,48,{x:.9,lean:.1,sway:1,speed:.6},false);
  assert.ok(still.every(b=>b.sway===0),'reduced motion leaves the blade at its resting lean');
  assert.ok(Math.abs(mean(still)-mean(east))<1e-9,'the resting lean does not depend on motion');
});

test('a coarse wind step keeps the GPU layer from being rebuilt on every breath',()=>{
  const north=meadowWindStep({x:0,y:-1,speed:.3});
  assert.equal(meadowWindStep(undefined),'calm');
  assert.equal(meadowWindStep({x:0,y:0,speed:0}),'calm');
  assert.equal(north,meadowWindStep({x:.1,y:-.95,speed:.31}),'same sector and force share a step');
  assert.notEqual(north,meadowWindStep({x:0,y:1,speed:.3}),'opposite wind is another step');
  assert.notEqual(meadowWindStep({x:1,y:0,speed:.2}),meadowWindStep({x:1,y:0,speed:.9}),'force is another step');
});

test('above the cap the blades stay spread over the whole map',()=>{
  const plan=meadowRulesOf({settings:{meadow:{materials:['ilha:grama'],density:1,cap:24}}})!;
  const map={width:20,height:20,materials:grid(20,20,()=>'ilha:grama')};
  const blades=meadowBlades(plan,map,48,{x:1,lean:.1,sway:1,speed:.4});
  assert.equal(blades.length,24);
  assert.ok(blades.some(b=>b.y>10*48),'keeping the first rows only would lose the south of the map');
  assert.ok(blades.some(b=>b.x>10*48),'and the east too');
});

test('the Phaser screen draws the meadow in one SpriteGPULayer, not as ordinary sprites',()=>{
  const stage=readFileSync(new URL('../packages/runtime-phaser/stage-fx.ts',import.meta.url),'utf8');
  assert.match(stage,/createCanvas\('meadow-blades'/);
  assert.match(stage,/spriteGPULayer\('meadow-blades'/);
  assert.match(stage,/rotation:\{base:b\.lean,amplitude:b\.sway/);
  assert.match(stage,/perf\.meadowBuilds\+\+;perf\.meadowMembers=list\.length/);
  const particles=readFileSync(new URL('../packages/studio/particles.ts',import.meta.url),'utf8');
  assert.match(particles,/pen\.blades\('meadow',key/);
  assert.match(particles,/meadowWindStep\(at\)/);
  const mapStage=readFileSync(new URL('../packages/runtime-phaser/map-stage.ts',import.meta.url),'utf8');
  assert.match(mapStage,/bandDepth\(1\.5\)/,'blades sit under what stands and over the ground shadows');
});
