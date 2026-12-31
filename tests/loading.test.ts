import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LOADING_TIPS,loadingMessage,loadingPercent,loadingProgress,loadingStep,loadingTips,pickLoadingTip} from '../packages/core/loading.ts';
import {projectSettingsSchema} from '../packages/core/model.ts';
const sim=readFileSync(new URL('../packages/studio/sim-view.ts',import.meta.url),'utf8');
const player=readFileSync(new URL('../packages/studio/player.ts',import.meta.url),'utf8');
test('a starting game waits behind the loading screen in TESTAR and in the player',()=>{
  // The barrier is raised for a fresh game, a restart and a loaded save.
  assert.match(sim,/const starting=signature!==built\|\|!game\|\|again;/);
  assert.match(sim,/if\(starting&&\(!app\.player\|\|again\)\)bootScreen=showLoading\(doc\.project,\{simple:titleUp\}\);/);
  assert.equal(sim.match(/bootAgain=true/g)?.length,4,'restart, menu restart, load and new island raise the barrier again');
  // Assets decode and the first frames warm up before the barrier lifts.
  assert.match(sim,/const preloaded=starting\?preload\(doc\.project/);
  assert.match(sim,/screenStage\?\.ready&&\(titleUp\?titleScreen\?\.painted:drawn&&canvas\.isConnected\)/);
  assert.match(sim,/await settle\(titleUp\?2:30\)/);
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
  // No stage labels: a tip of the game while it loads, arrival at the end.
  assert.equal(loadingMessage(0,'Dica da ilha.'),'Dica da ilha.');
  assert.equal(loadingMessage(.99,'Dica da ilha.'),'Dica da ilha.');
  assert.equal(loadingMessage(1,'Dica da ilha.'),'Chegamos à ilha!');
  assert.equal(loadingMessage(Number.NaN,'Dica da ilha.'),'Dica da ilha.');
  assert.ok(LOADING_TIPS.includes(loadingMessage(0)),'sem dica sorteada, uma das padrões');
  // No step claims the whole way; 100% belongs to finish() alone.
  assert.equal(loadingProgress(0),0);
  assert.equal(loadingProgress(.6),.6);
  assert.equal(loadingProgress(1),.99);
  assert.equal(loadingProgress(2),.99);
  assert.equal(loadingProgress(-1),0);
  assert.equal(loadingProgress(Number.NaN),0);
  assert.equal(loadingProgress(.6,true),1);
  // The percentage on screen is always 0–100, whatever it is handed: the
  // -172% and -10% the player saw can never come back.
  assert.equal(loadingPercent(0),0);
  assert.equal(loadingPercent(-1.72),0);
  assert.equal(loadingPercent(-.1),0);
  assert.equal(loadingPercent(.456),45);
  assert.equal(loadingPercent(.999),99);
  assert.equal(loadingPercent(1),99,'sem finish, nem o fim da rota é 100%');
  assert.equal(loadingPercent(2),99);
  assert.equal(loadingPercent(Number.NaN),0);
  assert.equal(loadingPercent(Number.POSITIVE_INFINITY),0);
  assert.equal(loadingPercent(.6,true),60,'finish chamado, barco ainda a caminho');
  assert.equal(loadingPercent(1,true),100,'100% só no finish real, já atracado');
  // The glide: frame time held between 0 and 100ms, the boat never sails
  // backwards, never passes its target and never leaves the route.
  assert.equal(loadingStep(0,.6,-5000),0,'quadro com carimbo anterior não anda para trás');
  assert.equal(loadingStep(.3,.6,-16),.3);
  assert.equal(loadingStep(.3,.6,Number.NaN),.3);
  assert.equal(loadingStep(.3,.6,0),.3);
  assert.ok(loadingStep(0,.6,16)>0&&loadingStep(0,.6,16)<.6,'desliza em direção ao alvo');
  assert.equal(loadingStep(0,1,100000),loadingStep(0,1,100),'tempo de quadro tem teto de 100ms');
  assert.equal(loadingStep(.8,.6,100),.8,'alvo menor nunca puxa o barco para trás');
  assert.equal(loadingStep(-1.72,.6,100),loadingStep(0,.6,100),'posição abaixo de zero é trazida para a rota');
  assert.equal(loadingStep(2,2,100),1);
  assert.equal(loadingStep(Number.NaN,.6,100),loadingStep(0,.6,100));
  assert.equal(loadingStep(.3,Number.NaN,100),.3);
  let shown=0;for(const dt of[-9000,-16,0,16,10000,-1,33]){const next=loadingStep(shown,.99,dt);
    assert.ok(next>=shown&&next>=0&&next<=.99,`barco sempre na rota e para frente (dt=${dt})`);shown=next;}
  // The screen is the game's, with its own art and the title's logo; the
  // FreeDOM opening screen stays out of it.
  const preload=readFileSync(new URL('../packages/studio/preload.ts',import.meta.url),'utf8');
  assert.match(preload,/shown=reduced\?target:loadingStep\(shown,target,dt\)/,'o deslize passa pela trava do núcleo');
  assert.match(preload,/loadingPercent\(shown,done\)/,'a porcentagem exibida passa pela trava do núcleo');
  assert.doesNotMatch(preload,/Math\.min\(100,now-last\)/,'tempo de quadro sem piso não volta');
  assert.match(preload,/settings\?\.loading\?\.\[key\]/);
  assert.match(preload,/settings\?\.title\?\.logo/);
  assert.doesNotMatch(preload,/freedom-logo/);
  assert.match(preload,/prefers-reduced-motion: reduce/);
  assert.match(preload,/playerPrefs\(\)\.motion/);
  // Every road into the game shows the same screen, with the project.
  const sim=readFileSync(new URL('../packages/studio/sim-view.ts',import.meta.url),'utf8');
  assert.equal(sim.match(/showLoading\(doc\.project\)/g)?.length,2,'pular história e iniciar do título, com o barco e as dicas');
  const player=readFileSync(new URL('../packages/studio/player.ts',import.meta.url),'utf8');
  assert.match(player,/screen\.project\(w\.project\)/,'o player entrega o projeto quando o lê');
});

test('the middle of the screen is a tip of the game, drawn and swapped',()=>{
  // Twenty defaults to start, each its own line, none of them a stage label.
  assert.equal(LOADING_TIPS.length,20);
  assert.equal(new Set(LOADING_TIPS).size,20,'nenhuma dica repetida na lista');
  for(const tip of LOADING_TIPS){assert.ok(tip.trim().length>20,tip);assert.doesNotMatch(tip,/^Carregando/);}
  // The game's own list replaces the defaults; blanks and repeats fall out,
  // and an unusable list falls back instead of leaving the screen blank.
  assert.deepEqual(loadingTips([' Dica do jogo. ','','Dica do jogo.','Outra dica.']),['Dica do jogo.','Outra dica.']);
  assert.equal(loadingTips(undefined),LOADING_TIPS);
  assert.equal(loadingTips([]),LOADING_TIPS);
  assert.equal(loadingTips(['  ']),LOADING_TIPS);
  // Drawn at random, never the same one twice in a row, and a broken random
  // source still lands on a real tip.
  assert.equal(pickLoadingTip(['a','b','c'],undefined,()=>0),'a');
  assert.equal(pickLoadingTip(['a','b','c'],'a',()=>0),'b','não repete a que está na tela');
  assert.equal(pickLoadingTip(['a','b','c'],'c',()=>.999),'b');
  assert.equal(pickLoadingTip(['a','b'],'a',()=>1),'b');
  assert.equal(pickLoadingTip(['a','b'],'a',()=>-5),'b');
  assert.equal(pickLoadingTip(['a','b'],'a',()=>Number.NaN),'b');
  assert.equal(pickLoadingTip(['só uma'],'só uma',()=>.5),'só uma','lista de uma só não trava');
  let tip=pickLoadingTip(LOADING_TIPS,undefined,()=>.42);
  for(let i=0;i<50;i++){const next=pickLoadingTip(LOADING_TIPS,tip,()=>((i*37)%100)/100);
    assert.notEqual(next,tip,'nunca a mesma em seguida');tip=next;}
  // The screen draws one as it goes up, swaps it every few seconds if the
  // loading drags on, and takes the project's own list when it arrives late.
  const preload=readFileSync(new URL('../packages/studio/preload.ts',import.meta.url),'utf8');
  assert.match(preload,/let tips=loadingTips\(project\?\.settings\?\.loading\?\.tips\),tip=pickLoadingTip\(tips\)/);
  assert.match(preload,/if\(!done&&now-tipAt>=TIP_MS\)\{tip=pickLoadingTip\(tips,tip\);tipAt=now;\}/);
  assert.match(preload,/tips=loadingTips\(next\.settings\.loading\.tips\)/);
  const css=readFileSync(new URL('../packages/studio/preload.css',import.meta.url),'utf8');
  assert.match(css,/\.game-loading-status\{position:absolute;top:44%/,'a frase fica no meio da tela');
});

test('before the title the loading is simplified: white, logo pulsing in a corner, no tip',()=>{
  const preload=readFileSync(new URL('../packages/studio/preload.ts',import.meta.url),'utf8');
  const css=readFileSync(new URL('../packages/studio/preload.css',import.meta.url),'utf8');
  // The simple variant is opt-in per screen; the boat screen is untouched.
  assert.match(preload,/showLoading\(project\?:LoadingProject,options\?:\{simple\?:boolean\}\)/);
  assert.match(preload,/root\.className='game-loading'\+[\s\S]*?' simple'/);
  // No boat is drawn and no tip or percentage is written on it.
  assert.match(preload,/if\(!simple\)draw\(now\);/,'sem barco antes do título');
  assert.match(preload,/if\(!simple&&!failed\)\{/,'sem dica nem porcentagem antes do título');
  assert.match(preload,/if\(simple\)return;/,'sem arte do barco nem lista de dicas atrás do branco');
  // White ground, logo small in the bottom corner, pulsing; reduced
  // motion (system or the player's own setting) holds it still.
  assert.match(css,/\.game-loading\.simple\{background:#fff\}/,'fundo branco');
  assert.match(css,/\.game-loading\.simple canvas[^{]*\{display:none\}/,'canvas do barco fora');
  assert.match(css,/\.game-loading\.simple \.game-loading-logo\{[^}]*right:28px;bottom:24px[^}]*animation:game-loading-pulse/,'logo num cantinho, pulsando');
  assert.match(css,/@keyframes game-loading-pulse\{0%,100%\{transform:scale\(1\);opacity:\.72\}50%\{transform:scale\(1\.06\);opacity:1\}\}/);
  assert.match(css,/\.game-loading\.simple\.reduced \.game-loading-logo\{animation:none/,'movimento reduzido não pulsa');
  assert.match(preload,/if\(reduced\)root\.classList\.add\('reduced'\);/);
  assert.match(css,/\.game-loading\.simple \.game-loading-status\{display:none\}/,'nenhuma dica');
  assert.match(css,/\.game-loading\.simple\.failed \.game-loading-status\{display:grid\}/,'erro continua visível');
  // Only the road to the title is simple: TESTAR opening with the title up
  // and the player's first screen; starting and skipping keep the boat.
  const sim=readFileSync(new URL('../packages/studio/sim-view.ts',import.meta.url),'utf8');
  assert.match(sim,/bootScreen=showLoading\(doc\.project,\{simple:titleUp\}\);/,'antes do título, simples; sem título, barco');
  assert.match(sim,/skipTitle=true;bootAgain=true/,'continuar/carregar pula o título e cai no barco');
  assert.equal(sim.match(/showLoading\(doc\.project\)/g)?.length,2,'iniciar e pular a história, barco com dicas');
  const player=readFileSync(new URL('../packages/studio/player.ts',import.meta.url),'utf8');
  assert.match(player,/screen=showLoading\(undefined,\{simple:true\}\);/,'player abre no branco simples');
  assert.match(player,/screen\?\?=showLoading\(w\.project,\{simple:true\}\);/);
  // The corner logo is the title's own, decoded before it shows, with the
  // game name as reserve. Before the project is known the corner stays
  // empty white — never a generic monogram.
  assert.match(preload,/logoSrc=next\.settings\?\.title\?\.logo/,'logo do título');
  assert.match(preload,/next\.settings\?\.title\?\.name\|\|next\.title\|\|''/,'reserva é o nome do jogo');
  assert.doesNotMatch(preload,/wordmark\('FD'\)/,'sem FD antes do projeto chegar');
  assert.match(preload,/img\.decode\(\)\.then\(\(\)=>\{img\.style\.opacity='1';\}\)/,'logo só aparece decodificado');
  // A game without a title gets the boat from the same white screen.
  assert.match(preload,/next\.settings\?\.title\?\.enabled===false\)\{simple=false;root\.classList\.remove\('simple'\);\}/,'sem título, barco');
  // The white exit and the title waiting for the reveal are untouched.
  assert.match(preload,/root\.classList\.add\('leaving'\);[\s\S]*?dispatchEvent\(new CustomEvent\(LOADING_REVEAL_EVENT\)\)/,'sai pelo branco e avisa a revelação');
  const title=readFileSync(new URL('../packages/studio/title-screen.ts',import.meta.url),'utf8');
  assert.match(title,/addEventListener\(LOADING_REVEAL_EVENT,reveal,\{once:true\}\)/,'título espera a revelação');
});

test('settings.loading is optional game art, never required',()=>{
  assert.equal(projectSettingsSchema.parse({}).loading,undefined);
  const parsed=projectSettingsSchema.parse({loading:{boat:'art/loading/boat.png',terrain:'art/loading/terrain.png'}});
  assert.equal(parsed.loading?.boat,'art/loading/boat.png');
  assert.equal(parsed.loading?.palm,undefined,'cada arte é opcional, a falta só omite a peça');
  assert.throws(()=>projectSettingsSchema.parse({loading:{barco:'x.png'}}),'chave fora do combinado não entra');
  // The game's own tips live in the same place as its loading art.
  const withTips=projectSettingsSchema.parse({loading:{tips:[' Dica do jogo. ','Outra dica.']}});
  assert.deepEqual(withTips.loading?.tips,['Dica do jogo.','Outra dica.']);
  assert.throws(()=>projectSettingsSchema.parse({loading:{tips:[]}}),'lista vazia não entra');
  assert.throws(()=>projectSettingsSchema.parse({loading:{tips:['  ']}}),'dica em branco não entra');
});
