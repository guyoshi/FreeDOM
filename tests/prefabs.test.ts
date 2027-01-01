import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prefabLibrarySchema,prefabProblems,prefabVariants,resolvePrefab,withOverride,findPrefab,prefabsOfKind,type PrefabLibrary} from '../packages/core/prefabs.ts';
import {run} from '../tools/prefabs.ts';

const file='examples/demo/prefabs.json';
const library=prefabLibrarySchema.parse(JSON.parse(readFileSync(file,'utf8')));
const cadeira=findPrefab(library,'cadeira');

test('biblioteca de exemplo é válida e não tem problema',()=>{
  assert.deepEqual(prefabProblems(library),[]);
  assert.equal(library.prefabs.length,3);
  assert.equal(prefabsOfKind(library,'furniture').length,1);
});

test('resolve: base, variante e ajuste individual, nessa ordem',()=>{
  assert.deepEqual(resolvePrefab(cadeira).definition,{name:'Cadeira',w:1,h:1,comfort:2,solid:true});
  const palha=resolvePrefab(cadeira,'palha');
  assert.equal(palha.definition.comfort,3);
  assert.deepEqual(palha.applied,['variant:palha']);
  const mine=resolvePrefab(cadeira,'palha',{comfort:9});
  assert.equal(mine.definition.comfort,9,'o ajuste individual ganha da variante');
  assert.deepEqual(mine.applied,['variant:palha','comfort']);
});

test('sem duplicar código: prefab com variante dá o mesmo que escrever à mão',()=>{
  const handWritten={name:'Cadeira',w:1,h:1,comfort:3,solid:true};
  assert.deepEqual(resolvePrefab(cadeira,'palha').definition,handWritten);
});

test('variante desconhecida é recusada com nome',()=>{
  assert.throws(()=>resolvePrefab(cadeira,'nao-existe'),/Unknown variant: nao-existe/);
  assert.throws(()=>findPrefab(library,'prateleira'),/Unknown prefab: prateleira/);
});

test('o schema dono continua validando o resultado',()=>{
  let seen:Record<string,unknown>|undefined;
  resolvePrefab(cadeira,'tronco',{},definition=>{seen=definition;});
  assert.equal(seen?.solid,false);
  assert.throws(()=>resolvePrefab(cadeira,'palha',{},()=>{throw Error('móvel inválido')}),/móvel inválido/);
});

test('ajuste individual não cria outro prefab nem mexe no original',()=>{
  const especial=withOverride(cadeira,{comfort:5});
  assert.equal(especial.id,'cadeira');
  assert.equal(especial.base.comfort,5);
  assert.equal(cadeira.base.comfort,2,'o prefab original fica intacto');
  assert.equal(resolvePrefab(especial,'palha').definition.comfort,3,'a variante ainda entra por cima');
});

test('problemas da biblioteca: repetido e ajuste em campo que a base não tem',()=>{
  const bad:PrefabLibrary={schemaVersion:1,prefabs:[
    {...cadeira},
    {...cadeira},
    {...cadeira,id:'mesa',variants:[{id:'a',overrides:{altura:1}},{id:'a',overrides:{}}]}
  ]};
  const problems=prefabProblems(bad);
  assert.ok(problems.some(p=>/cadeira: prefab repetido/.test(p)));
  assert.ok(problems.some(p=>/mesa\/a: ajuste em campo que a base não tem \("altura"\)/.test(p)));
  assert.ok(problems.some(p=>/mesa: variante repetida "a"/.test(p)));
});

test('variantes listam a base primeiro',()=>{
  assert.deepEqual(prefabVariants(cadeira).map(v=>v.id),['','palha','tronco']);
});

test('CLI: lista, mostra e resolve com variante e ajuste',()=>{
  const list=run([file,'list']);
  assert.equal(list.exit,0);
  assert.match(list.text,/3 prefab\(s\) · 0 problema\(s\)/);
  const show=run([file,'show','lampeao']);
  assert.equal(show.exit,0);
  assert.match(show.text,/variante: fria/);
  const resolved=run([file,'resolve','lampeao','--variant','fria','--set','radius=8']);
  assert.equal(resolved.exit,0);
  const def=(JSON.parse(resolved.text) as {definition:Record<string,unknown>}).definition;
  assert.equal(def.color,'#bcd4ff');
  assert.equal(def.radius,8);
  assert.equal(run([file,'resolve','nao-existe']).exit,3);
  assert.equal(run([file,'inventado']).exit,2);
  assert.equal(run([]).exit,2);
});
