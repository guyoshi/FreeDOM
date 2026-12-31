import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadingMessage,loadingProgress} from '../packages/core/loading.ts';
import {projectSettingsSchema} from '../packages/core/model.ts';
const sim=readFileSync(new URL('../packages/studio/sim-view.ts',import.meta.url),'utf8');
const player=readFileSync(new URL('../packages/studio/player.ts',import.meta.url),'utf8');
test('a starting game waits behind the loading screen in TESTAR and in the player',()=>{
  // The barrier is raised for a fresh game, a restart and a loaded save.
  assert.match(sim,/const starting=signature!==built\|\|!game\|\|again;/);
  assert.match(sim,/if\(starting&&\(!app\.player\|\|again\)\)bootScreen=showLoading\(doc\.project\);/);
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
  assert.match(sim,/bootToken\+\+;booting=false;bootScreen\?\.hide\(true\);/,'leaving the test drops it at once, no white reveal');
  // The player keeps its own screen and lifts it only when the barrier lifts.
  assert.match(player,/await whenBooted\(\);screen\.finish\(\);/);
  // The loading screen is always entered and left through white, smoothly.
  const css=readFileSync(new URL('../packages/studio/preload.css',import.meta.url),'utf8');
  assert.match(css,/animation:game-loading-in \.45s ease both/);
  assert.match(css,/transition:opacity \.65s ease/);
  assert.match(css,/\.game-loading-veil\{[^}]*background:#fff[^}]*transition:opacity \.6s ease[^}]*animation:game-loading-veil 1\.15s/,'white at birth, fading off the boat');
  assert.match(css,/\.game-loading\.leaving \.game-loading-veil\{opacity:1/,'white again before the reveal');
  const preload=readFileSync(new URL('../packages/studio/preload.ts',import.meta.url),'utf8');
  assert.match(preload,/game-loading-veil/);
  assert.match(preload,/const hide=\(instant=false\)=>\{/,'out through white, instant only when giving up');
  assert.match(preload,/root\.classList\.add\('leaving'\);[\s\S]*?root\.classList\.add\('done'\);[\s\S]*?LOADING_REVEAL_EVENT[\s\S]*?reduced\?0:WHITE_FADE_MS/,'veil to white first, reveal only then');
  const runtime=readFileSync(new URL('../packages/runtime-phaser/loading.ts',import.meta.url),'utf8');
  assert.match(runtime,/background:#fff;opacity:1/,'the runtime screen follows the same white rule');
  assert.match(sim,/const startWithLoading=async/,'iniciar shows the same loading screen');
  assert.match(sim,/titleScreen\?\.dispose\(\);enter\(\);draw\(\);await settle\(30\);screen\.finish\(\);/);
});

test('the boat sails by the real progress and only finish docks it',()=>{
  // The bands the screen speaks, edge by edge.
  assert.equal(loadingMessage(0),'Carregando as artes');
  assert.equal(loadingMessage(.21),'Carregando as artes');
  assert.equal(loadingMessage(.22),'Carregando os cenários');
  assert.equal(loadingMessage(.64),'Carregando os cenários');
  assert.equal(loadingMessage(.65),'Preparando os moradores');
  assert.equal(loadingMessage(.89),'Preparando os moradores');
  assert.equal(loadingMessage(.9),'Últimos ajustes');
  assert.equal(loadingMessage(.99),'Últimos ajustes');
  assert.equal(loadingMessage(1),'Chegamos à ilha!');
  // No step claims the whole way; 100% belongs to finish() alone.
  assert.equal(loadingProgress(0),0);
  assert.equal(loadingProgress(.6),.6);
  assert.equal(loadingProgress(1),.99);
  assert.equal(loadingProgress(2),.99);
  assert.equal(loadingProgress(-1),0);
  assert.equal(loadingProgress(Number.NaN),0);
  assert.equal(loadingProgress(.6,true),1);
  // The screen is the game's, with its own art and the title's logo; the
  // FreeDOM opening screen stays out of it.
  const preload=readFileSync(new URL('../packages/studio/preload.ts',import.meta.url),'utf8');
  assert.match(preload,/settings\?\.loading\?\.\[key\]/);
  assert.match(preload,/settings\?\.title\?\.logo/);
  assert.doesNotMatch(preload,/freedom-logo/);
  assert.match(preload,/prefers-reduced-motion: reduce/);
  assert.match(preload,/playerPrefs\(\)\.motion/);
  // Every road into the game shows the same screen, with the project.
  const sim=readFileSync(new URL('../packages/studio/sim-view.ts',import.meta.url),'utf8');
  assert.equal(sim.match(/showLoading\(doc\.project\)/g)?.length,3,'abertura, pular história e iniciar do título');
  const player=readFileSync(new URL('../packages/studio/player.ts',import.meta.url),'utf8');
  assert.match(player,/screen\.project\(w\.project\)/,'o player entrega o projeto quando o lê');
});

test('settings.loading is optional game art, never required',()=>{
  assert.equal(projectSettingsSchema.parse({}).loading,undefined);
  const parsed=projectSettingsSchema.parse({loading:{boat:'art/loading/boat.png',terrain:'art/loading/terrain.png'}});
  assert.equal(parsed.loading?.boat,'art/loading/boat.png');
  assert.equal(parsed.loading?.palm,undefined,'cada arte é opcional, a reserva desenhada cobre a falta');
  assert.throws(()=>projectSettingsSchema.parse({loading:{barco:'x.png'}}),'chave fora do combinado não entra');
});
