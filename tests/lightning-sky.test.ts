import test from 'node:test';
import assert from 'node:assert/strict';
import {lightningPlan,boltPoints,boltRibbon,boltFork,BOLT_LAYERS,THUNDER_MIN_MS,THUNDER_MAX_MS} from '../packages/core/lightning.ts';
import {risingParticlesAllowed} from '../packages/studio/particles.ts';
import {meteorFlight,meteorPoint,meteorAmbient,skyColor,METEOR_CAP} from '../packages/core/weather.ts';
import {lightGrade} from '../packages/core/lighting.ts';

/* Deterministic rand for the plans: same sequence, same clap/star. */
const seeded=(seed:number)=>{let n=seed;return ()=>{n=(n*1103515245+12345)%2147483648;return n/2147483648;};};
const channels=(color:string)=>[1,3,5].map(k=>parseInt(color.slice(k,k+2),16));
const luminance=(color:string)=>{const [r,g,b]=channels(color);return .35*r+.45*g+.2*b;};

test('thunder plan: two flash pulses first, thunder always 650–1300ms after',()=>{
  for(let seed=1;seed<=200;seed++){
    const plan=lightningPlan(seeded(seed));
    assert.equal(plan.pulses.length,2,'two pulses');
    assert.equal(plan.pulses[0].atMs,0);
    assert.ok(plan.pulses[1].atMs>plan.pulses[0].atMs,'second pulse after the first');
    assert.ok(plan.thunderDelayMs>=THUNDER_MIN_MS&&plan.thunderDelayMs<=THUNDER_MAX_MS,
      `delay ${plan.thunderDelayMs} in range`);
    assert.ok(plan.thunderDelayMs>plan.pulses[1].atMs+300,'thunder well after the flash');
  }
  // The tree-felling bolt follows the same order and delay, and always shows.
  for(let seed=1;seed<=50;seed++){
    const plan=lightningPlan(seeded(seed),{fellsTree:true});
    assert.equal(plan.visible,true);
    assert.equal(plan.pulses.length,2);
    assert.ok(plan.thunderDelayMs>=650&&plan.thunderDelayMs<=1300);
  }
});

test('thunder plan: the drawn bolt falls in view about one clap in three',()=>{
  let visible=0;const total=900;
  for(let seed=1;seed<=total;seed++){
    const plan=lightningPlan(seeded(seed*7+1));
    if(plan.visible)visible++;
    assert.ok(plan.boltX>=.18&&plan.boltX<=.82,`bolt lands in view, near the look: ${plan.boltX}`);
  }
  assert.ok(visible>total*.24&&visible<total*.43,`about a third drawn: ${visible}/${total}`);
});

test('thunder plan: reduced weather has no flash and no drawn bolt, thunder stays delayed',()=>{
  for(let seed=1;seed<=50;seed++){
    const plan=lightningPlan(seeded(seed),{reduced:true});
    assert.equal(plan.pulses.length,0);
    assert.equal(plan.visible,false);
    assert.ok(plan.thunderDelayMs>=650&&plan.thunderDelayMs<=1300);
    const tree=lightningPlan(seeded(seed),{reduced:true,fellsTree:true});
    assert.equal(tree.pulses.length,0,'reduced: no flash even felling a tree');
    assert.ok(tree.thunderDelayMs>=650);
  }
});

test('bolt drawing: one jagged line from the landing point up into the sky',()=>{
  const points=boltPoints(100,500,32,0);
  assert.deepEqual(points[0],[100,500],'starts where it lands');
  assert.equal(points.length,10);
  for(let i=1;i<points.length;i++)assert.ok(points[i][1]<points[i-1][1],'climbs');
  assert.ok(points.some(([x])=>Math.abs(x-100)>4),'zigzags, never a straight rule');
  assert.notDeepEqual(boltPoints(100,500,32,1),points,'flicker re-rolls the zigzag');
});

test('falling star: born with a landing point low on the screen, falls to exactly there',()=>{
  for(let seed=1;seed<=200;seed++){
    const f=meteorFlight(1280,720,seeded(seed));
    assert.ok(f.landY>=720*.66&&f.landY<=720*.94,`lands low: ${f.landY}`);
    assert.ok(f.landX>=0&&f.landX<=1280,'lands inside the view');
    assert.ok(f.startY<0,'born above the screen');
    assert.ok(f.duration>.6&&f.duration<4,`flight lasts ${f.duration}s`);
    assert.deepEqual(meteorPoint(f,1),{x:f.landX,y:f.landY},'impact is the landing point');
    // No fading out in mid-air: every step before the end is still falling.
    let lastY=f.startY;
    for(const p of [.1,.3,.5,.7,.9,.99]){
      const at=meteorPoint(f,p);
      assert.ok(at.y>lastY&&at.y<f.landY,`still in the air at ${p}`);
      lastY=at.y;
    }
  }
  assert.ok(METEOR_CAP>0&&METEOR_CAP<=20,'the shower stays capped');
});

