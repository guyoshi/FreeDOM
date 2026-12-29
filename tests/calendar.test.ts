import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarSchema,dateOf} from '../packages/core/calendar.ts';

const calendar=calendarSchema.parse({months:['Um','Dois','Três','Quatro'],daysPerMonth:5,format:'{day} de {month}, {year}',
  seasons:[{id:'frio',name:'Frio',from:2},{id:'calor',name:'Calor',from:4}]});

test('a day count becomes day, month and year',()=>{
  assert.equal(dateOf(calendar,1).label,'1 de Um, 1');
  assert.equal(dateOf(calendar,5).label,'5 de Um, 1');
  assert.equal(dateOf(calendar,6).label,'1 de Dois, 1');
  assert.equal(dateOf(calendar,20).label,'5 de Quatro, 1');
  assert.equal(dateOf(calendar,21).label,'1 de Um, 2');
});
test('seasons last until the next one and run over the new year',()=>{
  assert.deepEqual([1,6,11,16,21].map(d=>dateOf(calendar,d).season?.id),['calor','frio','frio','calor','calor']);
  assert.equal(dateOf(calendarSchema.parse({months:['Um'],daysPerMonth:3}),4).season,undefined);
});
test('a season cannot start on a month that does not exist or on a taken one',()=>{
  assert.throws(()=>calendarSchema.parse({...calendar,seasons:[{id:'x',name:'X',from:5}]}));
  assert.throws(()=>calendarSchema.parse({...calendar,seasons:[{id:'x',name:'X',from:1},{id:'y',name:'Y',from:1}]}));
});
