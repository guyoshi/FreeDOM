import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {newGame} from '../packages/core/new-game.ts';
import {Game} from '../packages/core/game.ts';
import {addIslandWork} from '../examples/island/apply-work.ts';
import {addIslandTools} from '../examples/island/apply-tools.ts';
import {addIslandCrops,CROPS,installCropFiles} from '../examples/island/apply-crops.ts';
import {collisionOf} from '../packages/core/collision.ts';
const dir=new URL('../examples/island/crop-art/',import.meta.url);
const make=()=>{const w=newGame('blank','Horta',20,14);w.project.scene.materials=Array(20*14).fill('ilha:grama');w.project.scene.entities.forEach(e=>delete e.behavior);return addIslandCrops(addIslandTools(addIslandWork(w)));};
function until(g:Game,condition:()=>boolean,max=400){for(let i=0;i<max&&!condition();i++)g.tick();assert.ok(condition(),'order completed');}
test('six crops use the same validated plot, watering and seed ids; the existing island is preserved',()=>{
  const old=JSON.parse(readFileSync(new URL('../examples/island/default-project.json',import.meta.url),'utf8'));
  const w=addIslandCrops(old),e=w.project.economy!;assert.deepEqual(addIslandCrops(w),w);assert.equal(e.inventory.start!['seed-wheat'],old.project.economy.inventory.start['seed-wheat']);assert.equal(e.inventory.start!['seed-carrot'],old.project.economy.inventory.start['seed-carrot']);assert.deepEqual(w.project.scene,old.project.scene);
  assert.equal(w.rules.tools?.['colher-trigo'],'foice');assert.equal(e.inventory.start!.foice,1);
  for(const crop of CROPS){const seed=e.items.find(i=>i.id===crop.seedId)!;assert.ok(seed.image&&seed.placement);assert.equal(seed.placement.stages[0].objectType,'horta-semente');assert.equal(seed.placement.stages[1].objectType,'horta-muda');assert.equal(seed.placement.stages[2].prop,crop.slug+'-maduro');assert.ok(e.items.find(i=>i.id===crop.itemId)?.image);}
});
test('mixed crop patch waters twice, restores plots, requires a sickle for wheat, and yields all six species',()=>{
  const w=make(),g=new Game(w.project,w.rules),worker='npc-1';
  g.exchangeItems(worker,'inventory',{enxada:1,regador:1});
  const cells=CROPS.map((_,i)=>({x:8+i,y:6}));assert.equal(g.prepareArea(worker,cells[0],cells.at(-1)!),6);
  until(g,()=>g.map.packProps!.filter(p=>p.prop==='solo-preparado').length===6);
  const ids=CROPS.map((c,i)=>g.placeItem(c.seedId,cells[i]));
  assert.equal(g.batchTargets(ids[0]).length,6);g.orderBatch(worker,g.batchTargets(ids[0]));
  until(g,()=>ids.every((id,i)=>g.map.packProps!.some(p=>p.id===id&&p.prop===CROPS[i].slug+'-broto')));
  assert.equal(g.batchTargets(ids[0]).length,6);g.orderBatch(worker,g.batchTargets(ids[0]));
  until(g,()=>ids.every((id,i)=>g.map.packProps!.some(p=>p.id===id&&p.prop===CROPS[i].slug+'-maduro')));
  for(const cell of cells)assert.equal(collisionOf(w.project,g.map,g.map.objects??[]).mask(cell.x,cell.y),0);
  const resumed=new Game(w.project,w.rules,g.save());assert.equal(resumed.playerCollect(cells[0]),false,'direct click must not bypass the sickle');
  resumed.orderPlacement(worker,ids[0],'colher-trigo');
  let missing=false;for(let i=0;i<20&&!missing;i++)missing=resumed.tick().some(e=>e.type==='items.missing'&&e.items.some(x=>x.item==='foice'));
  assert.ok(missing,'NPC requests sickle');assert.equal(resumed.sim.agentState(worker)!.inventory.wheat,undefined);
  resumed.exchangeItems(worker,'inventory',{foice:1});
  until(resumed,()=>resumed.sim.agentState(worker)!.inventory.wheat===CROPS[0].yieldCount);
  assert.equal(resumed.sim.agentState(worker)!.inventory.foice,1);
  for(let i=1;i<CROPS.length;i++){const c=CROPS[i];assert.ok(resumed.playerCollect(cells[i]));assert.equal(resumed.store!.inventory[c.itemId],c.yieldCount);}
  assert.equal(resumed.map.packProps!.filter(p=>p.prop==='solo-preparado').length,6);assert.ok(!resumed.playerCollect(cells[1]));
});
test('named assets are real RGBA PNGs and are copied idempotently without overwriting custom files',()=>{
  const m=JSON.parse(readFileSync(new URL('manifest.json',dir),'utf8'));assert.equal(m.crops.length,6);const art=JSON.parse(readFileSync(new URL('art.json',dir),'utf8'));assert.equal(art.pack.images[0].src,'data:image/png;base64,'+readFileSync(new URL('atlas.png',dir)).toString('base64'));
  for(const crop of m.crops){for(const [i,file] of crop.files.entries()){const b=readFileSync(new URL(file,dir));assert.equal(b.readUInt32BE(16),i===0||i===3?36:48);assert.equal(b.readUInt32BE(20),i===0||i===3?36:48);assert.equal(b[25],6);if(i===0||i===3)assert.equal(art.icons[i===0?crop.seedId:crop.itemId],'data:image/png;base64,'+b.toString('base64'));}}
  const tmp=mkdtempSync(join(tmpdir(),'freedom-crops-'));try{const dest=installCropFiles(tmp);assert.equal(dest,join(tmp,'assets','horta'));assert.equal(installCropFiles(tmp),dest);const path=join(dest,'cenoura','colheita.png');assert.deepEqual(readFileSync(path),readFileSync(new URL('cenoura/colheita.png',dir)));writeFileSync(path,'custom');assert.throws(()=>installCropFiles(tmp),/Arte já personalizada/);}finally{rmSync(tmp,{recursive:true,force:true});}
});
