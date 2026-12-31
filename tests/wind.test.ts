import test from 'node:test';
import assert from 'node:assert/strict';
import {windAt,windAnswer,windRulesOf,skyWind,WIND_DEFAULTS,WIND_MATERIAL_DEFAULTS} from '../packages/core/wind.ts';
import {weatherAt} from '../packages/core/weather.ts';

const weather={periodHours:3,day:{rain:40,storm:20},night:{rain:40,storm:20}};
const rules={};

test('the wind is opt-in: a project without it keeps everything as before',()=>{
  assert.equal(windRulesOf({}),undefined);
  assert.equal(windRulesOf({settings:{sky:{weather:{...weather,wind:false} as never}}}),undefined);
  assert.deepEqual(windRulesOf({settings:{sky:{weather:{...weather,wind:{}} as never}}}),{});
});

test('the same seed, hour and place always give the same wind',()=>{
  const a=windAt({seed:'ilha',rules,weather,absHour:5*24+9.3,x:40,y:70});
  const b=windAt({seed:'ilha',rules,weather,absHour:5*24+9.3,x:40,y:70});
  assert.deepEqual(a,b);
  const other=windAt({seed:'outra',rules,weather,absHour:5*24+9.3,x:40,y:70});
  assert.ok(Math.abs(a.x-other.x)+Math.abs(a.y-other.y)>.001,'another project blows its own way');
  for(const s of [a,other]){assert.ok(Math.abs(Math.hypot(s.x,s.y)-1)<1e-9);assert.ok(s.speed>=0&&s.speed<=1);assert.ok(s.gust>=0&&s.gust<=1);}
});

test('wind follows the sky: clear is a light breeze, storm is the strongest',()=>{
  const mean=(sky:'clear'|'cloudy'|'rain'|'storm')=>{
    // Every sky set to the same response, so the sample measures that wind wherever the draw lands.
    const one=WIND_DEFAULTS.skies[sky],skies={clear:one,cloudy:one,rain:one,storm:one};
    let sum=0,n=0;
    for(let day=1;day<=40;day++)for(let h=0;h<24;h+=.5)for(const [x,y] of [[10,10],[60,30],[120,140]]){sum+=windAt({seed:'ilha',rules:{skies},weather,absHour:day*24+h,x,y}).speed;n++;}
    return sum/n;
  };
  const clear=mean('clear'),cloudy=mean('cloudy'),rain=mean('rain'),storm=mean('storm');
  assert.ok(clear>0&&clear<.25,'a clear day breathes softly: '+clear);
  assert.ok(cloudy>clear&&rain>cloudy&&storm>rain,'stronger skies blow harder: '+[clear,cloudy,rain,storm].join(' / '));
  assert.ok(storm>.55,'a storm is a gale: '+storm);
});

test('wind never jumps: the direction and the strength move smoothly hour to hour',()=>{
  let prev=windAt({seed:'ilha',rules,weather,absHour:24,x:50,y:50}),worstDot=1,worstStep=0;
  for(let i=1;i<=24*30;i++){
    const next=windAt({seed:'ilha',rules,weather,absHour:24+i*.05,x:50,y:50});
    worstDot=Math.min(worstDot,prev.x*next.x+prev.y*next.y);
    worstStep=Math.max(worstStep,Math.abs(next.speed-prev.speed));
    prev=next;
  }
  assert.ok(worstDot>.999,'the wind never swings round in a step: '+worstDot);
  assert.ok(worstStep<.2,'the strength changes in small steps: '+worstStep);
});

test('the sky changing does not snap the wind: it eases in and out',()=>{
  // Find an hour where the sky really changes, then walk finely across it.
  let boundary=0;
  for(let h=24;h<24*200&&!boundary;h+=.25){
    const day=Math.floor(h/24),hour=h-day*24,before=weatherAt('ilha',Math.floor((h-.5)/24),(h-.5)%24,weather),now=weatherAt('ilha',day,hour,weather);
    if(before!==now)boundary=h;
  }
  assert.ok(boundary>0,'the fixture has a sky change');
  let prev=windAt({seed:'ilha',rules,weather,absHour:boundary-1.5,x:50,y:50}),worst=0;
  for(let i=1;i<=120;i++){
    const next=windAt({seed:'ilha',rules,weather,absHour:boundary-1.5+i*.025,x:50,y:50});
    worst=Math.max(worst,Math.abs(next.speed-prev.speed));
    prev=next;
  }
  assert.ok(worst<.1,'crossing into another sky eases: '+worst);
});

test('the same hour blows differently in different corners, smoothly',()=>{
  const a=windAt({seed:'ilha',rules,weather,absHour:100,x:10,y:10}),b=windAt({seed:'ilha',rules,weather,absHour:100,x:10.5,y:10});
  assert.ok(Math.abs(a.x-b.x)<.02&&Math.abs(a.y-b.y)<.02&&Math.abs(a.speed-b.speed)<.03,'neighbours agree');
  let varied=0;
  for(let x=0;x<192;x+=16)for(let y=0;y<192;y+=16){if(Math.abs(windAt({seed:'ilha',rules,weather,absHour:100,x,y}).speed-a.speed)>.004)varied++;}
  assert.ok(varied>20,'there are calmer and gustier corners');
});

test('materials answer by their own profile',()=>{
  const sample={x:1,y:0,speed:.5,gust:0};
  const full=windAnswer(undefined,'grama',sample),quiet=windAnswer(undefined,'pedra',{...sample,speed:0});
  assert.ok(Math.abs(full.x-.5)<1e-9&&Math.abs(full.lean-.5*WIND_MATERIAL_DEFAULTS.amplitude)<1e-9);
  assert.equal(quiet.lean,0);
  const turn={...sample,gust:1,speed:.5};
  const light=windAnswer({materials:{leve:{strength:2,inertia:0,gust:1.6,frequency:2,amplitude:.2}}},'leve',turn);
  const heavy=windAnswer({materials:{pesado:{strength:2,inertia:1,gust:1.6,frequency:.5,amplitude:.2}}},'pesado',turn);
  assert.ok(light.lean>windAnswer(undefined,'leve',turn).lean,'a light material takes more');
  assert.ok(light.lean>heavy.lean,'the heavy one answers gusts muffled');
  assert.ok(Math.abs(light.sway-2)<1e-9);
});

test('custom skies and ceilings are honoured, zero ceiling is dead calm',()=>{
  assert.deepEqual(skyWind({},'storm'),WIND_DEFAULTS.skies.storm);
  assert.equal(skyWind({skies:{storm:{strength:.3}}},'storm').strength,.3);
  assert.equal(skyWind({skies:{storm:{strength:.3}}},'storm').gust,WIND_DEFAULTS.skies.storm.gust);
  const dead=windAt({seed:'ilha',rules:{strength:0},weather,absHour:50,x:20,y:20});
  assert.deepEqual(dead,{x:0,y:0,speed:0,gust:0});
  const soft=windAt({seed:'ilha',rules:{strength:.2},weather,absHour:50,x:20,y:20});
  assert.ok(soft.speed<=.2);
});
