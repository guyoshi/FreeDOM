import test from 'node:test';
import assert from 'node:assert/strict';
import {pickBubble} from '../packages/core/head-stack.ts';

const work={progress:.5,icon:'🪓'};
test('only one balloon: startle, talk, need or missing, work ring, then dots and sleep',()=>{
  const all={scared:true,wantsTalk:true,need:['need:food'],missing:['machado'],work,daily:{kind:'sleep' as const},canTalk:true};
  assert.equal(pickBubble(all)?.kind,'alert');
  assert.equal(pickBubble({...all,scared:false})?.kind,'talk');
  assert.equal(pickBubble({...all,scared:false,wantsTalk:false})?.kind,'need');
  assert.equal(pickBubble({missing:['machado'],work})?.kind,'missing');
  assert.equal(pickBubble({work,daily:{kind:'dots'},canTalk:true})?.kind,'work');
  assert.equal(pickBubble({daily:{kind:'sleep'},canTalk:true})?.kind,'sleep');
  assert.equal(pickBubble({canTalk:true}),undefined,'being able to talk is no balloon by itself');
  assert.equal(pickBubble({}),undefined);
});
test('phrases become pictures and a full bag is an icon',()=>{
  assert.deepEqual(pickBubble({daily:{kind:'text',text:'Bom dia! 🌞'}}),{kind:'emoji',text:'🌞'});
  assert.equal(pickBubble({daily:{kind:'text',text:'Bom dia!'}})?.kind,'dots');
  assert.equal(pickBubble({missing:['need:bag']})?.kind,'full');
});
