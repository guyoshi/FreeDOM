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
test('a worn tool is a notice: over the work ring, below alert, talk, need, missing and escaped',()=>{
  const worn=['picareta'];
  assert.equal(pickBubble({worn,work})?.kind,'worn');
  assert.equal(pickBubble({worn,work,daily:{kind:'dots'}})?.kind,'worn');
  assert.equal(pickBubble({worn,work,escaped:true})?.kind,'escaped');
  assert.equal(pickBubble({worn,work,missing:['machado']})?.kind,'missing');
  assert.equal(pickBubble({worn,work,need:['need:food']})?.kind,'need');
  assert.equal(pickBubble({worn,work,wantsTalk:true})?.kind,'talk');
  assert.equal(pickBubble({worn,work,scared:true})?.kind,'alert');
  assert.deepEqual(pickBubble({worn:['machado','picareta']}),{kind:'worn',items:['machado','picareta']});
});
test('phrases become pictures and a full bag is an icon',()=>{
  assert.deepEqual(pickBubble({daily:{kind:'text',text:'Bom dia! 🌞'}}),{kind:'emoji',text:'🌞'});
  assert.equal(pickBubble({daily:{kind:'text',text:'Bom dia!'}})?.kind,'dots');
  assert.equal(pickBubble({missing:['need:bag']})?.kind,'full');
});
test('the cold line shows in full over the snowflake, below talk and startle',()=>{
  const cold={kind:'text' as const,text:'Brrr, que frio!',words:true};
  assert.deepEqual(pickBubble({daily:cold,need:['need:cold']}),{kind:'words',text:'Brrr, que frio!'});
  assert.equal(pickBubble({daily:cold,wantsTalk:true})?.kind,'talk','important talk is never covered');
  assert.equal(pickBubble({daily:cold,scared:true})?.kind,'alert');
  assert.equal(pickBubble({need:['need:cold']})?.kind,'need','the flake returns when the line ends');
});
