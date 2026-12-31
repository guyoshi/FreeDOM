import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SaveStore,memoryAdapter,type SyncStorage} from '../packages/studio/save-store.ts';
import {SaveSlots,AutosaveScheduler,cleanIslandName,metaFromGame,dayHour,playTime,savedDate,
  AUTOSAVE_INTERVAL_MS} from '../packages/studio/save-slots.ts';

const syncStorage=(seed:Record<string,string>={}):SyncStorage&{data:Map<string,string>}=>{
  const data=new Map(Object.entries(seed));
  return {data,getItem:key=>data.get(key)??null,
    setItem:(key,value)=>{data.set(key,value);},removeItem:key=>{data.delete(key);}};
};
const game=(day:number)=>({schemaVersion:1,mapId:'ilha',world:{day},clock:{hour:16.66},
  sims:{ilha:{agents:{lino:{},mira:{},player:{}}}},player:'player'});
const card=(day:number)=>({day,hour:16.66,residents:2,playMs:3_600_000,thumb:'data:image/webp;base64,x'});

test('three islands, each with a protected autosave and two manual slots',async()=>{
  const slots=new SaveSlots(new SaveStore(memoryAdapter()),'freedom:play:ilha');
  await slots.open(syncStorage());
  assert.equal(slots.hasSave(),false);
  assert.equal(slots.freeIsland(),0);
  await slots.write(0,'auto',game(12),card(12),{manual:false});
  await slots.write(0,'manual1',game(10),card(10),{manual:true});
  const islands=slots.islands();
  assert.equal(islands.length,3);
  assert.equal(islands[0].empty,false);
  assert.equal(islands[0].slots[0]?.day,12,'autosave card');
  assert.equal(islands[0].slots[1]?.day,10,'manual 1 card');
  assert.equal(islands[0].slots[2],undefined,'manual 2 still empty');
  assert.equal(islands[1].empty,true);
  assert.equal(slots.freeIsland(),1,'new game takes the free island');
  assert.equal(slots.lastPlayed()?.kind,'manual1','last written is last played');
  assert.equal(JSON.parse((await slots.read(0,'auto'))!).world.day,12);
  assert.equal(islands[0].slots[0]?.thumb,'data:image/webp;base64,x','thumbnail beside the slot');
});

test('the autosave is never overwritten by hand, and manuals never by the game',async()=>{
  const slots=new SaveSlots(new SaveStore(memoryAdapter()),'base');
  await slots.open(syncStorage());
  await assert.rejects(slots.write(0,'auto',game(1),card(1),{manual:true}),/protegido/);
  await assert.rejects(slots.write(0,'manual1',game(1),card(1),{manual:false}),/à mão/);
  await slots.write(0,'manual1',game(3),card(3),{manual:true});
  await slots.write(0,'auto',game(9),card(9),{manual:false});
  assert.equal(JSON.parse((await slots.read(0,'manual1'))!).world.day,3,
    'autosaving left the manual slot alone');
});

test('the old single save migrates to Island 1 autosave without losing the partida',async()=>{
  const legacy=JSON.stringify(game(7));
  const storage=syncStorage({'freedom:studio:game:v1':legacy,
    'freedom:studio:game:v1:thumb':'data:image/webp;base64,velha'});
  const slots=new SaveSlots(new SaveStore(memoryAdapter()),'freedom:studio:game:v1');
  await slots.open(storage);
  assert.equal(storage.data.size,0,'legacy keys retired after verification');
  assert.equal(await slots.read(0,'auto'),legacy,'the partida came back exactly as stored');
  const island=slots.islands()[0];
  assert.equal(island.name,'Ilha 1');
  assert.equal(island.lastPlayed,true,'migrated partida is the last played');
  assert.equal(island.slots[0]?.day,7);
  assert.equal(island.slots[0]?.residents,2,'residents read off the old save');
  assert.equal(island.slots[0]?.thumb,'data:image/webp;base64,velha');
  assert.equal(slots.lastPlayed()?.island,0,'Continuar resumes the migrated partida');
  /* Opening again does not duplicate or overwrite it. */
  await slots.open(storage);
  assert.equal(await slots.read(0,'auto'),legacy);
});

test('card text: day/hour, play time and the real saved date',()=>{
  assert.equal(dayHour(12,16.66),'Dia 12 · 16:39');
  assert.equal(playTime(4*3_600_000+32*60_000),'4h 32min');
  assert.equal(playTime(58*60_000),'58min');
  const now=new Date(2026,11,31,22,0).getTime();
  assert.match(savedDate(new Date(2026,11,31,21,48).getTime(),now),/^Hoje, /);
  assert.match(savedDate(new Date(2026,11,30,19,28).getTime(),now),/^Ontem, /);
  assert.deepEqual(metaFromGame(JSON.stringify(game(5))),{day:5,hour:16.66,residents:2});
});

