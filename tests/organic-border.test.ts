import {test} from 'node:test';
import assert from 'node:assert/strict';
import {outlines,nestingOrder,freeEnds,migrateBorders,terrainBlendAlpha,TERRAIN_BLEND_REACH} from '../packages/core/organic-border.ts';
import {editMap} from '../packages/core/scene-editor.ts';
import {readFileSync} from 'node:fs';
import {validateProject} from '../packages/core/model.ts';

test('outlines close around each island, including cells touching by a corner',()=>{
  const cells=['x..','.x.','...'];
  const loops=outlines(3,3,(x,y)=>cells[y][x]==='x',0);
  assert.equal(loops.flat().length,outlines(3,3,(x,y)=>cells[y][x]==='x',1).flat().length);
  assert.ok(loops.length>=1&&loops.every(l=>l.length>=4));
});
test('the material that touches water is drawn outside the inner one',()=>{
  const cells=[...'wwwww','w',...'sss','w','w','s','g','s','w','w',...'sss','w',...'wwwww'];
  assert.deepEqual(nestingOrder(cells,5,5,['g','s'],r=>r==='w'),['s','g']);
});
test('curve marks are set per cell and layer, and old borders convert to them',()=>{
  const p=JSON.parse(readFileSync(new URL('../examples/demo/project.json',import.meta.url),'utf8'));validateProject(p);
  const on=editMap(p,p.scene.id,[{type:'curve.set',x:1,y:1,smooth:.65}]);
  assert.deepEqual(on.scene.curves,[{x:1,y:1,smooth:.65}]);
  assert.equal(editMap(on,p.scene.id,[{type:'curve.set',x:1,y:1,smooth:null}]).scene.curves,undefined);
  const old={width:2,materials:['ilha:areia','ilha:agua'],borders:{'ilha:areia':{smooth:1}}} as Parameters<typeof migrateBorders>[0];
  migrateBorders(old);
  assert.deepEqual(old,{width:2,materials:['ilha:areia','ilha:agua'],curves:[{x:0,y:0,smooth:1}]});
});

test('path ends fade only when they touch no other path',()=>{
  const main={width:1,points:[{x:0,y:5},{x:10,y:5}]},branch={width:1,points:[{x:5,y:5},{x:5,y:9}]};
  assert.deepEqual(freeEnds([main,branch]),[{x:0,y:5},{x:10,y:5},{x:5,y:9}]);
});

test('thin shapes keep a body when sampled finely',()=>{
  const [loop]=outlines(5,5,(x,y)=>x===2&&y===2,1,3);
  const xs=loop.map(p=>p[0]);
  assert.ok(Math.max(...xs)-Math.min(...xs)>.5);
});

test('terrain blend is centred on the border and melts over cells, not a rim',()=>{
  // Half and half on the line itself, full colour only TERRAIN_BLEND_REACH inside.
  assert.equal(terrainBlendAlpha(0),.5);
  assert.equal(terrainBlendAlpha(TERRAIN_BLEND_REACH),1);
  assert.equal(terrainBlendAlpha(-TERRAIN_BLEND_REACH),0);
  assert.equal(terrainBlendAlpha(99),1);assert.equal(terrainBlendAlpha(-99),0);
  // Symmetric: what the inner terrain gains inside, it gives back outside.
  for(const d of [.1,.4,.75,1.1,1.49])
    assert.ok(Math.abs(terrainBlendAlpha(d)+terrainBlendAlpha(-d)-1)<1e-9,'symmetry at '+d);
  // No kink: the slope dies at both ends of the ramp, and the steepest point
  // still spreads the change over more than a cell and a half (10%→90%).
  const slope=(d:number)=>(terrainBlendAlpha(d+.001)-terrainBlendAlpha(d-.001))/.002;
  assert.ok(slope(TERRAIN_BLEND_REACH-.01)<.02&&slope(-TERRAIN_BLEND_REACH+.01)<.02);
  assert.ok(slope(0)<.65,'gentlest possible centre, got '+slope(0));
  let lo=0,hi=0;for(let d=-TERRAIN_BLEND_REACH;d<=TERRAIN_BLEND_REACH;d+=.001){
    if(terrainBlendAlpha(d)<.1)lo=d;if(terrainBlendAlpha(d)<.9)hi=d;}
  assert.ok(hi-lo>1.4,'10-90% ramp spans '+(hi-lo).toFixed(2)+' cells');
  // The erase+feather pair the renderer strokes adds up to this same profile:
  // outside alpha a, erased fill 1-a/(1-a), combined inside = 1-a.
  for(const d of [.05,.3,.8,1.2]){
    const a=terrainBlendAlpha(-d),fill=1-a/(1-a),combined=1-(1-fill)*(1-a);
    assert.ok(Math.abs(combined-terrainBlendAlpha(d))<1e-9,'pair sums at '+d);
  }
});

test('only curved cells leave the grid',()=>{
  const [loop]=outlines(5,5,(x,y)=>x>=1&&x<=3&&y>=1&&y<=3,(x,y)=>x===1&&y===1?1:0);
  assert.ok(loop.some(p=>!p[2]));
  assert.ok(loop.some(p=>p[2]&&p[0]===4&&p[1]===4));
});
