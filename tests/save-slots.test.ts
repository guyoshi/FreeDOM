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

test('the screens follow the mockup and reuse the opaque cream menus',()=>{
  const screen=readFileSync(new URL('../packages/studio/save-screen.ts',import.meta.url),'utf8');
  const sim=readFileSync(new URL('../packages/studio/sim-view.ts',import.meta.url),'utf8');
  const title=readFileSync(new URL('../packages/studio/title-screen.ts',import.meta.url),'utf8');
  const menus=readFileSync(new URL('../packages/runtime-phaser/game-menus.ts',import.meta.url),'utf8');
  // D7: the labels of the save screens and the title left the code for the engine's text catalogue
  // (core/strings.ts) and the modules ask for them by key, so they can be translated.
  const strings=readFileSync(new URL('../packages/core/strings.ts',import.meta.url),'utf8');
  for(const text of ['Carregar jogo','Salvar jogo','Última partida','Espaço livre',
    'Criar nova ilha','Protegido','Automático','Sobrescrever este save?',
    'Carregar esta partida?','Salvando automaticamente…','Jogo salvo',
    'Não foi possível salvar'])
    assert.ok((screen+strings).includes(text),text);
  for(const text of ['Continuar','Carregar jogo','Novo jogo','Opções'])
    assert.ok((title+strings).includes(`'${text}'`),text+' on the title');
  for(const text of ['Continuar','Salvar','Carregar','Configurações'])
    assert.ok(strings.includes(`'${text}'`),text+' in the pause (catálogo do motor)');
  for(const key of ['pausa.continuar','pausa.salvar','pausa.carregar','pausa.configuracoes'])
    assert.ok(menus.includes(`t('${key}')`),key+' in the pause');
  assert.match(screen+strings,/Todas as ilhas estão ocupadas/,'full islands warn instead of overwriting');
  for(const text of ['Novo jogo','Nome da ilha','Começar'])
    assert.ok((screen+strings).includes(text),text+' on the new game screen');
  assert.match(sim,/openSaveScreen\('new','title'\)/,'Novo jogo opens the squares');
  assert.doesNotMatch(sim,/newIsland\(free/,'no direct start on the first free island');
  /* Opening never dies in silence: the click is answered at once over
     the title, the wait has a deadline, a timed-out attempt is
     abandoned (opening frees, the late answer mounts nothing) and a
     failure shows in the toast, not only behind the title. */
  for(const text of ['Abrindo…','Não foi possível abrir. Tente de novo.'])
    assert.ok((screen+strings).includes(text),text+' on the opening toast');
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

/* Deleting from the title screen (docs/SAVE.md): one slot, or a whole
   island, backups included, other islands untouched, Continuar moved. */
const atTimes=async(run:(tick:()=>void)=>Promise<void>)=>{
  const real=Date.now;let now=1_700_000_000_000;
  Date.now=()=>now;
  try{await run(()=>{now+=60_000;});}finally{Date.now=real;}
};

test('deleting one slot removes only it, backups and thumbnail included',async()=>{
  await atTimes(async tick=>{
    const adapter=memoryAdapter();
    const slots=new SaveSlots(new SaveStore(adapter),'base');
    await slots.open(syncStorage());
    await slots.write(1,'auto',game(4),card(4),{manual:false});tick();
    await slots.write(0,'auto',game(12),card(12),{manual:false});tick();
    await slots.write(0,'manual1',game(10),card(10),{manual:true});tick();
    await slots.write(0,'manual1',game(11),card(11),{manual:true});tick();
    await slots.write(0,'manual2',game(9),card(9),{manual:true});
    assert.equal(slots.lastPlayed()?.kind,'manual2','last written is last played');
    const key='base:island:0:manual1';
    assert.ok(adapter.data.has(key+':backup1'),'invisible copy exists before deleting');
    adapter.data.set(key+':corrupt:123','{quebrado');
    await slots.deleteSlot(0,'manual1');
    for(const gone of [key,key+':backup1',key+':backup2',key+':thumb',
      key+':thumb:backup1',key+':corrupt:123'])
      assert.equal(adapter.data.has(gone),false,gone+' deleted');
    const island=slots.islands()[0];
    assert.equal(island.slots[1],undefined,'the slot card is empty again');
    assert.equal(island.slots[0]?.day,12,'the autosave stayed');
    assert.equal(island.slots[2]?.day,9,'the other manual stayed');
    assert.equal(slots.islands()[1].slots[0]?.day,4,'the other island stayed');
    assert.equal(await slots.read(0,'manual1'),undefined,'nothing resurrects on read');
    /* Deleting the autosave slot alone is allowed too, manuals remain. */
    await slots.deleteSlot(0,'auto');
    assert.equal(slots.islands()[0].slots[0],undefined);
    assert.equal(slots.islands()[0].empty,false,'manual 2 keeps the island occupied');
  });
});

test('deleting the last partida moves Continuar to the newest save left',async()=>{
  await atTimes(async tick=>{
    const adapter=memoryAdapter();
    const slots=new SaveSlots(new SaveStore(adapter),'base');
    await slots.open(syncStorage());
    await slots.setIslandName(1,'Ilha Vizinha');
    await slots.write(1,'auto',game(4),card(4),{manual:false});tick();
    await slots.write(0,'auto',game(12),card(12),{manual:false});tick();
    await slots.write(0,'manual1',game(13),card(13),{manual:true});
    assert.equal(slots.lastPlayed()?.island,0);
    assert.equal(slots.islands()[0].lastPlayed,true,'badge on the last partida');
    await slots.deleteSlot(0,'manual1');
    assert.equal(slots.lastPlayed()?.kind,'auto','Continuar falls to the autosave left');
    assert.equal(slots.lastPlayed()?.island,0);
    await slots.deleteIsland(0);
    assert.equal(slots.lastPlayed()?.island,1,'Continuar passes to the other island');
    assert.equal(slots.lastPlayed()?.name,'Ilha Vizinha');
    assert.equal(slots.islands()[1].lastPlayed,true,'the badge moved with it');
    assert.equal(slots.islands()[0].lastPlayed,false,'no badge left on the freed square');
    await slots.deleteIsland(1);
    assert.equal(slots.lastPlayed(),undefined,'nothing left: Continuar goes away');
    assert.equal(slots.hasSave(),false);
    assert.equal(slots.freeIsland(),0,'every square is free again');
    /* And it stays deleted across a reopen: no backup resurrects it. */
    const reopened=new SaveSlots(new SaveStore(adapter),'base');
    await reopened.open(syncStorage());
    assert.equal(reopened.hasSave(),false);
    assert.equal(reopened.lastPlayed(),undefined);
  });
});

test('deleting a whole island frees the square and resets name and play time',async()=>{
  const adapter=memoryAdapter();
  const slots=new SaveSlots(new SaveStore(adapter),'base');
  await slots.open(syncStorage());
  await slots.setIslandName(2,'Ilha das Patinhas');
  await slots.write(2,'auto',game(6),card(6),{manual:false});
  await slots.write(2,'manual1',game(5),card(5),{manual:true});
  await slots.write(2,'manual2',game(4),card(4),{manual:true});
  await slots.write(0,'auto',game(2),card(2),{manual:false});
  await slots.deleteIsland(2);
  const island=slots.islands()[2];
  assert.equal(island.empty,true,'the square is free for Novo jogo');
  assert.equal(island.name,'Ilha 3','the deleted name does not ride the next partida');
  assert.equal(slots.playMs(2),0,'play time reset');
  assert.deepEqual([...adapter.data.keys()].filter(k=>k.includes(':island:2:')),[],
    'every key of the island is gone, backups included');
  assert.equal(slots.islands()[0].slots[0]?.day,2,'the other island is intact');
  assert.equal(await slots.setIslandName(2,'Nova Ilha'),'Nova Ilha',
    'the freed square can be named and started again');
});

test('a deleted migrated partida does not resurrect from the legacy keys',async()=>{
  const storage=syncStorage({'freedom:studio:game:v1':JSON.stringify(game(7)),
    'freedom:studio:game:v1:thumb':'data:image/webp;base64,velha'});
  const adapter=memoryAdapter();
  const slots=new SaveSlots(new SaveStore(adapter),'freedom:studio:game:v1');
  await slots.open(storage);
  assert.equal(slots.hasSave(),true);
  await slots.deleteIsland(0);
  assert.equal(slots.hasSave(),false);
  const reopened=new SaveSlots(new SaveStore(adapter),'freedom:studio:game:v1');
  await reopened.open(storage);
  assert.equal(reopened.hasSave(),false,'the legacy save stayed retired');
  assert.equal(reopened.islands()[0].empty,true);
});

test('a failed deletion throws and the cards keep showing the save',async()=>{
  const adapter=memoryAdapter();
  const slots=new SaveSlots(new SaveStore(adapter),'base');
  await slots.open(syncStorage());
  await slots.write(0,'auto',game(8),card(8),{manual:false});
  const failing={...adapter,remove:async()=>{throw Error('IndexedDB falhou.');}};
  const blocked=new SaveSlots(new SaveStore(failing),'base');
  await blocked.open(syncStorage());
  await assert.rejects(blocked.deleteIsland(0),/IndexedDB falhou/);
  assert.equal(blocked.islands()[0].empty,false,'not pretending it was deleted');
  assert.equal(blocked.lastPlayed()?.day,8,'Continuar still points at it');
  assert.equal(JSON.parse((await blocked.read(0,'auto'))!).world.day,8,
    'the save itself is intact');
});

test('the title screens offer the trash, mid-partida screens never do',()=>{
  const screen=readFileSync(new URL('../packages/studio/save-screen.ts',import.meta.url),'utf8');
  const strings=readFileSync(new URL('../packages/core/strings.ts',import.meta.url),'utf8');
  const css=readFileSync(new URL('../packages/studio/save-screen.css',import.meta.url),'utf8');
  const sim=readFileSync(new URL('../packages/studio/sim-view.ts',import.meta.url),'utf8');
  assert.match(screen,/canDelete=\(\)=>!host\.inGame&&mode!=='save'/,
    'delete only from the title Carregar/Novo jogo');
  assert.match(screen,/icon\('trash',18\)/,'icon only, no explanatory text');
  for(const text of ['Apagar ilha','Apagar ${slotLabel(kind)}?','Isso não tem volta.',
    'Não foi possível apagar. Tente de novo.'])
    assert.ok((screen+strings).includes(text),text);
  assert.match(screen,/confirm:tx\('salvar\.apagar_ilha'\),danger:true/,'island delete confirms harder (rótulo no catálogo do motor)');
  assert.match(screen,/confirm:tx\('salvar\.apagar'\),danger:true/,'slot delete confirms too (rótulo no catálogo do motor)');
  assert.match(screen,/className:'save-error',role:'alert'/,'failure is visible in the window');
  assert.match(css,/\.save-danger\{background:#c0392b/,'Apagar is red, Cancelar is not');
  assert.match(css,/button\.save-delete/,'discreet trash styling');
  assert.match(sim,/else refreshTitleSaves\(\);/,
    'closing back to the title refreshes Continuar after a deletion');
});
