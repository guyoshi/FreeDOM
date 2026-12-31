import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transitionLock} from '../packages/runtime-phaser/transition-lock.ts';

const read=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8');

test('a trava de transição conta, libera uma vez só e libera em erro',async()=>{
  assert.equal(transitionLock.active,false);
  const a=transitionLock.begin(),b=transitionLock.begin();
  assert.equal(transitionLock.active,true);
  a();a();
  assert.equal(transitionLock.active,true,'a segunda trava ainda segura');
  b();
  assert.equal(transitionLock.active,false);
  await assert.rejects(transitionLock.run(async()=>{throw Error('falhou');}));
  assert.equal(transitionLock.active,false,'erro não deixa a trava presa');
});

test('carregamento sem FD, sem vetor de reserva e com sprites decodificados antes de revelar',()=>{
  const preload=read('../packages/studio/preload.ts');
  assert.doesNotMatch(preload,/wordmark\('FD'\)/,'sem monograma genérico antes do projeto');
  assert.doesNotMatch(preload,/\|\|'FD'/,'sem FD de reserva');
  assert.match(preload,/img\.decode\(\)\.then\(\(\)=>\{art\[key\]=img/,'sprite só entra decodificado');
  assert.match(preload,/artSettled>=artWanted/,'cena revelada depois que os sprites assentam');
  assert.match(preload,/ART_PATIENCE/,'arte que nunca responde não prende a cena');
  assert.doesNotMatch(preload,/else\{g\.fillStyle='#8a5a33';g\.fillRect\(601/,'sem árvore vetorial');
  assert.doesNotMatch(preload,/g\.fillStyle='#fff6e3';g\.beginPath\(\);g\.moveTo\(bx\+2/,'sem barco vetorial');
  assert.match(preload,/if\(atlas\)\{[\s\S]*?ground\(ISLAND/,'ilha só cortada do atlas');
  assert.match(preload,/transitionLock\.begin\(\)/,'carregamento trava os controles');
});

test('ESC e controles mortos durante fade e cutscene, vivos antes e depois',()=>{
  const sim=read('../packages/studio/sim-view.ts');
  assert.match(sim,/const controlsLocked=\(\)=>transitionLock\.active/);
  assert.match(sim,/const openPause=\(\)=>\{\s*if\(controlsLocked\(\)/,'pausa não abre no fade');
  assert.match(sim,/press:action=>\{\s*if\(titleUp\|\|saveScreen\|\|controlsLocked\(\)\)return;/,'input morto no fade');
  assert.match(sim,/veil\.hidden=paused&&!fadePhase\(\)/,'o véu não some por pausa durante o fade');
  assert.match(sim,/fadeCamera:async\(direction,ms,color,signal\)/,'fade de evento de verdade');
  const hud=read('../packages/runtime-phaser/game-hud.ts');
  assert.match(hud,/const release=transitionLock\.begin\(\);veil\.classList\.add\('on'\)/,'fade interior trava');
  assert.match(hud,/if\(transitionLock\.active\|\|rebinding/,'atalhos do HUD mortos no fade');
  assert.match(hud,/takes:\(action:string\)=>fading&&action==='cancel'/,'ESC engolido, não cai na pausa');
});
