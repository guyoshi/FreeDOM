import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';
import {hasNest,natureNames} from '../packages/core/nature.ts';

const doc=JSON.parse(readFileSync('Projects/island-demo/island-demo.freedom.json','utf8'));

test('a picked fruit falls from its branch to the ground by the trunk',()=>{
  const g=new Game(doc.project,doc.rules);
  const fruits=g.fruits();
  const treeId=Object.keys(fruits).find(id=>fruits[id]?.some(f=>f.ripe))!;
  assert.ok(treeId,'the island has a ripe fruit tree');
  const tree=g.map.packProps!.find(p=>p.id===treeId)!;
  const harvest=(g as unknown as {harvestFruit:(map:string,id:string,commit:boolean)=>{item:string;from:{x:number;y:number}}[]}).harvestFruit;
  harvest.call(g,g.mapId,'tag-p-'+treeId,false);
  assert.deepEqual(g.takeFalls(),[],'only looking at the fruit records nothing');
  const picked=harvest.call(g,g.mapId,'tag-p-'+treeId,true);
  assert.ok(picked.length>0);
  const falls=g.takeFalls();
  assert.equal(falls.length,picked.length);
  for(const [i,fall] of falls.entries()){
    assert.equal(fall.kind,'fruit');
    assert.equal(fall.item,picked[i].item);
    assert.equal(fall.x0,picked[i].from.x,'it starts where it hung');
    assert.ok(Math.hypot(fall.x1-(tree.x+.5),fall.y1-(tree.y+.9))<.5,'it lands by the trunk');
    assert.equal(fall.ref,tree.pack+':'+tree.prop);
  }
  assert.deepEqual(g.takeFalls(),[],'each fall is shown once');
  harvest.call(g,g.mapId,'tag-p-'+treeId,true);
  assert.deepEqual(g.takeFalls(),[],'nothing ripe left: nothing more falls');
});

test('a felled tree with a nest lets the nest fall from the crown to the ground',()=>{
  const g=new Game(doc.project,doc.rules);
  const rules=doc.project.settings.nature,names=natureNames(rules);
  // The nest can only land where there is free ground beside the tree: pick one that has room.
  const near=(g as unknown as {near:(map:unknown,at:{x:number;y:number})=>{x:number;y:number}|undefined}).near.bind(g);
  const tree=g.map.packProps!.find((p:{pack:string;prop:string;id:string;x:number;y:number})=>rules.nests.trees.includes(p.pack+':'+p.prop)&&hasNest(doc.project.id,p.id,rules.nests.percent)&&!!near(g.map,{x:p.x,y:p.y}));
  assert.ok(tree,'the island has a tree with a nest and free ground beside it');
  const who=g.characters().find(c=>c.id!=='player')!.id;
  const used=(g as unknown as {natureUsed:(action:string,at:{x:number;y:number},source:unknown,who:string,felled:boolean,events:unknown[])=>void}).natureUsed;
  used.call(g,'cortar',{x:tree.x,y:tree.y},tree,who,true,[]);
  const falls=g.takeFalls();
  assert.equal(falls.length,1);
  const fall=falls[0];
  assert.equal(fall.kind,'nest');
  assert.equal(fall.ref,rules.pack+':'+names.fallenNest);
  assert.ok(fall.y1>fall.y0,'it comes down from the crown');
  assert.ok(Math.hypot(fall.x1-(tree.x+.5),fall.y1-(tree.y+.6))<2.5,'it lands beside the stump');
});
