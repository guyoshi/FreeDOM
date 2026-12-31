import test from 'node:test';
import assert from 'node:assert/strict';
import {natureSchema,newNature,natureDawn,natureRain,type Piece} from '../packages/core/nature.ts';
import {bandRank,propBand} from '../packages/runtime-phaser/world-items.ts';
const base={pack:'n',nests:{trees:['i:arvore'],percent:3},hives:{trees:['i:arvore'],count:1,picks:3,respawnDays:3},anthills:{count:1,on:'i:grama',smallDays:7,bigDays:5,respawnDays:2}};
const ground={hiveSpots:()=>[{x:1,y:1,tree:'a'}],antCells:()=>[{x:20,y:20}]};
test('a game names its own hives and anthills',()=>{
  const rules=natureSchema.parse({...base,names:{hive:'hive-full',anthill:'ants-small',fedAnthill:'ants-fed',baitAnthill:'ants-big'}}),state=newNature();
  let list:Piece[]=natureDawn('s',rules,state,[],1,ground);
  assert.deepEqual(list.map(p=>p.prop).sort(),['ants-small','hive-full']);
  list=natureDawn('s',rules,state,list.map(p=>p.prop==='ants-small'?{...p,prop:'ants-fed'}:p),2,ground);
  assert.ok(list.some(p=>p.prop==='ants-big'));
  assert.ok(natureRain(rules,state,list,2).some(p=>p.prop==='ants-small'));
});
test('without names the usual ones apply',()=>{
  assert.deepEqual(natureDawn('s',natureSchema.parse(base),newNature(),[],1,ground).map(p=>p.prop).sort(),['colmeia-mel','formiga-p']);
});
test('a hive hangs in its tree, and a fallen dry hive never fills and vanishes after a long while',()=>{
  const rules=natureSchema.parse(base),state=newNature();
  let list=natureDawn('s',rules,state,[],1,ground);
  const hive=list.find(p=>p.prop==='colmeia-mel')!;
  assert.equal(hive.x,1);assert.equal(hive.y,1);assert.ok((hive.dy??0)<-1,'hanging in the canopy, not on the ground');
  assert.equal(state.tree['1,1'],'a');
  // Tree felled with honey: fallen hive keeps its honey until picked, then dry, never refills.
  list=list.map(p=>p===hive?{id:p.id,pack:p.pack,prop:'colmeia-caida',x:2,y:2}:p);state.born['2,2']=2;delete state.tree['1,1'];
  list=natureDawn('s',rules,state,list,3,ground);
  assert.ok(list.some(p=>p.prop==='colmeia-caida'),'honey stays on the ground');
  list=list.map(p=>p.prop==='colmeia-caida'?{...p,prop:'colmeia-seca'}:p);state.born['2,2']=3;
  for(let day=4;day<=9;day++){list=natureDawn('s',rules,state,list,day,ground);
    assert.ok(!list.some(p=>p.prop==='colmeia-mel'&&p.x===2),'dry hive never fills again');
    assert.ok(list.some(p=>p.prop==='colmeia-seca'),'still there after a while');}
  list=natureDawn('s',rules,state,list,10,ground);
  assert.ok(!list.some(p=>p.prop==='colmeia-seca'),'gone after a long while');
});
test('a hanging hive always draws in front of the canopy, facing the player',()=>{
  // The tree may itself be an over-layer prop; the hive still wins.
  assert.equal(propBand({over:true},{dy:-1.35}),'hanging');
  assert.equal(propBand({over:false},{dy:-1.35}),'hanging');
  assert.ok(bandRank.hanging>bandRank.over,'in front of over-canopies');
  assert.ok(bandRank.hanging>bandRank.standing,'in front of standing trees');
  // A fallen hive is on the ground again: ordinary standing order.
  assert.equal(propBand({over:false},{}),'standing');
  assert.equal(propBand({ground:true,over:true},{dy:-1.35}),'flat');
});
