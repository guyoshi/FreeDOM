import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {moduleGate,moduleOn,requiredModules,type ModuleSelectionInput} from '../packages/core/module-gate.ts';
import {runtimeWiring,wiringOff} from '../packages/runtime-phaser/module-wiring.ts';
import {defaultModuleSelection} from '../packages/core/authoring.ts';

const pick=(extra:string[],requested:string[]=[],enabled:string[]=[...requiredModules,...extra]):ModuleSelectionInput=>({profile:'2d',enabled,requested});

test('módulo obrigatório liga sempre, mesmo fora da seleção',()=>{
  assert.deepEqual(moduleGate(pick([], [], [...requiredModules])).on, [...requiredModules]);
  assert.equal(moduleOn(pick([], [], [...requiredModules]),'phaser'),true);
  assert.equal(moduleOn(pick([], [], [...requiredModules]),'lighting'),false);
});

test('ferramenta de autoria nunca embarca no jogo',()=>{
  const gate=moduleGate(pick(['pillow','opencv','spector']));
  for(const id of ['pillow','opencv','spector']){
    assert.equal(gate.on.includes(id),false,id+' não pode ir para o jogo');
    assert.match(gate.entries.find(e=>e.id===id)!.reason,/autoria/);
  }
});

test('pedido continua pedido, sem prometer',()=>{
  const gate=moduleGate(pick(['audio'],['physics','rex']));
  assert.deepEqual(gate.requested,['physics','rex']);
  assert.equal(gate.on.includes('physics'),false);
  assert.match(gate.entries.find(e=>e.id==='physics')!.reason,/pedido/);
});

test('módulo planejado nunca fica ligado só por estar na lista',()=>{
  const gate=moduleGate(pick([], [], [...requiredModules,'physics','world3d']));
  assert.equal(gate.on.includes('physics'),false);
  assert.equal(gate.on.includes('world3d'),false);
  assert.match(gate.entries.find(e=>e.id==='world3d')!.reason,/não disponível/);
});

test('id desconhecido e id repetido são recusados',()=>{
  assert.throws(()=>moduleGate(pick(['inventado'])),/Unknown module/);
  assert.throws(()=>moduleGate(pick([], ['fantasma'])),/Unknown module/);
  assert.throws(()=>moduleGate(pick([], [], [...requiredModules,'audio','audio'])),/Duplicate module/);
});

test('desligar um módulo desliga só a fiação dele',()=>{
  assert.deepEqual(wiringOff(runtimeWiring(pick([]))),['audio','lighting','particles','filters','camera']);
  const semSom=runtimeWiring(pick(['lighting','particles','filters','camera']));
  assert.deepEqual(wiringOff(semSom),['audio'],'sem áudio, só o áudio cai');
  const semLuz=runtimeWiring(pick(['audio','particles','filters','camera']));
  assert.deepEqual(wiringOff(semLuz),['lighting'],'sem luz, só a luz cai');
  const soCore=runtimeWiring(pick(['audio','lighting','particles','filters','camera']));
  assert.deepEqual(wiringOff(soCore),[]);
});

test('o projeto padrão 2D liga os cinco subsistemas do runtime',()=>{
  const wiring=runtimeWiring(defaultModuleSelection());
  assert.deepEqual(wiring,{audio:true,lighting:true,particles:true,filters:true,camera:true});
});

test('o runtime lê a fiação do projeto e barra o que está desligado',()=>{
  const game=readFileSync('packages/runtime-phaser/game.ts','utf8');
  assert.match(game,/runtimeWiring\(doc\.modules\)/,'o jogo precisa tirar a fiação da seleção do projeto');
  assert.match(game,/wiring\}\);this\.visuals=this\.effects\.visuals;/,'a fiação precisa chegar ao Effects');
  assert.match(game,/cues=wiring\.audio\?/,'sem áudio o jogo não pode baixar os sons');
  const fx=readFileSync('packages/runtime-phaser/effects.ts','utf8');
  for(const line of ['if(!this.wiring.audio)break;','if(!this.wiring.lighting)break;','if(!this.wiring.particles)break;','if(!this.wiring.filters)break;'])
    assert.ok(fx.includes(line),'Effects precisa barrar o subsistema: '+line);
  const visuals=readFileSync('packages/runtime-phaser/visuals.ts','utf8');
  assert.match(visuals,/if\(options\.particles===false\)return;/,'sem partículas não se cria emissor');
  assert.match(visuals,/if\(!this\.cameraFx\)return Promise\.resolve\(\);/,'sem câmera não há tremor nem flash');
});

test('o runtime vivo (sim-view) obedece à fiação do projeto',()=>{
  const view=readFileSync('packages/studio/sim-view.ts','utf8');
  assert.match(view,/runtimeWiring\(source\.modules\)/,'sim-view precisa tirar a fiação do projeto');
  assert.match(view,/createGameSfx\(wiring\.audio\)/,'sem áudio não se cria o som do jogo');
  assert.match(view,/setMusicEnabled\(wiring\.audio\)/,'sem áudio a música não toca');
  assert.match(view,/if\(wiring\.audio\)ambience\.update\(/,'sem áudio o ambiente não toca');
  assert.match(view,/\|\|capturingPhoto\?'#ffffff'/,'sem luz o mapa fica claro');
  const sfx=readFileSync('packages/studio/game-sfx.ts','utf8');
  assert.match(sfx,/if\(!enabled\)return \{/,'efeito sonoro desligado precisa devolver mudo');
  const music=readFileSync('packages/studio/game-music.ts','utf8');
  assert.match(music,/if\(!musicOn\|\|typeof Audio==='undefined'\)return;/,'música desligada não pode tocar');
  assert.match(music,/if\(!musicOn\)return;\r?\n\s*eventPaused=paused;/,'música de evento desligada não pode tocar');
});
