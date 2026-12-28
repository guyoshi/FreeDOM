import test from 'node:test';
import assert from 'node:assert/strict';
import {guessLayout,removeFlatBackground,sheetWarnings} from '../packages/core/sprite-check.ts';
import {slice} from '../packages/core/characters.ts';
test('guesses the grid, removes a flat background and reports empty frames',()=>{
  assert.equal(guessLayout(96,192),'rpgmaker');
  assert.equal(guessLayout(192,192),'grid4');
  assert.equal(guessLayout(576,256),'lpc');
  const pixels=new Uint8ClampedArray(8*8*4);
  for(let i=0;i<pixels.length;i+=4)pixels.set([255,0,255,255],i);
  pixels.set([1,2,3,255],4*9);
  assert.equal(removeFlatBackground(pixels,8,8),true);
  assert.equal(pixels[3],0);assert.equal(pixels[4*9+3],255);
  const sprite=slice('grid4','data:image/png;base64,AA==',8,8);
  assert.ok(sheetWarnings(sprite,new Uint8ClampedArray(8*8*4)).some(w=>w.includes('vazio')));
});
