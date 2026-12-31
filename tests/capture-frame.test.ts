import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {areaCapturePlan,captureMark,visibleCapturePlan} from '../packages/runtime-phaser/capture-frame.ts';

test('area capture frames the bottle map area and crops it back out',()=>{
  const plan=areaCapturePlan({x:40,y:90,w:12,h:8},48,1920,1080,480,320)!;
  assert.ok(plan);
  // 12x8 tiles at 48px is 576x384 world pixels; height limits the zoom.
  assert.equal(plan.zoom,1080/384);
  assert.equal(plan.crop.h,1080);
  assert.ok(Math.abs(plan.crop.w-1620)<1e-9);
  assert.ok(Math.abs(plan.crop.x-150)<1e-9);
  assert.equal(plan.crop.y,0);
  assert.ok(Math.abs(plan.scrollY!-90*48)<1e-9);
  assert.deepEqual(plan.out,{w:480,h:320});
  assert.equal(areaCapturePlan({x:0,y:0,w:0,h:8},48,1920,1080,480,320),undefined);
});

test('visible capture centre-crops the frame to the thumbnail shape',()=>{
  const plan=visibleCapturePlan(1920,1200,320,180)!;
  assert.deepEqual(plan.crop,{x:0,y:60,w:1920,h:1080});
  assert.deepEqual(plan.out,{w:320,h:180});
  assert.equal(visibleCapturePlan(0,1200,320,180),undefined);
});

test('the red X lands on the marked cell of the photo',()=>{
  assert.deepEqual(captureMark({x:40,y:90,w:12,h:8},{x:5,y:3},480,320),{x:220,y:140});
});

test('bottle map and save thumbnail go through CaptureFrame, with the drawn map as fallback',()=>{
  const stage=readFileSync(new URL('../packages/runtime-phaser/map-stage.ts',import.meta.url),'utf8');
  const sim=readFileSync(new URL('../packages/studio/sim-view.ts',import.meta.url),'utf8');
  assert.match(stage,/scene\.add\.captureFrame\(CAPTURE_KEY\)/);
  assert.match(stage,/setForceComposite\(true\)/);
  assert.match(stage,/bandDepth\(clean\?6\.4:8\.4\)/);
  assert.match(sim,/screenStage\.capture\(area,480,320\)/);
  assert.match(sim,/picture\?\?drawnMapPicture\(\)/);
  assert.match(sim,/captureVisible\(320,180\)/);
  assert.match(sim,/captureThumb=async/,'thumbnail goes to the save store beside the slot');
});
