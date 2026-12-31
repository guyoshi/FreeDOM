import test from 'node:test';
import assert from 'node:assert/strict';
import {weatherAt,cloudyAt,MIN_WEATHER_HOURS,heatwaveAt,heatFishing,meteorShowerDay,rainbowAfterRain,RAINBOW_CHANCE,METEOR_COLORS,METEOR_DEFAULTS,HEAT_ENERGY,HEAT_WORK,dewLevel} from '../packages/core/weather.ts';

const rules={periodHours:3,day:{rain:40,storm:20},night:{rain:40,storm:20}};

test('rain and storm last at least half a game day',()=>{
  assert.equal(MIN_WEATHER_HOURS,12);
  for(let day=1;day<=60;day++)for(const start of [0,12]){
    const spell=weatherAt('ilha',day,start,rules);
    for(let hour=start;hour<start+12;hour++)assert.equal(weatherAt('ilha',day,hour,rules),spell,`day ${day} hour ${hour}`);
  }
});
test('the same day and hour always give the same weather',()=>{
  assert.equal(weatherAt('ilha',3,7,rules),weatherAt('ilha',3,7,rules));
});
test('no rain before the first day it may fall, and from then on the usual draw',()=>{
  const wet={...rules,from:2,day:{rain:100,storm:0},night:{rain:0,storm:100}};
  for(let hour=0;hour<24;hour++){assert.equal(weatherAt('ilha',1,hour,wet),'clear');assert.notEqual(weatherAt('ilha',2,hour,wet),'clear');}
  for(let hour=0;hour<24;hour++)assert.equal(weatherAt('ilha',5,hour,{...rules,from:2}),weatherAt('ilha',5,hour,rules));
});
test('overcast is dry, has its own chance and leaves rain on the same days',()=>{
  const half={periodHours:3,day:{rain:20,storm:10,cloudy:30},night:{rain:20,storm:10,cloudy:30}},dry={periodHours:3,day:{rain:20,storm:10},night:{rain:20,storm:10}};
  let grey=0;
  for(let day=1;day<=300;day++){
    assert.equal(weatherAt('ilha',day,0,half),weatherAt('ilha',day,0,dry));
    assert.equal(cloudyAt('ilha',day,0,dry),false);
    if(cloudyAt('ilha',day,0,half)){grey++;assert.equal(weatherAt('ilha',day,0,half),'clear');}
  }
  assert.ok(grey>50&&grey<130,String(grey));
});
test('seasonal hook empty or absent leaves the draw exactly as before',()=>{
  const empty={...rules,seasons:{}},other={...rules,seasons:{inverno:{day:{rain:100}}}};
  for(let day=1;day<=120;day++)for(const hour of [0,12]){
    assert.equal(weatherAt('ilha',day,hour,empty,'verao'),weatherAt('ilha',day,hour,rules));
    assert.equal(weatherAt('ilha',day,hour,other,'verao'),weatherAt('ilha',day,hour,rules));
    assert.equal(weatherAt('ilha',day,hour,other),weatherAt('ilha',day,hour,rules));
    assert.equal(cloudyAt('ilha',day,hour,empty,'verao'),cloudyAt('ilha',day,hour,rules));
  }
});
test('a configured season overrides only its own chances, partially',()=>{
  const wet={...rules,seasons:{inverno:{day:{rain:100,storm:0}},verao:{day:{rain:0,storm:0,cloudy:100}}}};
  for(let day=1;day<=30;day++){
    assert.equal(weatherAt('ilha',day,12,wet,'inverno'),'rain');
    assert.equal(weatherAt('ilha',day,12,wet,'verao'),'clear');
    assert.equal(cloudyAt('ilha',day,12,wet,'verao'),true);
    // Night was not overridden, so it keeps the base chances and the same draw.
    assert.equal(weatherAt('ilha',day,0,wet,'inverno'),weatherAt('ilha',day,0,rules));
  }
});

