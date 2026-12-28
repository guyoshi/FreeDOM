import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mergeIslandArt} from '../examples/island/apply-art.ts';
import {validateProject} from '../packages/core/model.ts';
import type {Project} from '../packages/core/model.ts';
const fresh=JSON.parse(readFileSync(new URL('../examples/island/project.json',import.meta.url),'utf8')) as Project;
test('approved island art retains stable IDs, verified atlas bounds and prop footprints',()=>{
  validateProject(fresh);
  const pack=fresh.packs!.find(p=>p.id==='ilha')!;
  const newProps=pack.props.filter(p=>p.image==='decoracao-v2');
  assert.equal(newProps.length,16);
  assert.equal(pack.materials.find(m=>m.id==='grama-alta')!.image,'terreno-v2');
  for(const id of ['lina','noah','mira']){
    const c=fresh.characters!.find(c=>c.id===id)!;
    assert.equal(c.sprite!.frames.length,16);assert.equal(c.sprite!.animations.length,8);
    assert.ok(c.portrait!.startsWith('data:image/png;base64,'));
  }
  assert.equal(fresh.characters!.find(c=>c.id==='lina')!.name,'Lino');
  assert.equal(newProps.find(p=>p.id==='pinheiro')!.h,3);
  assert.equal(newProps.find(p=>p.id==='vaso')!.h,1);
  assert.equal(newProps.find(p=>p.id==='conchas')!.ground,true);
});
test('island art migration preserves local maps, character speeds and author-created props; idempotent',()=>{
  const edited=structuredClone(fresh),pack=edited.packs!.find(p=>p.id==='ilha')!;
  edited.characters!.find(c=>c.id==='lina')!.name='Lina';
  edited.characters!.find(c=>c.id==='lina')!.speed=4;
  edited.scene.entities.find(e=>e.id==='lina')!.name='Lina';
  pack.props.push({...pack.props.find(p=>p.id==='pedra')!,id:'minha-pedra'});
  const before=structuredClone(edited),out=mergeIslandArt(edited,fresh) as Project;
  assert.deepEqual(edited,before);assert.equal(out.characters!.find(c=>c.id==='lina')!.speed,4);
  assert.equal(out.scene.entities.find(e=>e.id==='lina')!.name,'Lino');
  assert.deepEqual(out.scene.materials,before.scene.materials);
  assert.deepEqual(out.scene.packProps,before.scene.packProps);
  assert.ok(out.packs!.find(p=>p.id==='ilha')!.props.some(p=>p.id==='minha-pedra'));
  assert.deepEqual(mergeIslandArt(out,fresh),out);
});