const scheduler=(consistent=()=>true)=>{
  let saves=0;
  const states:string[]=[];
  const made=new AutosaveScheduler(async()=>{saves++;return true;},consistent,Date.now,5);
  made.onState=state=>states.push(state);
  return {made,saves:()=>saves,states};
};
const settle=()=>new Promise(done=>setTimeout(done,30));

test('the table: every approved trigger saves, buy and collect never do',async()=>{
  for(const reason of ['new-day','night-skip','resident','unlock','travel','milestone'] as const){
    const {made,saves,states}=scheduler();
    made.notify(reason);
    await settle();
    assert.equal(saves(),1,reason+' autosaves');
    assert.deepEqual(states,['saving','saved'],reason+' shows the toast states');
    made.dispose();
  }
  const {made,saves}=scheduler();
  made.markDirty();made.notify('buy');
  made.markDirty();made.notify('collect');
  await settle();
  assert.equal(saves(),0,'buying and collecting never trigger');
  assert.equal(made.hasUnsavedChanges,true,'but the changes are still unsaved');
  made.dispose();
});

test('five minutes of active play autosaves; no changes, no save',async()=>{
  const {made,saves}=scheduler();
  made.tick(AUTOSAVE_INTERVAL_MS);
  await settle();
  assert.equal(saves(),0,'nothing changed, nothing saved');
  made.markDirty();
  made.tick(AUTOSAVE_INTERVAL_MS-1);
  await settle();
  assert.equal(saves(),0,'not five minutes yet');
  made.tick(1);
  await settle();
  assert.equal(saves(),1,'five active minutes saved');
  made.dispose();
});

test('dialogue and cutscene make the autosave wait for the end',async()=>{
  let consistent=false;
  const {made,saves}=scheduler(()=>consistent);
  made.notify('milestone');
  await settle();
  assert.equal(saves(),0,'held while the moment is not consistent');
  consistent=true;
  made.momentConsistent();
  await settle();
  assert.equal(saves(),1,'saved as soon as it ended');
  made.dispose();
});

test('important events close together share a single save',async()=>{
  const {made,saves}=scheduler();
  made.notify('resident');
  made.notify('unlock');
  made.notify('milestone');
  made.notify('new-day');
  await settle();
  assert.equal(saves(),1,'four events, one writing');
  made.dispose();
});

test('a failed autosave reports the error and keeps the changes pending',async()=>{
  const states:string[]=[];
  const made=new AutosaveScheduler(async()=>false,()=>true,Date.now,5);
  made.onState=state=>states.push(state);
  made.notify('travel');
  await settle();
  assert.deepEqual(states,['saving','error']);
  assert.equal(made.hasUnsavedChanges,true);
  made.dispose();
});