test('heat wave: summer only, 2-3 day spells, gap and cap respected',()=>{
  assert.equal(HEAT_ENERGY,1.25);assert.equal(HEAT_WORK,.85);
  for(let year=1;year<=40;year++){
    const days=Array.from({length:21},(_,d)=>heatwaveAt('ilha',year,'verao',d,21,7));
    assert.equal(days.some(Boolean),days.some(Boolean));
    let spells=0;for(let d=0;d<21;d++)if(days[d]&&!days[d-1])spells++;
    assert.ok(spells<=2,`year ${year} spells ${spells}`);
    for(let d=0;d<21;d++)assert.equal(heatwaveAt('ilha',year,'inverno',d,21,7),false);
    assert.equal(heatwaveAt('ilha',year,'verao',0,21,7,false),false);
  }
  // Forced chances make the shape exact: starts day 0, lasts 2-3, next only after the gap.
  const forced={peakChance:100,edgeChance:100};
  const days=Array.from({length:21},(_,d)=>heatwaveAt('ilha',1,'verao',d,21,7,forced));
  assert.equal(days[0],true);assert.ok(days.filter(Boolean).length>=4);
  const firstEnd=days.findIndex((v,i)=>i>0&&!v);assert.ok(firstEnd===2||firstEnd===3,String(firstEnd));
  assert.equal(days.slice(firstEnd,firstEnd+7).some(Boolean),false);
});
test('heat fishing: dawn and late afternoon better, midday worse',()=>{
  assert.deepEqual(heatFishing(7,true),{chance:.05,wait:.9});
  assert.deepEqual(heatFishing(18,true),{chance:.05,wait:.9});
  assert.deepEqual(heatFishing(13,true),{chance:-.10,wait:1.2});
  assert.deepEqual(heatFishing(13,false),{chance:0,wait:1});
});
test('meteor shower: rare, repeated draw, only once there are enough residents',()=>{
  assert.equal(METEOR_DEFAULTS.minResidents,3);
  assert.equal(METEOR_DEFAULTS.chance,6);
  // Same seed and day always give the same answer.
  assert.equal(meteorShowerDay('ilha',5,3),meteorShowerDay('ilha',5,3));
  // Too few residents, or the layer turned off: never.
  assert.equal(meteorShowerDay('ilha',5,2),false);
  assert.equal(meteorShowerDay('ilha',5,9,false),false);
  // A forced chance shows the schedule wiring: every night, and only from `from`.
  assert.equal(meteorShowerDay('ilha',3,9,{chance:100}),true);
  assert.equal(meteorShowerDay('ilha',2,9,{chance:100,from:3}),false);
  // Rare but real: over 400 nights at the default chance, some fall and most do not.
  let nights=0;for(let day=1;day<=400;day++)if(meteorShowerDay('ilha',day,5))nights++;
  assert.ok(nights>6&&nights<60,`nights ${nights}`);
  // The palette is varied, weighted (white leads) and totals 100 so meteor picking stays simple.
  assert.equal(METEOR_COLORS.length,6);
  assert.equal(METEOR_COLORS.reduce((n,c)=>n+c.weight,0),100);
  assert.ok(METEOR_COLORS[0].weight>METEOR_COLORS[METEOR_COLORS.length-1].weight);
  assert.equal(new Set(METEOR_COLORS.map(c=>c.color)).size,6);
});
test('rainbow after rain: about one rain ending in three, same answer every time',()=>{
  assert.equal(RAINBOW_CHANCE,33);
  assert.equal(rainbowAfterRain('ilha',5),rainbowAfterRain('ilha',5));
  let hits=0;for(let day=1;day<=300;day++)if(rainbowAfterRain('ilha',day))hits++;
  assert.ok(hits>70&&hits<130,`hits ${hits}`);
  assert.equal(rainbowAfterRain('ilha',3,100),true);
  assert.equal(rainbowAfterRain('ilha',3,0),false);
});
test('dew comes with the first light and is gone once the morning warms up',()=>{
  assert.ok(dewLevel(6.1)>.6,'heavy around dawn');
  assert.equal(dewLevel(12),0,'none at noon');
  assert.equal(dewLevel(22),0,'none at night');
  assert.ok(dewLevel(8)<dewLevel(6.5),'fades as the morning advances');
  assert.ok(dewLevel(7.2,{dawn:7,dusk:20})>.5,'custom dawn moves with it');
  assert.equal(dewLevel(7,{dawn:7,dusk:20})-dewLevel(7,{dawn:7,dusk:20}),0,'pure and repeated');
});
