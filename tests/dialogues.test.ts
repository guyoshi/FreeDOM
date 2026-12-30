import test from 'node:test';
import assert from 'node:assert/strict';
import {pickTalk,told,talkTreeSchema} from '../packages/core/dialogues.ts';
import type {TalkTree} from '../packages/core/dialogues.ts';

const tree=(id:string,extra:Partial<TalkTree>={}):TalkTree=>({id,kind:'loose',who:'lina',ask:'Oi?',answers:[],...extra});
const ctx={who:'lina',day:3,hour:10,friends:[],known:[],untaught:[]};
const trees=[tree('dl02-lin-02',{stage:'first'}),tree('dl02-lin-03',{stage:'early'}),
  tree('briga',{kind:'fight'}),tree('solta'),tree('pergunta',{answers:[
    {text:'Sim.',effect:'none',reply:'Boa.'},{text:'Não.',effect:'none',reply:'Tudo bem.'}]})];

test('first contact comes first, once; early follows, never over trouble',()=>{
  assert.equal(pickTalk(trees,ctx,'')?.tree.id,'dl02-lin-02');
  const seen=told('',{tree:trees[0]},3);
  assert.equal(pickTalk(trees,{...ctx,met:true},seen)?.tree.id,'dl02-lin-03');
  assert.equal(pickTalk(trees,{...ctx,met:true,fight:'noah'},seen)?.tree.id,'briga');
  const both=told(seen,{tree:trees[1]},4);
  assert.ok(['solta','pergunta'].includes(pickTalk(trees,{...ctx,day:40,met:true},both)?.tree.id??''),
    'staged trees never come back, loose lines do');
});

test('a loose line needs no answers; a question keeps neutral choices',()=>{
  assert.equal(talkTreeSchema.safeParse(tree('dl02-lin-04')).success,true);
  assert.equal(talkTreeSchema.safeParse({...tree('x'),stage:'first'}).success,true);
  assert.equal(talkTreeSchema.safeParse({...tree('x'),stage:'depois'}).success,false);
});
