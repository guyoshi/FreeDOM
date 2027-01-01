import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {searchExternalReferences} from '../tools/phaser-references.mjs';
const catalog=JSON.parse(readFileSync(new URL('../docs/external-reference-catalog.json',import.meta.url),'utf8'));
test('external catalog has unique IDs, upstream evidence and explicit approval/license states',()=>{
 assert.ok(catalog.entries.length>=70);
 assert.equal(new Set(catalog.entries.map((entry:{id:string})=>entry.id)).size,catalog.entries.length);
 for(const entry of catalog.entries){
   assert.match(entry.repository,/^https:\/\/github\.com\//);
   assert.match(entry.source,/^https:\/\/github\.com\//);
   assert.match(entry.readmeBlob,/^[a-f0-9]{40}$/);
   assert.ok(entry.license&&entry.stage&&entry.topics);
   if(entry.domain.startsWith('3D'))assert.match(entry.stage,/não aprovado/);
 }
});
test('external search normalizes accents, respects multiwords and pagination; unknown returns empty',()=>{
 const hit=searchExternalReferences(catalog,'geracao procedural',0,2);
 assert.ok(hit.total>=1);
 assert.equal(searchExternalReferences(catalog,'geração procedural',0,2).total,hit.total);
 const all=searchExternalReferences(catalog,'',0,1);
 assert.equal(all.total,catalog.entries.length);
 assert.equal(all.references.length,1);
 assert.notEqual(searchExternalReferences(catalog,'',1,1).references[0].id,all.references[0].id);
 assert.equal(searchExternalReferences(catalog,'zz-no-such-topic',0,10).total,0);
});
test('external CLI works offline without refreshing or executing upstream code',()=>{
 const result=JSON.parse(execFileSync(process.execPath,['tools/phaser-references.mjs','--external','automacao','--limit','2'],{encoding:'utf8'}));
 assert.ok(result.total>=1);
 assert.ok(result.references.some((entry:{id:string})=>entry.id==='anuken/mindustry'));
 assert.throws(()=>execFileSync(process.execPath,['tools/phaser-references.mjs','--external','--refresh'],{stdio:'pipe'}));
});
