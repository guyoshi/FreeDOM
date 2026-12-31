import test from 'node:test';
import assert from 'node:assert/strict';
import {shelfOffers} from '../packages/core/shelf.ts';

type Args=Parameters<typeof shelfOffers>;
const economy={shop:{title:'Loja',currency:'moedas',shelf:{currency:'conchas',weekly:1,upgrades:[],
  rare:{price:15,items:['movel-raro']},fullMoon:{price:3,items:['semente-noturna']}},offers:[]}} as unknown as Args[0];
// The night seed is not a shelf-coin item, so it can only come from the full-moon slot (deterministic).
const items=[
  {id:'movel-raro',name:'Móvel raro',currency:'conchas',price:15},
  {id:'enfeite',name:'Enfeite',currency:'conchas',price:5},
  {id:'semente-noturna',name:'Semente noturna',currency:'moedas',price:3}
] as unknown as Args[2];
const now=(fullMoon:boolean)=>({day:10,fullMoon,storm:false,drawn:()=>true,available:()=>true});

test('full moon: the rare piece gets a 20% discount and the night seed appears',()=>{
  const normal=shelfOffers(economy,{} as never,items,now(false));
  const moon=shelfOffers(economy,{} as never,items,now(true));
  const rareN=normal.find(o=>o.id.startsWith('rare:'))!,rareM=moon.find(o=>o.id.startsWith('rare:'))!;
  assert.ok(rareN&&rareM,'rare offer on both nights');
  assert.equal(rareM.price,Math.ceil(rareN.price*.8));
  assert.equal(normal.some(o=>o.id==='moon:semente-noturna'),false);
  const special=moon.find(o=>o.id==='moon:semente-noturna');
  assert.ok(special,'night seed appears on the full moon');
  assert.equal(special!.price,3);
});
