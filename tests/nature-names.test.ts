import test from 'node:test';
import assert from 'node:assert/strict';
import {natureSchema,newNature,natureDawn,natureRain,type Piece} from '../packages/core/nature.ts';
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