test('the screens follow the mockup and reuse the glass menus',()=>{
  const screen=readFileSync(new URL('../packages/studio/save-screen.ts',import.meta.url),'utf8');
  const sim=readFileSync(new URL('../packages/studio/sim-view.ts',import.meta.url),'utf8');
  const title=readFileSync(new URL('../packages/studio/title-screen.ts',import.meta.url),'utf8');
  const menus=readFileSync(new URL('../packages/runtime-phaser/game-menus.ts',import.meta.url),'utf8');
  for(const text of ['Carregar jogo','Salvar jogo','Última partida','Espaço livre',
    'Criar nova ilha','Protegido','Automático','Sobrescrever este save?',
    'Carregar esta partida?','Salvando automaticamente…','Jogo salvo',
    'Não foi possível salvar'])
    assert.ok(screen.includes(text),text);
  for(const text of ['Continuar','Carregar jogo','Novo jogo','Opções'])
    assert.ok(title.includes(`'${text}'`),text+' on the title');
  for(const text of ['Continuar','Salvar','Carregar','Configurações'])
    assert.ok(menus.includes(`'${text}'`),text+' in the pause');
  assert.match(screen,/Todas as ilhas estão ocupadas/,'full islands warn instead of overwriting');
  for(const text of ['Novo jogo','Nome da ilha','Começar'])
    assert.ok(screen.includes(text),text+' on the new game screen');
  assert.match(sim,/openSaveScreen\('new','title'\)/,'Novo jogo opens the squares');
  assert.doesNotMatch(sim,/newIsland\(free/,'no direct start on the first free island');
  /* Opening never dies in silence: the click is answered at once over
     the title, the wait has a deadline, a timed-out attempt is
     abandoned (opening frees, the late answer mounts nothing) and a
     failure shows in the toast, not only behind the title. */
  for(const text of ['Abrindo…','Não foi possível abrir. Tente de novo.'])
    assert.ok(screen.includes(text),text+' on the opening toast');
  const open=sim.slice(sim.indexOf('const openSaveScreen=async'),
    sim.indexOf('const newIsland=async'));
  assert.ok(open.indexOf("saveToast?.show('opening')")<open.indexOf('await Promise.race'),
    'the click is answered before any waiting');
  assert.match(open,/12_000/,'the wait has a deadline');
  assert.match(open,/attempt!==openingAttempt/,'a late answer mounts nothing');
  assert.match(open,/saveToast\?\.show\('open-error'\)/,'failure is visible over the title');
  assert.match(open,/saveToast\?\.hide\(\)/,'the toast leaves when the screen arrives');
  assert.match(screen,/catch\(e\)\{root\.remove\(\);throw e;\}/,
    'a mount that throws leaves no empty overlay');
  assert.match(sim,/Voltar ao início\?/,'leaving asks first');
  assert.match(sim,/await slotsReady; \/\* saves open and migrate behind this screen \*\//,
    'async opening hides behind the loading screen');
  assert.match(sim,/captureVisible\(320,180\)/,'thumbnail still comes from CaptureFrame');
  assert.doesNotMatch(sim,/localStorage\.setItem\(SAVE/,'no single-key save left');
});


test('changes made during an asynchronous save remain unsaved',async()=>{
  let finish:(ok:boolean)=>void=()=>{};
  const made=new AutosaveScheduler(()=>new Promise<boolean>(done=>{finish=done;}),()=>true,Date.now,1);
  made.notify('new-day');const saving=made.flush();
  made.markDirty();finish(true);
  assert.equal(await saving,true);
  assert.equal(made.hasUnsavedChanges,true);
  made.dispose();
});

test('failed autosave waits before retrying instead of spamming the game',async()=>{
  let now=1000,attempts=0;
  const made=new AutosaveScheduler(async()=>{attempts++;return false;},()=>true,()=>now,1);
  made.notify('travel');await made.flush();
  made.momentConsistent();await made.flush();assert.equal(attempts,1);
  now+=30_000;await made.flush();assert.equal(attempts,2);
  made.dispose();
});

test('loading a slot restores identity and clears transient pause state before remount',()=>{
  const sim=readFileSync(new URL('../packages/studio/sim-view.ts',import.meta.url),'utf8');
  const load=sim.slice(sim.indexOf('const loadSlot=async'),sim.indexOf('const loopRef:'));
  assert.ok(load.indexOf('const next=new Game')<load.indexOf('titleScreen?.leave()'));
  assert.match(load,/game=next;restoreEventState\(saved.events\);selected=next.playerId;target='';/);
  assert.match(load,/menuPaused=false;timePaused=false;paused=false;/);
  assert.ok(load.indexOf('paused=false;')<load.indexOf('app.render()'));
});

test('new game names the free island and the name rides every card',async()=>{
  const slots=new SaveSlots(new SaveStore(memoryAdapter()),'base');
  await slots.open(syncStorage());
  await slots.write(0,'auto',game(3),card(3),{manual:false});
  assert.equal(cleanIslandName('   '),'','blank is no name');
  assert.equal(cleanIslandName('  Ilha   das  Patinhas  '),'Ilha das Patinhas');
  assert.equal(cleanIslandName('x'.repeat(40)).length,24,'short limit');
  await assert.rejects(slots.setIslandName(1,'   '),/nome/);
  await assert.rejects(slots.setIslandName(0,'Outra'),/já tem uma partida/,
    'occupied island is never renamed or overwritten');
  assert.equal(await slots.setIslandName(1,'  Ilha das Patinhas '),'Ilha das Patinhas');
  assert.equal(slots.islands()[1].name,'Ilha das Patinhas','card shows the name');
  const written=await slots.write(1,'auto',game(1),card(1),{manual:false});
  assert.equal(written.name,'Ilha das Patinhas','envelope carries the name');
  assert.equal(slots.lastPlayed()?.name,'Ilha das Patinhas','Continuar shows it');
  await assert.rejects(slots.setIslandName(1,'Trocar'),/já tem uma partida/);
});
