import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {packFromFiles,footprintCells} from '../packages/core/tileset-pack.ts';
import {previewIslandUpdate} from '../examples/island/update-content.ts';
import manifest from '../examples/island/fence-art/tileset.json' with {type:'json'};
import connections from '../examples/island/fence-art/encaixes.json' with {type:'json'};
const png=readFileSync(new URL('../examples/island/fence-art/cercas.png',import.meta.url));
test('fence atlas has the exact mask order, valid prop references and no collision logic',()=>{
  const pack=packFromFiles(manifest,new Map());
  assert.equal(pack.tileSize,48);
  assert.equal(pack.images[0].src,'data:image/png;base64,'+png.toString('base64'));
  assert.equal(png.readUInt32BE(16),192);assert.equal(png.readUInt32BE(20),240);
  assert.deepEqual(connections.bits,{norte:1,leste:2,sul:4,oeste:8});
  assert.equal(pack.props.length,18);
  for(let i=0;i<16;i++){
    const prop=pack.props.find(p=>p.id===Object.values(connections.variants)[i])!;
    assert.equal(prop.x,i%4);assert.equal(prop.y,Math.floor(i/4));
    assert.deepEqual(prop.footprint,{w:1,h:1});assert.deepEqual(footprintCells(prop,3,3),[]);
  }
  for(const id of Object.values(connections.gate))assert.ok(pack.props.some(p=>p.id===id));
});
test('island content installs only a new art pack, never replacing an existing custom fence pack',()=>{
  const sample=JSON.parse(readFileSync(new URL('../examples/island/default-project.json',import.meta.url),'utf8'));
  const update=previewIslandUpdate(sample),pack=update.workspace.project.packs!.find(p=>p.id===manifest.id)!;
  assert.equal(update.fenceArt,true);
  assert.deepEqual(pack,packFromFiles(manifest,new Map()));
  assert.deepEqual(update.workspace.project.scene,sample.project.scene);
  pack.name='Cercas personalizadas';
  const next=previewIslandUpdate(update.workspace);
  assert.equal(next.fenceArt,false);
  assert.equal(next.workspace.project.packs!.find(p=>p.id===manifest.id)!.name,'Cercas personalizadas');
});
