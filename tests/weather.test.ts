import test from 'node:test';
import assert from 'node:assert/strict';
import {weatherAt,MIN_WEATHER_HOURS} from '../packages/core/weather.ts';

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
