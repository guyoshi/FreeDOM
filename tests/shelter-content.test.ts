import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {previewIslandUpdate} from '../examples/island/update-content.ts';
import {buy,newStore} from '../packages/core/storage.ts';
import {collisionOf} from '../packages/core/collision.ts';
import content from '../examples/island/shelters/content.json' with {type:'json'};
const sample=JSON.parse(readFileSync(new URL('../examples/island/default-project.json',import.meta.url),'utf8'));

test('shelter authoring update registers shop items, editable empty model and compact tent model, preserving the existing scene',()=>{
  const result=previewIslandUpdate(sample),p=result.workspace.project;
  assert.equal(result.shelters,true);assert.deepEqual(p.scene,sample.project.scene);
  const house=p.maps!.find(m=>m.id==='modelo-casa-nivel1')!,tent=p.maps!.find(m=>m.id==='modelo-tenda')!;
  assert.equal(house.width,5);assert.equal(house.height,6);
  assert.equal(house.tiles.filter(x=>x==='ts-pisocasa-0').length,20);
  assert.equal(house.packProps!.length,1);assert.equal(house.packProps![0].prop,'saida-interna');
  assert.equal(tent.packProps!.length,1);assert.equal(tent.packProps![0].prop,'saco-de-dormir');
  assert.equal(tent.width*tent.height-tent.blocked.length,2);
  assert.equal(content.templates.tenda.decorate,false);
  const collision=collisionOf(p,tent);
  assert.equal(collision.passable({x:1,y:1}),true);
  assert.equal(collision.passable({x:1,y:2}),true);
  assert.equal(collision.passable({x:0,y:2}),false);
  const pack=p.packs!.find(p=>p.id==='abrigos-iniciais')!;
  assert.deepEqual(pack.props.find(p=>p.id==='armario')!.footprint,{w:2,h:1});
  assert.deepEqual(pack.props.find(p=>p.id==='cama')!.footprint,{w:1,h:2});
  assert.equal(previewIslandUpdate(result.workspace).shelters,false);
  house.folder='Meu modelo';
  const after=previewIslandUpdate(result.workspace).workspace;
  assert.equal(after.project.maps!.find(m=>m.id===house.id)!.folder,'Meu modelo');
});
test('both shelter items can be bought through the existing shop',()=>{
  const p=previewIslandUpdate(sample).workspace.project,e=p.economy!,shop=e.shop!;
  let store=newStore(e);store.money[shop.currency]=200;
  for(const item of ['tenda','saco-de-dormir']){
    const offer=shop.offers.find(o=>o.item===item)!;
    const before=store.inventory[item]??0,money=store.money[shop.currency];
    store=buy(store,e,shop.currency,offer);
    assert.equal(store.inventory[item],before+1);
    assert.equal(store.money[shop.currency],money-offer.price);
  }
  assert.equal(store.money[shop.currency],45);
});
