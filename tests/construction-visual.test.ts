import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sitePieces,sitePhase,siteProgress} from '../packages/runtime-phaser/construction-layout.ts';
test('site appearance follows real construction phases, never invented material payments',()=>{
  const keys=(p:number,paid:boolean)=>sitePieces(4,4,p,paid).map(x=>x.kind);
  assert.deepEqual([0,.24,.25,.49,.5,.74,.75,1].map(sitePhase),[0,0,1,1,2,2,3,3]);
  assert.ok(!keys(0,false).includes('wood'));
  assert.ok(!keys(0,false).includes('stone'));
  assert.ok(keys(0,true).includes('wood'));
  assert.ok(keys(0,true).includes('stone'));
  assert.ok(!keys(.24,true).includes('foundation'));
  assert.ok(keys(.25,true).includes('foundation'));
  assert.ok(keys(.50,true).includes('frame'));
  assert.ok(!keys(.75,true).includes('wood'));
  assert.equal(keys(.5,true).filter(x=>x==='sign').length,1);
  assert.equal(keys(.5,true).filter(x=>x==='bar').length,1);
});
test('all supported site sizes have bounded modular visuals, including 1x1',()=>{
  for(let w=1;w<=8;w++)for(let h=1;h<=8;h++)for(const progress of [0,.25,.5,.75,1]){
    const pieces=sitePieces(w,h,progress,true);
    assert.equal(pieces.filter(p=>p.kind==='stake').length,4);
    assert.equal(pieces.filter(p=>p.kind.startsWith('rope')).length,4);
    for(const p of pieces){
      assert.ok(p.x>=0&&p.y>=0&&p.w>0&&p.h>0,p.kind);
      assert.ok(p.x+p.w<=w+1e-8&&p.y+p.h<=h+1e-8,`${w}x${h}: ${p.kind}`);
    }
  }
});
test('progress texture cache is finite and only valid fractions are presented',()=>{
  assert.equal(siteProgress(-1),0);assert.equal(siteProgress(NaN),0);assert.equal(siteProgress(2),1);
  assert.equal(siteProgress(.52),.525);
  const values=new Set(Array.from({length:1001},(_,i)=>siteProgress(i/1000)));
  assert.equal(values.size,41);
});
test('the game connects construction zones to modular Phaser world items and retains other zones',()=>{
  const hud=readFileSync(new URL('../packages/runtime-phaser/build-hud.ts',import.meta.url),'utf8');
  const canvas=readFileSync(new URL('../packages/studio/canvas.ts',import.meta.url),'utf8');
  const sim=readFileSync(new URL('../packages/studio/sim-view.ts',import.meta.url),'utf8');
  assert.match(hud,/construction:'site',id:s.id,progress:s.progress,paid:s.paid/);
  assert.match(hud,/w:b.w,h:b.h,kind:host.check/);
  assert.match(canvas,/if\(z.construction\)/);
  assert.match(canvas,/sitePieces\(z.w,z.h,progress,!!z.paid\)/);
  assert.match(canvas,/if\(listed\)list\('under',10\+depth/);
  assert.match(canvas,/if\(!listed\)return drawZone\(z\)/);
  assert.doesNotMatch(sim,/const siteBars=/);
  assert.match(sim,/siteProgress\(zone.progress\?\?0\)/);
});
