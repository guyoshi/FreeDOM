import test from 'node:test';
import assert from 'node:assert/strict';
import {DAY_CAP,earnTrust,noteDay} from '../packages/core/trust.ts';
import {presentOf} from '../packages/core/social.ts';

test('each way of earning trust counts once a day, up to the ceiling',()=>{
  const s:Record<string,string>={},a:Record<string,number>={};
  assert.equal(earnTrust(s,a,1,'talk',5),5);assert.equal(earnTrust(s,a,1,'talk',5),0);assert.equal(a.trust,205);
  earnTrust(s,a,1,'gift',20);earnTrust(s,a,1,'sleep',15);assert.equal(earnTrust(s,a,1,'x',99),DAY_CAP-40);
});
test('a day without hunger and with work done is paid at its end',()=>{
  const s:Record<string,string>={},a:Record<string,number>={};
  noteDay(s,a,1,{hungry:false,limit:false,working:true});noteDay(s,a,2,{hungry:true,limit:false,working:true});assert.equal(a.trust,225);
  noteDay(s,a,3,{hungry:false,limit:true,working:true});assert.equal(a.trust,235);
});
test('what a resident likes wins over what nobody wants',()=>{
  const likes={favorite:'sucata',liked:[],disliked:'pedra'},groups={junk:['sucata','pneu'],dull:['areia']};
  assert.equal(presentOf(likes,groups,'sucata'),'favorite');assert.equal(presentOf(likes,groups,'pneu'),'junk');
  assert.equal(presentOf(likes,groups,'areia'),'dull');assert.equal(presentOf(likes,groups,'pedra'),'disliked');
});
