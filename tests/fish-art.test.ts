import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fishArt,fishDisplay,fishItems,fishSprite} from '../examples/island/fish-items.ts';
import {addIslandFishArt,installFishFiles} from '../examples/island/apply-fish-art.ts';
import {validateWorkspace} from '../packages/core/authoring.ts';
const dir=new URL('../examples/island/fish-art/',import.meta.url);
test('six named transparent PNGs match their portable catalogue images',()=>{
  const manifest=JSON.parse(readFileSync(new URL('manifest.json',dir),'utf8'));
  assert.equal(manifest.length,6);assert.equal(new Set(fishItems.map(x=>x.id)).size,6);
  for(const record of manifest){const data=readFileSync(new URL(record.file,dir));assert.equal(data.readUInt32BE(16),48);assert.equal(data.readUInt32BE(20),32);assert.equal(data[25],6);assert.equal(fishArt(record.id)?.image,'data:image/png;base64,'+data.toString('base64'));}
  assert.equal(fishArt('fish')?.image,fishSprite);assert.equal(fishArt('peixe')?.name,'Sardinha');
});
test('fish installation preserves existing IDs, stock, price and other settings',()=>{
  const w=validateWorkspace(JSON.parse(readFileSync(new URL('../examples/island/default-project.json',import.meta.url),'utf8')));
  const e=w.project.economy!;e.inventory.start??={};e.inventory.start.fish=2;
  const old=e.items.find(i=>i.id==='fish')!;old.price=12;
  const next=addIslandFishArt(w),after=next.project.economy!;
  assert.deepEqual(next.rules,w.rules);assert.deepEqual(next.project.scene,w.project.scene);assert.deepEqual(after.inventory,e.inventory);
  assert.equal(after.items.find(i=>i.id==='fish')?.price,12);assert.equal(after.items.find(i=>i.id==='fish')?.image,fishSprite);
  assert.ok(fishItems.every(i=>after.items.some(x=>x.id===i.id&&x.image===i.image)));
  assert.deepEqual(addIslandFishArt(next),next);
  assert.equal(fishDisplay({...old,name:'Peixe personalizado'}).name,'Peixe personalizado');
});

test('installer copies individual files without overwriting customised art',()=>{
  const folder=mkdtempSync(join(tmpdir(),'freedom-fish-'));try{
    const dest=installFishFiles(folder);assert.equal(dest,join(folder,'assets','peixes'));
    assert.deepEqual(readFileSync(join(dest,'sardinha.png')),readFileSync(new URL('sardinha.png',dir)));
    assert.equal(installFishFiles(folder),dest);writeFileSync(join(dest,'sardinha.png'),'custom');
    assert.throws(()=>installFishFiles(folder),/Arte já personalizada/);assert.equal(readFileSync(join(dest,'sardinha.png'),'utf8'),'custom');
  }finally{rmSync(folder,{recursive:true,force:true});}
});
