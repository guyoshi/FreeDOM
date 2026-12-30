import test from 'node:test';
import assert from 'node:assert/strict';
import {bedShift,stepMood} from '../packages/core/mood.ts';
import type {MoodInput} from '../packages/core/mood.ts';

const input=(x:Partial<MoodInput>={}):MoodInput=>({day:1,hour:8,asleep:false,free:false,talent:false,wet:false,storm:false,sheltered:false,byFire:false,rain:-50,...x});
/** One day, an hour at a time. */
const day=(s:Record<string,string>,n:number,x:Partial<MoodInput>={})=>{const events:string[]=[];let last=stepMood(s,input({day:n,hour:6,...x}));
  events.push(...last.events.map(e=>e.cause+':'+e.kind));
  for(let h=7;h<20;h++){last=stepMood(s,input({day:n,hour:h,...x}));events.push(...last.events.map(e=>e.cause+':'+e.kind));}
  return {...last,all:events};};

test('days of only work are warned about before they weigh',()=>{
  const s:Record<string,string>={};
  assert.equal(day(s,1).shift,0);assert.equal(day(s,2).shift,0);
  const third=day(s,3);assert.ok(third.all.includes('overwork:warn'));assert.equal(third.shift,0);
  assert.equal(day(s,4).shift,-50);assert.equal(day(s,5).shift,-100);assert.equal(day(s,6).shift,-100);
  const off=day(s,7,{free:true});assert.ok(off.all.includes('overwork:end'));assert.equal(off.shift,0);
});
test('working in the rain weighs after an hour, and a roof takes it away',()=>{
  const s:Record<string,string>={};
  const wet=day(s,1,{wet:true});assert.ok(wet.all.indexOf('rain:warn')<wet.all.indexOf('rain:start'));assert.equal(wet.shift,-50);
  assert.equal(day(s,1,{wet:true,storm:true}).shift,-100);
  assert.equal(stepMood(s,input({hour:20,sheltered:true})).shift,0);
  assert.equal(day({},1,{wet:true,rain:50}).shift,50);assert.equal(day({},1,{wet:true,rain:0}).shift,0);
});
test('the bed is felt until noon, and the bad causes have a ceiling',()=>{
  assert.equal(bedShift(-150),-50);assert.equal(bedShift(-50),0);assert.equal(bedShift(60),50);
  const s:Record<string,string>={m_bed:'-50'};
  assert.equal(stepMood(s,input({hour:8})).shift,-50);assert.equal(stepMood(s,input({hour:13})).shift,0);
  const all:Record<string,string>={m_bed:'-50',m_streak:'9',m_day:'1',m_wet:'3'};
  assert.equal(stepMood(all,input({wet:true,storm:true})).shift,-200);
});

test('a decorated home or a piece of their taste lifts the mood, positive only',()=>{
  const s:Record<string,string>={};
  const dec=stepMood(s,input({hour:13,decor:25}));
  assert.equal(dec.shift,25);assert.ok(dec.causes.includes('decor'));
  assert.equal(stepMood(s,input({hour:13,decor:50})).shift,50);
  const gone=stepMood(s,input({hour:13,decor:0}));
  assert.equal(gone.shift,0);assert.ok(!gone.causes.includes('decor'));assert.ok(gone.events.some(e=>e.cause==='decor'&&e.kind==='end'));
});
test('heat wave in the sun: lovers gain, others lose, shade clears it',()=>{
  const s:Record<string,string>={};
  const hot=stepMood(s,input({hour:13,heatSun:true,heat:50}));
  assert.equal(hot.shift,50);assert.ok(hot.causes.includes('heat'));
  assert.equal(stepMood(s,input({hour:13,heatSun:true,heat:-75})).shift,-75);
  const shade=stepMood(s,input({hour:14,heatSun:false,heat:-75}));
  assert.equal(shade.shift,0);assert.ok(shade.events.some(e=>e.cause==='heat'&&e.kind==='end'));
});
