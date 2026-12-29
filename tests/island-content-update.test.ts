import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newGame} from '../packages/core/new-game.ts';
import {Game} from '../packages/core/game.ts';
import {FISH_DISHES} from '../examples/island/fish-cooking.ts';
import {previewIslandUpdate} from '../examples/island/update-content.ts';
import {constructionPack,legacyWarehouseSprite,warehouseSiteSprite} from '../examples/island/construction-art.ts';
const sample=JSON.parse(readFileSync(new URL('../examples/island/default-project.json',import.meta.url),'utf8'));
const make=()=>{
  const w=newGame('blank','Ilha',20,14),m=w.project.scene;
  w.project.packs=structuredClone(sample.project.packs);w.project.economy=structuredClone(sample.project.economy);w.rules=structuredClone(sample.rules);
  m.entities.forEach(e=>delete e.behavior);m.materials=Array(20*14).fill('ilha:grama');return w;
};
test('construction content update replaces only canonical art; plot size, costs and footprint are unchanged',()=>{
  const before=make(),pack=before.project.packs!.find(p=>p.id==='construcao')!;
  assert.equal(pack.images[0].src,legacyWarehouseSprite);
  const old=before.project.economy!.buildings!.find(b=>b.id==='armazem')!;
  const after=previewIslandUpdate(before).workspace;
  const next=after.project.economy!.buildings!.find(b=>b.id==='armazem')!;
  assert.equal(next.siteImage,warehouseSiteSprite);
  assert.deepEqual({...next,siteImage:undefined},{...old,siteImage:undefined});
  assert.equal(after.project.packs!.find(p=>p.id==='construcao')!.images[0].src,constructionPack.images[0].src);
  assert.deepEqual(after.project.packs!.find(p=>p.id==='construcao')!.props,pack.props);
  assert.equal(previewIslandUpdate(after).changed,false);
  // A different authored image is never overwritten.
  pack.images[0].src=warehouseSiteSprite;
  assert.equal(previewIslandUpdate(before).workspace.project.packs!.find(p=>p.id==='construcao')!.images[0].src,warehouseSiteSprite);
});
test('all six recipes consume one raw fish, produce one edible dish, and cannot eat the raw catch',()=>{
  const w=previewIslandUpdate(make()).workspace;
  w.project.economy!.inventory.start!.fogueira=1;
  const g=new Game(w.project,w.rules),fire=g.placeItem('fogueira',{x:10,y:8}),id='npc-1';
  const bag=()=>g.sim.agentState(id)!.inventory;
  for(const dish of FISH_DISHES){
    const recipe=g.actionsAt(fire).find(a=>a.id==='receita-'+dish.id)!;
    assert.deepEqual(recipe.requires,[{item:dish.raw,count:1}]);assert.deepEqual(recipe.gives,[{item:dish.id,count:1}]);
    g.sim.changeItem(id,dish.raw,1);
    assert.throws(()=>g.eat(id,dish.raw),/comida/);
    g.orderPlacement(id,fire,recipe.id);
    for(let i=0;i<180&&!bag()[dish.id];i++)g.tick();
    assert.equal(bag()[dish.raw]??0,0,dish.raw);assert.equal(bag()[dish.id],1,dish.id);
    assert.equal(g.sim.agentState(id)!.locked?.[dish.id]??0,0);
    // Keep the bag empty for the next dish.
    g.sim.changeItem(id,dish.id,-1);
  }
  g.sim.changeItem(id,'peixe',2);g.sim.changeItem(id,'sardinha-assada',1);
  const agent=g.sim.agentState(id)!;agent.attributes.food=100;g.sim.setAgent(id,agent);
  for(let i=0;i<20;i++)g.tick();
  assert.equal(bag().peixe,2);assert.equal(bag()['sardinha-assada']??0,0);
  assert.ok(g.sim.agentState(id)!.attributes.food>100);
});
test('legacy saved fish stacks remain usable from the character bag and warehouse',()=>{
  const old=make(),g=new Game(old.project,old.rules);
  g.sim.changeItem('npc-1','fish',3);g.store!.warehouse.fish=2;
  const w=previewIslandUpdate(old).workspace,loaded=new Game(w.project,w.rules,g.save());
  assert.equal(loaded.sim.agentState('npc-1')!.inventory.peixe,3);
  assert.equal(loaded.sim.agentState('npc-1')!.inventory.fish,undefined);
  assert.equal(loaded.store!.warehouse.peixe,2);
});
test('PNG sources match the embedded warehouse, construction site and recipe sprites',()=>{
  const w=previewIslandUpdate(make()).workspace;
  const png=(url:string)=>'data:image/png;base64,'+readFileSync(new URL(url,import.meta.url)).toString('base64');
  assert.equal(png('../examples/island/construction-art/armazem.png'),constructionPack.images[0].src);
  assert.equal(png('../examples/island/construction-art/canteiro.png'),warehouseSiteSprite);
  for(const dish of FISH_DISHES)assert.equal(w.project.economy!.items.find(i=>i.id===dish.id)!.image,png('../examples/island/cooked-fish-art/'+dish.id+'.png'));
});
