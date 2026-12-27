import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tutorialLinks,exampleLinks} from '../tools/phaser-references.mjs';
test('official tutorial index accepts only official topic links and canonicalizes duplicates',()=>{
 assert.deepEqual(tutorialLinks('<a href="/tutorials/game-mechanics">x</a><a href="https://www.phaser.io/tutorials/game-mechanics?x=1">x</a><a href="https://other.invalid/tutorials/no">x</a>'),['https://phaser.io/tutorials/game-mechanics']);
});
test('example index reads paths, not names, scripts or external links',()=>{
 assert.deepEqual(exampleLinks({path:'./src/',children:[{path:'src\\camera\\follow.js',name:'follow.js'},{path:'src/camera/follow.js'},{path:'https://other.invalid/a.js'},{path:'src/../escape.js'}]}),['camera/follow.js']);
});
import {searchIndex} from '../tools/phaser-references.mjs';
test('reference search paginates all categories and normalizes spaces/hyphens',()=>{
 const index={tutorials:['https://phaser.io/tutorials/use-based-growth','https://phaser.io/tutorials/game-mechanics/racing'],examples:['a/use based growth.js','b/use-based-growth.js'],meta:{examplesCommit:'abc'}};
 const hit=searchIndex(index,'use based growth',1,1);
 assert.equal(hit.totals.examples,2);assert.deepEqual(hit.examples,['b/use-based-growth.js']);
 assert.equal(searchIndex(index,'racing').totals.tutorials,1);
});
