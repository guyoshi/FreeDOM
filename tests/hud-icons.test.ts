import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(p:string)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('HUD inferior: icones proprios sem cor, nome acima, Marcos no lugar do DEV',()=>{
  const kit=read('packages/runtime-phaser/ui-kit.ts'),hud=read('packages/runtime-phaser/game-hud.ts'),css=read('packages/runtime-phaser/game-hud.css');
  for(const name of ['hud-bag','hud-map','hud-collection','hud-build','hud-shop','hud-milestones','coin','shell'])assert.ok(kit.includes("'"+name+"':")||kit.includes(name+':'),name);
  assert.ok(!kit.includes('#ffc94d')&&!kit.includes('#ff9db0'),'moeda e concha sem cor');
  assert.ok(hud.includes("roundButton('people'"),'moradores mantem o icone aprovado');
  assert.ok(hud.includes("icon(name,name==='people'?24:30)"));
  assert.ok(hud.includes('gh-round-tip')&&css.includes('bottom:calc(100% + 10px)'),'nome legivel acima no hover');
  assert.ok(hud.includes("'gh-marcos-btn'")&&css.includes('.gh .gh-marcos-btn{position:absolute;right:20px;top:86px'));
  assert.ok(css.includes('body:has(.gh-marcos-btn) .gh-dev-btn{top:158px}'),'DEV desce');
  assert.ok(!hud.includes("roundButton('sprout','Marcos'"),'Marcos saiu da HUD inferior');
  assert.ok(hud.includes("icon('coin',22)")&&hud.includes("icon('shell',22)"));
});
