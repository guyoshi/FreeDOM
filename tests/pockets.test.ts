import test from 'node:test';
import assert from 'node:assert/strict';
import {PURSE_PROFILES,pursesSchema,partOfPurse,purseProfile,spendFromPurse} from '../packages/core/pockets.ts';
import {newGame} from './fixtures/island-game.ts';
import {Game} from '../packages/core/game.ts';

test('most residents are balanced with their own money',()=>{
  const ids=Array.from({length:500},(_,i)=>'morador-'+i),of=(p:string)=>ids.filter(id=>purseProfile(id)===p).length;
  assert.ok(of('equilibrado')>ids.length/2,'balanced is the majority');
  assert.ok(of('poupador')>0&&of('gastador')>0,'there are savers and spenders');
  assert.deepEqual([...new Set(ids.map(id=>purseProfile(id)))].sort(),[...PURSE_PROFILES].sort());
  assert.equal(purseProfile('bento'),purseProfile('bento'),'the same in every game');
  assert.equal(purseProfile('bento','gastador'),'gastador','the project may choose one');
});

test('a spender parts with more of the purse than a saver, never more than it holds',()=>{
  assert.ok(partOfPurse(100,'gastador')>partOfPurse(100,'equilibrado'));
  assert.ok(partOfPurse(100,'equilibrado')>partOfPurse(100,'poupador'));
  assert.equal(partOfPurse(0,'gastador'),0);
  assert.equal(spendFromPurse(30,10),20);
  assert.throws(()=>spendFromPurse(5,10),/insuficiente/);
  assert.throws(()=>spendFromPurse(10,1.5),/insuficiente/);
  assert.deepEqual(pursesSchema.parse({bento:30,gui:0}),{bento:30,gui:0});
});

test('coins given by the player are the resident\'s own and stay in the save',()=>{
  const w=newGame('blank','Ilha',8,6);
  w.project.economy={currencies:[{id:'coins',name:'Moedas',icon:'🪙',initial:100}],items:[],inventory:{slots:9},warehouse:{slots:9}};
  const g=new Game(w.project,w.rules),id=g.sim.state().world.entities[1].id,coin=g.project.economy!.currencies[0].id;
  assert.equal(g.purseOf(id),0,'everyone starts with nothing of their own');
  assert.equal(g.store!.money[coin],0,'and the community starts 0/0');
  g.devMoney(coin,'set',100);
  g.giveMoney(id,30);
  assert.equal(g.store!.money[coin],70,'the coins leave the community\'s purse');
  assert.equal(g.purseOf(id),30,'and become the resident\'s own');
  g.giveMoney(id,5);
  assert.equal(g.purseOf(id),35,'more can be given on the same day when no needs rule asks for one present a day');
  assert.throws(()=>g.giveMoney(id,1000),/não tem tudo isso/);
  assert.throws(()=>g.giveMoney(id,0),/inválida/);
  assert.throws(()=>g.giveMoney('ninguem',1),/não está por aqui/);
  const again=new Game(w.project,w.rules,JSON.parse(JSON.stringify(g.save())));
  assert.equal(again.purseOf(id),35,'the purse comes back after loading');
  assert.equal(again.store!.money[coin],65);
  assert.ok(PURSE_PROFILES.includes(again.purseProfileOf(id)));
});
