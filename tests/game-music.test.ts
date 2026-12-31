import test from 'node:test';
import assert from 'node:assert/strict';
import {fadeGain,playMusic,stopMusic,eventMusicGain,updateEventMusic,stopEventMusic,setMusicLevel} from '../packages/studio/game-music.ts';

test('crossfade: sobe no começo, desce no fim e mantém a potência',()=>{
  assert.equal(fadeGain(0,120,4),0);
  assert.equal(fadeGain(60,120,4),1);
  assert.ok(Math.abs(fadeGain(2,120,4)**2+fadeGain(118,120,4)**2-1)<1e-9);
});
test('a música recomeça por cima de si mesma antes de acabar',t=>{
  t.mock.timers.enable({apis:['setInterval','setTimeout']});
  const made:Fake[]=[];
  class Fake{duration=20;currentTime=0;volume=1;paused=true;ended=false;constructor(){made.push(this);}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}}
  Object.assign(globalThis,{Audio:Fake,localStorage:{getItem:()=>null}});
  const track={src:'audio/x.m4a',volume:.6,crossfadeMs:4000};
  playMusic(track);assert.equal(made.length,1);
  made[0].currentTime=17;t.mock.timers.tick(100);
  assert.equal(made.length,2);assert.equal(made[1].paused,false);
  stopMusic();playMusic(track);t.mock.timers.tick(100);assert.equal(made.length,2);
  stopMusic();t.mock.timers.tick(100);assert.ok(made.every(v=>v.paused));
});
test('crossfade zero: uma voz só em loop, sem segunda passada',t=>{
  t.mock.timers.enable({apis:['setInterval','setTimeout']});
  const made:Fake[]=[];
  class Fake{duration=186;currentTime=0;volume=1;paused=true;ended=false;loop=false;constructor(){made.push(this);}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}}
  Object.assign(globalThis,{Audio:Fake,localStorage:{getItem:()=>null}});
  playMusic({src:'audio/x.ogg',volume:.3,crossfadeMs:0});
  assert.equal(made.length,1);assert.equal(made[0].loop,true);assert.equal(made[0].volume,.3);
  made[0].currentTime=185.9;t.mock.timers.tick(1000);
  assert.equal(made.length,1);
  // At the exact end the looping voice carries on alone: no second pass.
  made[0].currentTime=made[0].duration;t.mock.timers.tick(1000);
  assert.equal(made.length,1);assert.equal(made[0].loop,true);assert.equal(made[0].paused,false);
  stopMusic();t.mock.timers.tick(100);
});
test('trocar o crossfade da mesma faixa sincroniza o loop e corta a voz extra',t=>{
  t.mock.timers.enable({apis:['setInterval','setTimeout']});
  const made:Fake[]=[];
  class Fake{duration=20;currentTime=0;volume=1;paused=true;ended=false;loop=false;constructor(){made.push(this);}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}}
  Object.assign(globalThis,{Audio:Fake,localStorage:{getItem:()=>null}});
  playMusic({src:'audio/x.ogg',volume:.3,crossfadeMs:4000});
  made[0].currentTime=17;t.mock.timers.tick(100);
  assert.equal(made.length,2,'crossfade positivo sobrepõe a próxima passada');
  // Same track, crossfade now zero: back to one looping voice.
  playMusic({src:'audio/x.ogg',volume:.3,crossfadeMs:0});t.mock.timers.tick(100);
  assert.equal(made[0].loop,true);assert.equal(made[1].paused,true,'voz extra silenciada');
  made[0].currentTime=made[0].duration;t.mock.timers.tick(1000);
  assert.equal(made.length,2,'nenhuma voz nova no fim exato');
  // And back to a crossfade: the loop flag follows the setting again.
  playMusic({src:'audio/x.ogg',volume:.3,crossfadeMs:4000});t.mock.timers.tick(100);
  assert.equal(made[0].loop,false);
  stopMusic();t.mock.timers.tick(100);
});

