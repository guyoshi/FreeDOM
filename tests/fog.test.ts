import test from 'node:test';
import assert from 'node:assert/strict';
import {fogGrid,fogFronts,fogCameraTop,fogCanopySplit,inFog} from '../packages/core/fog.ts';

const area=(points:{x:number;y:number}[])=>({id:'a',area:points,joined:1,warn:'w',reveal:'r'});

test('the front of a column is the first open row under the fog from the top',()=>{
  // Fog over the west half down to row 3, and over the east half down to row 1.
  const grid=fogGrid(area([{x:0,y:0},{x:4,y:0},{x:4,y:1},{x:2,y:1},{x:2,y:3},{x:0,y:3}]),4,5);
  assert.equal(inFog(grid,0,2),true);assert.equal(inFog(grid,3,2),false);
  assert.deepEqual(fogFronts([grid],4,5),[3,3,1,1]);
  assert.deepEqual(fogFronts([],4,5),[0,0,0,0]);
});

test('the camera stops at the fog front of every column on screen, not only the middle one',()=>{
  // An open area in the west beside a closed one in the east: looking north from the open
  // side, the closed side in sight still holds the top edge of the camera back.
  const fronts=[0,0,0,80,85,85];
  assert.equal(fogCameraTop(fronts,1,4),75);
  assert.equal(fogCameraTop(fronts,0,2),-5);
  assert.equal(fogCameraTop(fronts,5,2),80);
});

test('only a tree right at the fog edge, rooted in the open with its canopy reaching in, splits',()=>{
  const fronts=[0,80,80,80];
  // Rooted on the first open row, canopy reaching north into the fog: split at the front.
  assert.equal(fogCanopySplit(fronts,1,80,77.5),80);
  assert.equal(fogCanopySplit(fronts,2,81,78),80);
  // Rooted inside the fog, farther south, too short to reach it, or no fog in the column.
  assert.equal(fogCanopySplit(fronts,1,79,76),undefined);
  assert.equal(fogCanopySplit(fronts,1,83,79),undefined);
  assert.equal(fogCanopySplit(fronts,1,80,80.5),undefined);
  assert.equal(fogCanopySplit(fronts,0,80,77),undefined);
});