test('star-shower night is truly lit: ambient up on every channel, bloom up, only at night',()=>{
  const night=skyColor(23,'clear'),lit=meteorAmbient(night);
  const [r,g,b]=channels(night),[lr,lg,lb]=channels(lit);
  assert.ok(lr>r+20&&lg>g+20&&lb>b+20,'every channel brighter, not just cooler');
  assert.ok(luminance(lit)>luminance(night)+25,'the night reads lighter');
  const plain=lightGrade(23),shower=lightGrade(23,{meteors:true});
  assert.equal(shower.grade,'night');
  assert.ok(shower.bloom>plain.bloom+.2,`bloom rises: ${plain.bloom} -> ${shower.bloom}`);
  // By day the shower flag lights nothing: stars are a night thing.
  assert.equal(lightGrade(12,{meteors:true}).bloom,0);
  assert.equal(lightGrade(12,{meteors:true}).grade,'none');
});

test('heat is stronger and yellow, and never touches the night',()=>{
  const hot=lightGrade(13,{heat:true});
  assert.equal(hot.grade,'heat');
  assert.ok(Math.abs(hot.gradeAmount-.55)<.01,`grade up: ${hot.gradeAmount}`);
  assert.ok(Math.abs(hot.shimmer-.30)<.01,`shimmer up: ${hot.shimmer}`);
  const yellow=skyColor(13,'clear',undefined,true),[r,g,b]=channels(yellow);
  assert.ok(r>=g&&g>b+40,`saturated yellow: ${yellow}`);
  // Night, even with heat forced on (DEV override): no yellow, no shimmer.
  for(const hour of [20,22,0,3]){
    assert.equal(lightGrade(hour,{heat:true}).shimmer,0,`no shimmer at ${hour}h`);
    assert.notEqual(lightGrade(hour,{heat:true}).grade,'heat');
    assert.equal(skyColor(hour,'clear',undefined,true),skyColor(hour,'clear'),`no yellow at ${hour}h`);
  }
  // A custom early dusk: heat is gone before the sunset, not riding into it.
  const sun={dawn:6,dusk:16};
  assert.equal(lightGrade(15.5,{heat:true,sun}).shimmer,0,'gone by an early dusk');
  assert.notEqual(lightGrade(15.5,{heat:true,sun}).grade,'heat');
  assert.equal(skyColor(15.8,'clear',sun,true),skyColor(15.8,'clear',sun),'no yellow into a custom sunset');
  assert.equal(skyColor(17,'clear',sun,true),skyColor(17,'clear',sun),'no yellow in a custom night');
  // And a custom late dusk does not stretch the heat into the evening either.
  assert.equal(lightGrade(19.5,{heat:true,sun:{dawn:8,dusk:22}}).shimmer,0);
});

test('bolt painting: layered transparency, pointed tips, no hard edge',()=>{
  // Many layers, widest and faintest first, alpha rising to the white core:
  // the border dissolves instead of ending on a visible line.
  assert.ok(BOLT_LAYERS.length>=6,'a stack of layers, not three dry lines');
  for(let i=1;i<BOLT_LAYERS.length;i++){
    assert.ok(BOLT_LAYERS[i].width<BOLT_LAYERS[i-1].width,'each layer narrower');
    assert.ok(BOLT_LAYERS[i].alpha>BOLT_LAYERS[i-1].alpha,'each layer stronger');
  }
  assert.ok(BOLT_LAYERS[0].alpha<=.08,'the outside is nearly transparent');
  assert.equal(BOLT_LAYERS[BOLT_LAYERS.length-1].alpha,1,'the core is solid white');
  // The ribbon is pointed at both ends and full through the body.
  const points=boltPoints(100,500,32,0),ribbon=boltRibbon(points,20);
  assert.equal(ribbon.length,points.length*2);
  const widthAt=(i:number)=>Math.hypot(ribbon[i][0]-ribbon[ribbon.length-1-i][0],ribbon[i][1]-ribbon[ribbon.length-1-i][1]);
  assert.ok(widthAt(0)<.01,'pointed where it lands');
  assert.ok(widthAt(points.length-1)<.01,'pointed at the sky end');
  assert.ok(widthAt(4)>16,'full width through the body');
  assert.ok(widthAt(1)<widthAt(4)&&widthAt(points.length-2)<widthAt(4),'tapers toward both tips');
  // Forks are ribbons too, so their tips are pointed, never squared off.
  const fork=boltFork(points,5,32,0),forkRibbon=boltRibbon(fork,8);
  assert.deepEqual(fork[0],points[5],'the fork leaves the main bolt');
  const forkWidth=(i:number)=>Math.hypot(forkRibbon[i][0]-forkRibbon[forkRibbon.length-1-i][0],forkRibbon[i][1]-forkRibbon[forkRibbon.length-1-i][1]);
  assert.ok(forkWidth(0)<.01&&forkWidth(fork.length-1)<.01,'fork pointed at both ends');
});

test('storm particles: nothing rises in a storm, rain keeps the old behaviour',()=>{
  assert.equal(risingParticlesAllowed('storm'),false,'spores, petals, seeds, smoke, embers stay down');
  assert.equal(risingParticlesAllowed('rain'),true);
  assert.equal(risingParticlesAllowed('clear'),true);
});
