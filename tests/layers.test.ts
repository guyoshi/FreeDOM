import test from 'node:test';
import assert from 'node:assert/strict';
import {splitLayers,isOverlay,parsePack,packFromFiles,describePack} from '../packages/core/tileset-pack.ts';

const pack=parsePack({format:'freedom-tileset',version:1,id:'p',name:'P',tileSize:48,character:{width:32,height:48},
  images:[{id:'t',src:'t.png',columns:47,rows:4}],
  materials:['grama','areia','caminho'].map((id,i)=>({id,name:id,image:'t',priority:i,variants:i*47}))});

test('path painted on the ground layer moves above the ground around it',()=>{
  const map:{width:number;height:number;materials:string[];overlays?:string[]}={width:3,height:1,materials:['p:areia','p:caminho','p:areia']};
  splitLayers(map,[pack]);
  assert.deepEqual(map.materials,['p:areia','p:areia','p:areia']);
  assert.deepEqual(map.overlays,['','p:caminho','']);
  assert.equal(isOverlay(pack.materials[0]),false);
});

test('a tileset.json plus its images becomes a pack; a missing image is named',()=>{
  const manifest={format:'freedom-tileset',version:1,id:'q',name:'Q',tileSize:48,character:{width:32,height:48},
    images:[{id:'t',src:'Terreno.png',columns:47,rows:1}],materials:[{id:'caminho',name:'Caminho',image:'t',priority:1,variants:0}]};
  const pack=packFromFiles(manifest,new Map([['terreno.png','data:image/png;base64,AA==']]));
  assert.match(describePack(pack),/0 de chão, 1 de caminhos/);
  assert.throws(()=>packFromFiles(manifest,new Map()),/Terreno\.png/);
});
