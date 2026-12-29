import test from 'node:test';
import assert from 'node:assert/strict';
import {interactionOf,interactionsOf,mixId,mixItems,resolveMix} from '../packages/core/pot.ts';
import {rulesSchema} from '../packages/core/rules.ts';
const base={schemaVersion:1,attributes:[],autonomy:[],objectTypes:[{id:'fire',label:'Fire',interactions:[{id:'rest',label:'Rest',work:1}]},{id:'oven',label:'Oven',interactions:[]},{id:'stone',label:'Stone',interactions:[]}]};
const pot={max:3,stations:{fire:['fire'],oven:['fire','oven']},burnt:'coal',
  recipes:[
    {id:'cook-soup',label:'Soup',item:'soup',place:'fire',needs:[{item:'carrot',count:2},{item:'salt',count:1}],swap:['carrot'],work:10,burn:50},
    {id:'cook-stew',label:'Stew',item:'stew',place:'fire',needs:[{item:'potato',count:1},{item:'salt',count:1},{item:'fish',count:1}],swap:['potato'],work:10,known:true},
    {id:'cook-cake',label:'Cake',item:'cake',place:'oven',needs:[{item:'flour',count:1},{item:'apple',count:1}],work:10},
    {id:'cook-joke',label:'Joke',item:'joke',place:'fire',needs:[{item:'pebble',count:1}],work:10}],
  groups:[['carrot','potato','beet']],extras:['salt','flour'],
  improvised:[{id:'sea',label:'Sea',match:'any',of:['fish'],items:['sea-1','sea-2']},{id:'sweet',label:'Sweet',match:'most',of:['apple'],items:['sweet-1']},{id:'thing',label:'Thing',match:'most',of:[],items:['thing-1']}]};
const rules=rulesSchema.parse({...base,pot});
const price:Record<string,number>={carrot:10,potato:10,beet:60,salt:5,fish:100,apple:10,flour:10,soup:40,stew:150,cake:50,'sea-1':20,'sea-2':120,'sweet-1':20,'thing-1':20};
const worth=(i:string)=>({price:price[i]??0,food:i==='apple'?900:i==='sweet-1'?500:0});
const mix=(type:string,...items:string[])=>resolveMix(rules,type,items,worth);
test('exact ingredients make the recipe, using only what it needs',()=>{
  const m=mix('fire','salt','carrot')!;assert.equal(m.kind,'exact');assert.equal(m.key,'cook-soup');
  assert.deepEqual(m.interaction.requires,[{item:'carrot',count:2},{item:'salt',count:1}]);assert.deepEqual(m.interaction.gives,[{item:'soup',count:1}]);
});
test('one of the same group stands in, and a dearer one makes more portions',()=>{
  const cheap=mix('fire','potato','salt')!;assert.equal(cheap.kind,'swap');assert.deepEqual(cheap.interaction.requires[0],{item:'potato',count:2});assert.equal(cheap.interaction.gives[0].count,1);
  assert.equal(mix('fire','beet','salt')!.interaction.gives[0].count,4);
});
test('a mix that is no recipe still gives a dish worth and feeding as much',()=>{
  const sea=mix('fire','fish','apple')!;assert.equal(sea.kind,'improvised');assert.equal(sea.key,'sea');assert.deepEqual(sea.interaction.gives,[{item:'sea-2',count:1}]);
  assert.deepEqual(mix('fire','apple')!.interaction.gives,[{item:'sweet-1',count:2}]);
  assert.equal(mix('fire','flour')!.key,'thing');assert.equal(sea.interaction.burn,undefined);
});
test('hints: the one thing missing, or the station it needs',()=>{
  assert.equal(mix('fire','fish','beet')!.missing,'salt');
  assert.equal(mix('fire','flour','apple')!.elsewhere,'oven');assert.equal(mix('oven','flour','apple')!.key,'cook-cake');
});
test('what is not food stays out, and other objects are no station',()=>{
  assert.equal(mix('fire','pebble')!.key,'cook-joke');
  assert.deepEqual(mix('fire','pebble','apple')!.interaction.requires,[{item:'apple',count:1}]);
  assert.equal(mix('fire','wood'),undefined);assert.equal(mix('stone','apple'),undefined);assert.equal(mix('fire','apple','fish','salt','carrot'),undefined);
});
test('the ingredients travel in the interaction id',()=>{
  const id=mixId(['salt','carrot','salt']);assert.match(id,/^[a-z][a-z0-9_-]*$/);assert.deepEqual(mixItems(id),['carrot','salt']);
  assert.equal(interactionOf(rules,'fire',id,worth)!.id,'cook-soup');assert.equal(interactionOf(rules,'fire','cook-cake',worth),undefined);
  assert.deepEqual(interactionsOf(rules,'fire').map(i=>i.id),['rest','cook-soup','cook-stew','cook-joke']);assert.equal(mixItems('rest'),undefined);
});
test('rules without a pot keep working as before; an unknown station is refused',()=>{
  assert.deepEqual(interactionsOf(rulesSchema.parse(base),'fire').map(i=>i.id),['rest']);
  assert.throws(()=>rulesSchema.parse({...base,pot:{...pot,stations:{nowhere:['fire']}}}),/Unknown pot station/);
});
