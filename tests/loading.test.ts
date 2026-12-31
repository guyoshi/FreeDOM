import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sim=readFileSync(new URL('../packages/studio/sim-view.ts',import.meta.url),'utf8');
const player=readFileSync(new URL('../packages/studio/player.ts',import.meta.url),'utf8');
test('a starting game waits behind the loading screen in TESTAR and in the player',()=>{
  // The barrier is raised for a fresh game, a restart and a loaded save.
  assert.match(sim,/const starting=signature!==built\|\|!game\|\|again;/);
  assert.match(sim,/if\(starting&&\(!app\.player\|\|again\)\)bootScreen=showLoading\(\);/);
  assert.equal(sim.match(/bootAgain=true/g)?.length,3,'restart, menu restart and load raise the barrier again');
  // Assets decode and the first frames warm up before the barrier lifts.
  assert.match(sim,/const preloaded=starting\?preload\(doc\.project/);
  assert.match(sim,/screenStage\?\.ready&&drawn&&canvas\.isConnected/);
  assert.match(sim,/await settle\(30\)/);
  // Nothing of the scene starts behind the screen: opening, clock, storm, sounds.
  assert.match(sim,/playIntro\(booting\?0:seconds\)/);
  assert.match(sim,/const step=async\(\)=>\{if\(!booting&&/);
  assert.match(sim,/else if\(!booting&&!intro\.camp/);
  assert.match(sim,/if\(!sea&&!booting&&!titleUp\)\{rainNow\(\);/);
  assert.match(sim,/booting\|\|paused&&!menuPaused/);
  assert.match(sim,/if\(!booting\)music\(\);/);
  // Leaving the test drops the screen instead of trapping the player outside.
  assert.match(sim,/bootToken\+\+;booting=false;bootScreen\?\.hide\(\);/);
  // The player keeps its own screen and lifts it only when the barrier lifts.
  assert.match(player,/await whenBooted\(\);screen\.finish\(\);/);
  // The loading screen always fades in and out, never cuts.
  const css=readFileSync(new URL('../packages/studio/preload.css',import.meta.url),'utf8');
  assert.match(css,/animation:game-loading-in \.4s ease both/);
  assert.match(css,/transition:opacity \.45s ease/);
  assert.match(sim,/const startWithLoading=async/,'iniciar shows the same loading screen');
  assert.match(sim,/titleScreen\?\.dispose\(\);enter\(\);draw\(\);await settle\(30\);screen\.finish\(\);/);
});
