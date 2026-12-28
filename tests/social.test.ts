import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BONDS,withBond,bondKey,tasteOf} from '../packages/core/social.ts';

test('bonds are mutual, inverse or one-sided',()=>{
  assert.equal(withBond({},'a','b','amigo')[bondKey('b','a')],'amigo');
  assert.equal(withBond({},'a','b','mentor')[bondKey('b','a')],'aprendiz');
  assert.equal(withBond({},'a','b','paixonite')[bondKey('b','a')],undefined);
  assert.equal(new Set(BONDS.map(b=>b.id)).size,BONDS.length);
});
test('every island character is one of a kind, with tastes from the catalog',()=>{
  for(const file of ['Projects/island-demo/island-demo.freedom.json','examples/island/default-project.json']){
    const {project}=JSON.parse(readFileSync(file,'utf8'));
    const items=new Set(project.economy.items.map((i:{id:string})=>i.id)),abouts=new Set<string>();
    for(const c of project.characters){
      const p=c.profile;assert.ok(p,`${c.name} sem personalidade em ${file}`);
      for(const item of [p.favorite,p.disliked,...p.liked])assert.ok(items.has(item),item);
      assert.equal(tasteOf(p,p.favorite),'favorite');assert.notEqual(p.favorite,p.disliked);
      abouts.add(p.about);
    }
    assert.equal(abouts.size,project.characters.length);
  }
});