test('biblioteca de música: mapa escolhe a faixa, sem escolha vale a do projeto',async()=>{
  const {musicForMap,musicForTitle,projectSettingsSchema,sceneSchema}=await import('../packages/core/model.ts');
  const settings=projectSettingsSchema.parse({music:{src:'audio/musica/brisa.ogg',volume:.3,crossfadeMs:0},musicLibrary:{gelo:{src:'audio/musica/terra-gelada.ogg',volume:.3,crossfadeMs:0},tropical:{src:'audio/musica/ilha-tropical.ogg',volume:.3,crossfadeMs:0}}});
  const scene=(id:string,music?:string)=>sceneSchema.parse({id,...(music?{music}:{}),width:1,height:1,tileSize:48,tiles:[''],blocked:[],entities:[]});
  const project={settings,scene:scene('ilha'),maps:[scene('gelo','gelo'),scene('tropical','tropical'),scene('casa')]};
  assert.equal(musicForMap(project,'gelo')?.src,'audio/musica/terra-gelada.ogg');
  assert.equal(musicForMap(project,'gelo')?.crossfadeMs,0);
  assert.equal(musicForMap(project,'tropical')?.src,'audio/musica/ilha-tropical.ogg');
  assert.equal(musicForMap(project,'tropical')?.crossfadeMs,0);
  assert.equal(musicForMap(project,'casa')?.src,'audio/musica/brisa.ogg');
  // Sem faixa própria, o título toca a música do mapa inicial.
  assert.equal(musicForTitle(project,'ilha')?.src,'audio/musica/brisa.ogg');
  const titled={...project,settings:projectSettingsSchema.parse({music:settings.music,
    title:{name:'Tidepaws',music:{src:'audio/musica/tidepaws-titulo.ogg',volume:.25,crossfadeMs:3000}}})};
  assert.equal(musicForTitle(titled,'ilha')?.src,'audio/musica/tidepaws-titulo.ogg');
  assert.equal(musicForTitle(titled,'ilha')?.volume,.25);
  assert.equal(musicForTitle(titled,'ilha')?.crossfadeMs,3000);
  assert.equal(musicForMap(titled,'ilha')?.src,'audio/musica/brisa.ogg','a faixa do título não vaza pro jogo');
});

test('música de evento: fade-in suave, fade-out longo no fim, sem loop',()=>{
  assert.equal(eventMusicGain(0,122),0);
  assert.ok(eventMusicGain(2,122)>0.6&&eventMusicGain(2,122)<0.8,'subindo aos 2s');
  assert.equal(eventMusicGain(60,122),1);
  assert.ok(eventMusicGain(117,122)>0.6&&eventMusicGain(117,122)<0.8,'descendo a 5s do fim');
  assert.equal(eventMusicGain(122,122),0);
});
test('chuva de estrelas: toca uma vez por noite, fura o silêncio, pausa junto e sai sem cortar',t=>{
  t.mock.timers.enable({apis:['setInterval','setTimeout']});
  const made:Fake[]=[];
  class Fake{duration=122;currentTime=0;volume=1;paused=true;ended=false;loop=true;constructor(){made.push(this);}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}}
  Object.assign(globalThis,{Audio:Fake,localStorage:{getItem:()=>null}});
  const track={src:'audio/musica/chuva-estrelas.ogg',volume:.3,crossfadeMs:0};
  setMusicLevel(0); // noite: música normal desligada, a do evento toca mesmo assim
  updateEventMusic(track,true,'ilha:10');assert.equal(made.length,1);assert.equal(made[0].loop,false);
  t.mock.timers.tick(100);assert.equal(made[0].paused,false);
  made[0].currentTime=60;t.mock.timers.tick(100);assert.equal(made[0].volume,.3);
  // Pausa do tempo pausa a faixa; continuar retoma.
  updateEventMusic(track,true,'ilha:10',true);t.mock.timers.tick(100);assert.equal(made[0].paused,true);
  updateEventMusic(track,true,'ilha:10');t.mock.timers.tick(100);assert.equal(made[0].paused,false);
  // Céu fechou: sai com fade lento, sem cortar, e não volta na mesma noite.
  updateEventMusic(track,false,'ilha:10');t.mock.timers.tick(4000);
  assert.ok(made[0].volume>0&&made[0].volume<.3,'no meio do fade de saída');
  t.mock.timers.tick(5000);assert.equal(made[0].paused,true,'parou depois do fade');
  updateEventMusic(track,true,'ilha:10');t.mock.timers.tick(1000);assert.equal(made.length,1,'não repete na mesma noite');
  // Noite seguinte pode tocar de novo; sem faixa configurada, nada acontece.
  updateEventMusic(undefined,true,'ilha:11');assert.equal(made.length,1);
  updateEventMusic(track,true,'ilha:11');assert.equal(made.length,2);
  made[1].ended=true;t.mock.timers.tick(100);assert.equal(made[1].paused,true);
  stopEventMusic();setMusicLevel(1);
});
test('biblioteca: meteors.music escolhe a faixa da chuva de estrelas',async()=>{
  const {musicForMeteors,projectSettingsSchema}=await import('../packages/core/model.ts');
  const base={musicLibrary:{'chuva-estrelas':{src:'audio/musica/chuva-estrelas.ogg',volume:.3,crossfadeMs:0}}};
  const withMusic=projectSettingsSchema.parse({...base,sky:{weather:{periodHours:3,day:{rain:18,storm:7},night:{rain:20,storm:10},meteors:{music:'chuva-estrelas'}}}});
  assert.equal(musicForMeteors({settings:withMusic})?.src,'audio/musica/chuva-estrelas.ogg');
  const without=projectSettingsSchema.parse(base);
  assert.equal(musicForMeteors({settings:without}),undefined,'sem music configurado nada muda');
  const off=projectSettingsSchema.parse({...base,sky:{weather:{periodHours:3,day:{rain:18,storm:7},night:{rain:20,storm:10},meteors:false}}});
  assert.equal(musicForMeteors({settings:off}),undefined);
});
