import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tutorialLinks,exampleLinks} from '../tools/phaser-references.mjs';
test('official tutorial index accepts only official topic links and canonicalizes duplicates',()=>{
 assert.deepEqual(tutorialLinks('<a href="/tutorials/game-mechanics">x</a><a href="https://www.phaser.io/tutorials/game-mechanics?x=1">x</a><a href="https://other.invalid/tutorials/no">x</a>'),['https://phaser.io/tutorials/game-mechanics']);
});
test('example index reads paths, not names, scripts or external links',()=>{
 assert.deepEqual(exampleLinks({path:'./src/',children:[{path:'src\\camera\\follow.js',name:'follow.js'},{path:'src/camera/follow.js'},{path:'https://other.invalid/a.js'},{path:'src/../escape.js'}]}),['camera/follow.js']);
});
