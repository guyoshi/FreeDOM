import test from 'node:test';
import assert from 'node:assert/strict';
import {seaRulesOf,SEA_DEFAULTS,crystalDay,crystalLook,lakeMistDay,lakeMistLevel,surfTarget,causticsStrength,bioluminescenceLevel,setSeaLook,seaLookNow} from '../packages/core/sea.ts';
import {waterCaustic} from '../packages/core/noise.ts';

const on={caustics:true,crystal:{},lakeMist:{},surf:{}};

test('the sea dressing is opt-in: a project without it keeps its old look',()=>{
  assert.equal(seaRulesOf({}),undefined);
  assert.deepEqual(seaRulesOf({settings:{sea:on}}),on);
  assert.equal(crystalDay('ilha',10,undefined),false);
  assert.equal(crystalDay('ilha',10,{crystal:false}),false);
  assert.equal(crystalDay('ilha',10,{crystal:{chance:0}}),false);
  assert.equal(lakeMistDay('ilha',10,undefined),false);
  assert.equal(surfTarget('storm',undefined),0);
  assert.equal(causticsStrength(undefined),0);
});

test('the clear sea comes on some days only, pure and repeated',()=>{
  let days=0;
  for(let d=1;d<=400;d++){
    const first=crystalDay('ilha',d,on);
    assert.equal(first,crystalDay('ilha',d,on),'same day, same answer');
    if(d<SEA_DEFAULTS.crystal.from)assert.equal(first,false,'not before the first day');
    if(first)days++;
  }
  assert.ok(days>25&&days<80,'about one day in eight: '+days+' of 400');
  assert.ok(crystalDay('ilha',3,{crystal:{chance:100,from:1}}));
  assert.equal(crystalDay('ilha',1,{crystal:{chance:100,from:2}}),false);
});

test('the clear sea shows by daylight only, eases in and out, and never under rain',()=>{
  const rules={crystal:{chance:100,from:1}},day=5;
  assert.ok(crystalLook({rules,seed:'ilha',day,hour:12,sky:'clear'})>.99);
  assert.equal(crystalLook({rules,seed:'ilha',day,hour:12,sky:'rain'}),0);
  assert.equal(crystalLook({rules,seed:'ilha',day,hour:12,sky:'cloudy'}),0);
  assert.equal(crystalLook({rules,seed:'ilha',day,hour:23,sky:'clear'}),0);
  assert.equal(crystalLook({rules,seed:'ilha',day,hour:3,sky:'clear'}),0);
  assert.ok(crystalLook({rules,seed:'ilha',day,hour:6.2,sky:'clear'})<.4,'fades in after dawn');
  assert.ok(crystalLook({rules,seed:'ilha',day,hour:18.9,sky:'clear'})<.6,'fades out before dusk');
  assert.ok(crystalLook({rules,seed:'ilha',day,hour:19,sky:'clear'})<1e-6,'gone at dusk');
});

test('lake mist: some calm mornings, gone with the wind and with the advancing morning',()=>{
  const rules={lakeMist:{chance:100,liftWind:.35}},day=5;
  const calm={rules,seed:'ilha',day,hour:7.2,sky:'clear',windSpeed:.05};
  assert.ok(lakeMistLevel(calm)>.5,'a calm misty morning');
  assert.equal(lakeMistLevel({...calm,windSpeed:.9}),0,'the wind blows it away');
  assert.equal(lakeMistLevel({...calm,sky:'storm'}),0,'no mist under a storm');
  assert.equal(lakeMistLevel({...calm,hour:11}),0,'gone later in the day');
  assert.ok(lakeMistLevel({...calm,hour:9.5})<lakeMistLevel({...calm,hour:7.2}),'fades as the morning advances');
  let misty=0;
  for(let d=1;d<=200;d++)if(lakeMistDay('ilha',d,{lakeMist:{}}))misty++;
  assert.ok(misty>60&&misty<130,'about one morning in two: '+misty+' of 200');
  assert.equal(lakeMistDay('ilha',day,{lakeMist:false}),false);
});

test('surf follows the sky and its strength is respected',()=>{
  assert.equal(surfTarget('clear',on),0);
  assert.ok(surfTarget('cloudy',on)<surfTarget('rain',on));
  assert.ok(surfTarget('rain',on)<surfTarget('storm',on));
  assert.equal(surfTarget('storm',on),1);
  assert.ok(Math.abs(surfTarget('storm',{surf:{strength:.4}})-.4)<1e-9);
  assert.equal(surfTarget('storm',{surf:false}),0);
});

test('caustics strength and the shared clear-sea state',()=>{
  assert.equal(causticsStrength({caustics:true}),1);
  assert.equal(causticsStrength({caustics:{strength:.4}}),.4);
  assert.equal(causticsStrength({caustics:false}),0);
  setSeaLook({crystal:2});assert.equal(seaLookNow().crystal,1,'clamped');
  setSeaLook({crystal:0});assert.equal(seaLookNow().crystal,0);
});

test('caustics are sparse, bounded and drift with the water beat',()=>{
  let lit=0,total=0,moved=0;
  for(let x=0;x<50;x++)for(let y=0;y<50;y++){
    const c=waterCaustic(x,y,0);total++;assert.ok(c>=0&&c<=1);
    if(c>0)lit++;
    if(waterCaustic(x,y,3)!==c)moved++;
  }
  assert.ok(lit/total<.35,'most of the shallows stay plain: '+lit+'/'+total);
  assert.ok(lit>0,'some cells catch the light');
  assert.ok(moved>total*.1,'the pattern drifts');
});

test('the shallows glow only on a clear closed night, unless turned off',()=>{
  assert.equal(bioluminescenceLevel({rules:undefined,night:1,sky:'clear'}),0,'no sea dressing, no glow');
  assert.equal(bioluminescenceLevel({rules:{},night:1,sky:'clear'}),1,'sea dressing on, full night');
  assert.equal(bioluminescenceLevel({rules:{bioluminescence:false},night:1,sky:'clear'}),0,'turned off');
  assert.equal(bioluminescenceLevel({rules:{bioluminescence:{strength:.4}},night:1,sky:'clear'}),.4);
  assert.equal(bioluminescenceLevel({rules:{},night:0,sky:'clear'}),0,'not at dusk');
  assert.equal(bioluminescenceLevel({rules:{},night:1,sky:'rain'}),0,'not in the rain');
  assert.equal(bioluminescenceLevel({rules:{},night:1,sky:'cloudy'}),0,'not under cloud');
  assert.ok(bioluminescenceLevel({rules:{},night:.5,sky:'clear'})===.5,'fades with the night gate');
});
