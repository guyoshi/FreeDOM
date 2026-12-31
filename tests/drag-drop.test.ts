import test from 'node:test';
import assert from 'node:assert/strict';
import {boxAt,dropFrom,dragged,isDrag,DRAG_SLOP} from '../packages/core/drag-drop.ts';
import {transfer,slotsUsed} from '../packages/core/storage.ts';

const boxes=[{id:'warehouse',left:40,top:100,right:300,bottom:420},{id:'inventory',left:420,top:100,right:700,bottom:420}];

test('the box under the pointer says where the item lands, and its own box is not a place',()=>{
  assert.equal(boxAt(boxes,120,200),'warehouse');
  assert.equal(boxAt(boxes,600,300),'inventory');
  assert.equal(boxAt(boxes,330,200),undefined,'no gap between the boxes');
  assert.equal(dropFrom('warehouse','inventory'),'inventory');
  assert.equal(dropFrom('warehouse','warehouse'),undefined,'dropped back home: nothing happens');
  assert.equal(dropFrom('warehouse',undefined),undefined);
});

test('a shaky hand is still a click; only a real move drags',()=>{
  assert.equal(isDrag({x:10,y:10},10+DRAG_SLOP-1,10),false);
  assert.equal(isDrag({x:10,y:10},10+DRAG_SLOP,10),true);
  assert.equal(isDrag({x:10,y:10},14,18),true,'diagonal also counts');
});

test('a drag takes what was marked for that item, or the whole stack',()=>{
  const base={marked:{pedra:3},side:'warehouse',from:'warehouse',id:'pedra',have:10};
  assert.equal(dragged(base),3,'a quantidade marcada manda');
  assert.equal(dragged({...base,id:'madeira'}),10,'sem marcação, vai a pilha inteira');
  assert.equal(dragged({...base,side:'inventory'}),10,'marcado no outro lado não vale aqui');
  assert.equal(dragged({...base,marked:{pedra:99}}),10,'nunca mais do que existe');
  assert.equal(dragged({...base,marked:{pedra:0}}),1,'zero vira um');
  assert.equal(dragged({...base,have:0}),0,'nada para levar');
});

test('what the hand carries is what the store moves: the marked amount or the whole stack',()=>{
  const economy={currencies:[{id:'coin',name:'Moeda',icon:'🪙',initial:0}],
    items:[{id:'pedra',name:'Pedra',icon:'🪨',category:'material'},{id:'madeira',name:'Madeira',icon:'🪵',category:'material'}],
    inventory:{slots:4},warehouse:{slots:4}} as never;
  const store={money:{coin:0},inventory:{pedra:10},warehouse:{}} as never;
  // Arrastando a pilha inteira do inventário para o armazém.
  const all=dragged({marked:{},side:'inventory',from:'inventory',id:'pedra',have:10});
  const moved=transfer(store,economy,'inventory',{pedra:all});
  assert.deepEqual([moved.inventory.pedra,moved.warehouse.pedra],[undefined,10]);
  // Arrastando só o que estava marcado.
  const some=dragged({marked:{pedra:3},side:'inventory',from:'inventory',id:'pedra',have:10});
  const part=transfer(store,economy,'inventory',{pedra:some});
  assert.deepEqual([part.inventory.pedra,part.warehouse.pedra,some],[7,3,3]);
  assert.equal(slotsUsed(part.warehouse),1);
});
