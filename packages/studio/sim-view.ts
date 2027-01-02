/** "Testar jogo": play with the keyboard, watch characters work, and optionally give orders. */
import {watchPaint} from './paint-watch.ts';
import {digest} from '../core/digest.ts';
import {perf,perfRead} from '../core/perf.ts';
import type {MapPlace} from '../runtime-phaser/map-window.ts';
import {startGlide,jumps,glide,type Glide} from './motion.ts';
import {fogGrid,fogFronts,fogCameraTop,inFog,nearFog} from '../core/fog.ts';
import {createMapCamera,glideZoom,lookAt as camLook,panBy,panNow,zoomAt,ease,mapBox,TILE} from '../runtime-phaser/map-camera.ts';
import {pressStart,pressMove,pressEnd,namedThing,NAME_DELAY_MS,type MapPress} from '../runtime-phaser/map-pointer.ts';
import {createNameTag} from '../runtime-phaser/name-tag.ts';
import {createWorldDraw} from '../runtime-phaser/world-items.ts';
import type {WorldDraw,WorldItem} from '../runtime-phaser/world-items.ts';
import {bandDepth,createMapStage,type MapStage} from '../runtime-phaser/map-stage.ts';
import {captureMark} from '../runtime-phaser/capture-frame.ts';
import {touchGestures,TAP_POINTER} from '../runtime-phaser/touch-gestures.ts';
import {findRecipe} from '../core/builtin-effects.ts';
import {mountHud} from '../runtime-phaser/game-hud.ts';
import {icon as hudIcon} from '../runtime-phaser/ui-kit.ts';
import '../runtime-phaser/game-hud.css';
import {taggedAt,isTagged} from '../core/tags.ts';
import {isTreeProp,actorBehindTree} from '../core/occlusion-fade.ts';
import {propDrawBounds,type PropDef} from '../core/tileset-pack.ts';
import {poseOf} from '../core/characters.ts';
import {dateOf} from '../core/calendar.ts';
import {placeButtons} from '../runtime-phaser/gathering-ui.ts';
import {icon} from '../runtime-phaser/ui-kit.ts';
import {GATHER_KINDS,gatherKind,around} from '../core/gather.ts';
import type {CookBook,OrderOption} from '../runtime-phaser/game-hud.ts';
import {createCursors} from '../runtime-phaser/cursors.ts';
import {createPadCursor} from '../runtime-phaser/pad-cursor.ts';
import {playMusic,stopMusic,updateEventMusic,stopEventMusic,setMusicEnabled,type MusicTrack} from './game-music.ts';
import {rumble} from '../runtime-phaser/rumble.ts';
import {TASTE_REACTION} from '../core/social.ts';
import {PURSE_LABELS} from '../core/pockets.ts';
import {isWater} from '../core/fishing.ts';
import {fishArt,fishDisplay} from '../core/fish-sprite.ts';
import {createFishingFx} from './fishing-fx.ts';
import {dressFires,dressRegrow,propArt,rodArt} from './camp-art.ts';
import {interactionsOf,mixItems,potItems} from '../core/pot.ts';
import {Game,TICK_MS} from '../core/game.ts';
import {DevLog,autosaveAllowed,ticksForHours,parsePartida} from '../core/dev-mode.ts';
import type {GameEvent,GameSave} from '../core/game.ts';
import {TRADES,levelOfTrade} from '../core/training.ts';
import {sellsFrom} from '../core/storage.ts';
import {key} from '../core/model.ts';
import type {Goal} from '../core/milestones.ts';
import type {Point} from '../core/model.ts';
import {history,entityIds} from './store.ts';
import {runtimeWiring} from '../runtime-phaser/module-wiring.ts';
import {EventRunner} from '../core/events.ts';
import {h,iconButton,select} from './dom.ts';
import {createCollectFx} from './collect-fx.ts';
import {createGrowthFx} from './growth-fx.ts';
import {createBoltFx} from './storm-fx.ts';
import {chime} from '../runtime-phaser/training-view.ts';
import {createNeedFx} from './need-fx.ts';
import {createHeadLayer,type Head,type HeadBubble} from '../runtime-phaser/head-layer.ts';
import {pickBubble,type Bubble} from '../core/head-stack.ts';
import {createGameSfx} from './game-sfx.ts';
import type {PropFx} from './canvas.ts';
import {drawScene,cellAt,warmScene,imageOf,occlusionFadeBusy,groundPendingBusy} from './canvas.ts';
import {siteProgress,sitePhase} from '../runtime-phaser/construction-layout.ts';
import {shoreTideKey,setTideHour} from '../core/wet-sand.ts';
import {afloatVisible} from '../core/float-bob.ts';
import {applyProgression,discoveryLine} from '../core/progression-profile.ts';
import {prepareProgression,progressionOf,progressionReady} from '../runtime-phaser/progression-loader.ts';
import {setMediaGame,mediaUrl} from '../runtime-phaser/game-media.ts';
import {iconNode,iconVersion,leadingIcon,loadProjectIcons} from '../runtime-phaser/icon-resolver.ts';
import {yardPicture,artVersion,hasArt} from '../runtime-phaser/house-art.ts';
import {newHouse,placeProblem,HOUSE_GROUND,HOUSE_PATH,DOOR_X,fireplaces,CHIMNEY_MOUTH} from '../core/houses.ts';
import {doorMotion} from '../runtime-phaser/door-motion.ts';
import {playEvent,eventRunning,resetEventState,cancelEvent,stage,eventRunner,restoreEventState,previewMessages} from './preview.ts';
import {previewPort} from './preview-port.ts';
import {movementPort} from '../core/event-movement.ts';
import {worldPort,emotes,animationPose,actorSpriteMotion} from '../core/event-world.ts';
import type {ActorAnimation} from '../core/event-world.ts';
import {Parallels} from '../core/parallel.ts';
import {farmMapPlaces} from '../core/map-places.ts';
import {screenEffects} from '../runtime-phaser/extensions.ts';
import {startStorm} from './weather-fx.ts';
import {createMistTrail} from './mist-fx.ts';
import {sfx} from './sfx.ts';
import {introFrame,INTRO} from './intro.ts';
import {showLoading,preload,settle} from './preload.ts';
import {transitionLock} from '../runtime-phaser/transition-lock.ts';
import {mountNotifications,type Notifications} from '../runtime-phaser/notifications.ts';
import {NotificationCenter,type GameNotification} from '../core/notifications.ts';
import {ARRIVAL} from '../core/visit.ts';
import {mountTitle} from './title-screen.ts';
import {openSaveStore,memoryAdapter,SaveStore} from './save-store.ts';
import {SaveSlots,AutosaveScheduler,dayHour,type SlotKind} from './save-slots.ts';
import {mountSaveScreen,mountSaveToast,confirmDialog,type CurrentIsland} from './save-screen.ts';
import {settingsWindow} from '../runtime-phaser/game-menus.ts';
import {keysWindow} from '../runtime-phaser/keys-window.ts';
import {stashRunLog,downloadRunLog,runLogKey} from '../runtime-phaser/run-log-export.ts';
import {InspectRegistry} from '../core/inspect.ts';
import {seededRandom} from '../core/rng.ts';
import {createVisitScene,type VisitShow} from './visit-scene.ts';
import {visitorAt,VISITOR_DIALOGUE_PATH,visitorDialoguesSchema,visitLine,type VisitorDialogues} from '../core/visit.ts';
import {skyColor,isNight,rainbowAfterRain,dewLevel,meteorAmbient,heatSunHour} from '../core/weather.ts';
import {sunShadow,lightGrade,lampLevel,fireflyLevel,heldLampStrength,cloudShade} from '../core/lighting.ts';
import {windAnswer,windRulesOf} from '../core/wind.ts';
import {bioluminescenceLevel,crystalLook,lakeMistLevel,seaRulesOf,surfTarget,setSeaLook} from '../core/sea.ts';
import {crackLevel,groundRulesOf,setGroundLook,wetGroundLevel} from '../core/ground.ts';
import {activeVisual,visualLook,visualShadow,visualWet} from '../core/visual-lab.ts';
import {reliefOf,reliefPlan} from '../core/relief.ts';
import {createTalkFx} from './talk-fx.ts';
import {createParticles,natureSpeedFactor,rainSpeedFactor,NEST_SIZE,type FallItem} from './particles.ts';
import {createAmbience,AMBIENCE_LOOPS} from './ambience.ts';
import {nightAmount,soundscape} from '../core/soundscape.ts';
import {waterfallBase,waterfallLevel} from '../core/waterfall.ts';
import {systemsOn} from './systems-view.ts';
import {controlsOf} from '../core/input.ts';
import {musicForMap,musicForMeteors,musicForTitle,projectSettings} from '../core/model.ts';
import {uiOf} from '../core/ui.ts';
import {translatorFor} from '../core/localization-screen.ts';
import {activeLanguage} from '../core/localization-screen.ts';
import {setEngineTexts} from '../core/strings.ts';
import {renderScreen} from '../runtime-phaser/ui.ts';
import type {ButtonAction} from '../runtime-phaser/ui.ts';
import {Input,dialogInput} from '../runtime-phaser/input.ts';
import {playerPrefs} from '../runtime-phaser/prefs.ts';
import {frameDeadline,renderPixelRatio} from '../core/player-prefs.ts';
import {defaultUi} from '../core/ui.ts';
import type {App} from './main.ts';
let SAVE='freedom:studio:game:v1';
/** The opening scene while it plays; survives the redraws of the screen. */
let intro:{ms:number;camp:boolean}|undefined,stopIntroRain:((now?:boolean)=>void)|undefined;
let game:Game|null=null,built='',selected='',target='',timer=0,speed=300,priority=50,repeat=1,paused=false,timePaused=false,menuPaused=false
/* Modo de teste (fase 3 do plano "FreeDOM pronta para IA"): ?seed=N usa um sorteio com semente
   (o mesmo mundo a cada partida) e ?teste=1 tira o relógio do comando do jogo — o tempo só
   anda quando o teste pede (window.freedomTest.step). Sem os parâmetros, nada muda. */
const pageParams=new URLSearchParams(typeof location==='undefined'?'':location.search)
const seededRandomSource=pageParams.get('seed')!==null?seededRandom(Number(pageParams.get('seed'))):undefined
const random=seededRandomSource??Math.random
const testMode=pageParams.get('teste')==='1';
let pending='';
const log:string[]=[];
let input:Input|null=null,frame=0;
let parallels:Parallels|undefined,overlays:ReturnType<typeof screenEffects>|undefined,stopStorm:(()=>void)|undefined;
export const requestEvent=(id:string)=>{pending=id;};
/** Pause from outside the simulation (the button beside PARAR): freezes without leaving the test. */
let hud:ReturnType<typeof mountHud>|undefined;
let notices:Notifications|undefined;
let applyPause:((value:boolean)=>void)|undefined;
let listeners:AbortController|undefined;
/** A starting game waits behind the loading screen: opening scene, clock, storm and
 *  sounds only begin once assets are decoded and the first frames are warm. */
let booting=false,bootAgain=false,bootToken=0,bootDone:Promise<void>|undefined,bootScreen:ReturnType<typeof showLoading>|undefined;
/* The title screen holds a starting game paused behind its little island;
   choosing Continuar loads the save without showing it again. */
let skipTitle=false,titleShowing=false,titleScreen:ReturnType<typeof mountTitle>|undefined;
/* The three islands and their slots (save-slots.ts), opened once per save
   base behind the loading screen and kept across remounts, so loading a
   partida never re-reads or re-migrates anything. */
let slotsCache:{base:string;slots:SaveSlots;ready:Promise<SaveSlots>}|undefined;
let activeIsland=0,basePlayMs=0;
let saveScreen:ReturnType<typeof mountSaveScreen>|undefined;
let saveToast:ReturnType<typeof mountSaveToast>|undefined;
let autosave:AutosaveScheduler|undefined;
const ensureSlots=()=>{
  if(slotsCache?.base===SAVE)return slotsCache;
  const base=SAVE;
  const ready=(async()=>{
    let slots:SaveSlots;
    try{
      let storage:Storage|undefined;
      try{storage=localStorage;}catch{/* browser denies localStorage */}
      slots=new SaveSlots(await openSaveStore(storage),base);
      if(slots.kind==='memory')throw Error('Armazenamento indisponível.');
      await slots.open(storage);
    }catch{
      /* IndexedDB and localStorage both refused: the game still plays and
         saves for the session, it just cannot keep them. */
      slots=new SaveSlots(new SaveStore(memoryAdapter()),base);
      await slots.open();
    }
    if(SAVE===base){activeIsland=slots.lastIsland;basePlayMs=slots.playMs(activeIsland);}
    return slots;
  })();
  /* The placeholder is replaced by the opened slots; readers always await
     `ready`, so nobody sees the empty one. */
  slotsCache={base,slots:undefined as unknown as SaveSlots,ready};
  void ready.then(slots=>{if(slotsCache?.base===base)slotsCache.slots=slots;});
  return slotsCache;
};
export const whenBooted=()=>bootDone??Promise.resolve();
export const isPaused=()=>paused;
export function setPaused(value:boolean){timePaused=value;paused=timePaused||menuPaused;applyPause?.(paused);}
export function stopSimulation(){saveScreen?.dispose();saveScreen=undefined;saveToast?.dispose();saveToast=undefined;autosave?.dispose();autosave=undefined;titleScreen?.dispose();titleScreen=undefined;titleShowing=false;bootToken++;booting=false;bootScreen?.hide(true);bootScreen=undefined;stopIntroRain?.(true);stopIntroRain=undefined;listeners?.abort();listeners=undefined;clearInterval(timer);timer=0;cancelAnimationFrame(frame);frame=0;input?.dispose();input=null;stage.head=stage.actions=stage.finish=undefined;parallels?.stop();parallels=undefined;overlays?.dispose();overlays=undefined;stopStorm?.();stopStorm=undefined;applyPause=undefined;hud?.dispose();hud=undefined;notices?.dispose();notices=undefined;stopMusic();stopEventMusic();}
export function simView(app:App):Node[]{
  stopSimulation();
  SAVE=app.player?'freedom:play:'+history.current.project.id:'freedom:studio:game:v1';
  const source=history.current,id=source.project.id;
 // Módulos ligados neste projeto: o que está desligado não toca nem é criado.
 const wiring=runtimeWiring(source.modules);setMusicEnabled(wiring.audio);
  if(!progressionReady(id)){
    const waiting=h('div',{className:'panel'},'Preparando a ilha…');
    void prepareProgression(id).then(()=>{if(waiting.isConnected)app.render();}).catch(error=>{waiting.textContent=String(error);app.message(error);});
    return [waiting];
  }
  const progression=progressionOf(id);
  const doc=progression?{...source,project:applyProgression(source.project,progression)}:source,signature=JSON.stringify([doc.project,doc.rules]);
  setMediaGame(doc.project.id);
  /* The project's icon catalogue and embedded pictures, for every surface that
     draws a token. Idempotent: a remount of the same project does not reload. */
  void loadProjectIcons(doc.project);
  const visits=createVisitScene();
  /* Central notifications: producers enqueue here from the first frame;
     the presentation mounts with the viewport and holds everything while
     a cutscene, fade, dialogue, title or menu owns the screen. */
  const noticeCenter=new NotificationCenter();
  const notify=(notice:GameNotification)=>{noticeCenter.enqueue(notice);notices?.update();};
  let noticePauseWas=false;
  /* What the notification watcher saw last time and when: declared before `fresh`
     because a new game resets it (it used to be declared far below and the page threw
     "Cannot access 'noticeWatch' before initialization" on the very first frame). */
  let noticeWatch:{builds:Set<string>;offers:Set<string>;weather:string;heat:boolean;meteors:boolean;
    bonds:Map<string,number>;houses:number;bench:boolean;rareWater:string}|undefined;
  let noticeWatchAt=0;
  let visitDialog=false,visitCelebration:{id:string;name:string;ms:number}|undefined;
  // Optional data, fetched only for a game with visitors; never blocks opening the game.
  const visitorTexts:Promise<VisitorDialogues>=doc.project.settings?.visitors?fetch(mediaUrl(VISITOR_DIALOGUE_PATH)).then(async r=>r.ok?visitorDialoguesSchema.parse(await r.json()):{}).catch(()=>({})):Promise.resolve({});
  let visitLines:VisitorDialogues={};void visitorTexts.then(lines=>{visitLines=lines;});
  const fresh=()=>{visits.reset();noticeCenter.reset();noticeWatch=undefined;game=new Game(doc.project,doc.rules,undefined,random);built=signature;log.length=0;selected=game.playerId;resetEventState();intro=doc.project.settings?.start?.intro?{ms:0,camp:false}:undefined;};
  const again=bootAgain;bootAgain=false;
  const starting=signature!==built||!game||again;
  let titleUp=starting&&!skipTitle&&doc.project.settings?.title?.enabled!==false;skipTitle=false;
  titleShowing=titleUp;if(titleUp){menuPaused=true;paused=true;}
  if(signature!==built||!game){try{game=null;fresh();}catch(e){app.message(e);return [h('div',{className:'panel'},h('p',{},'O teste não pôde começar.'),iconButton('back','Voltar ao mapa',()=>app.go('scene'),{},true))];}}
  /* The loading screen is the barrier of a starting game. The player already shows
     its own on the first mount and waits on whenBooted(); a restart or a loaded save
     shows this one. Assets start fetching now, while the screen mounts. */
  booting=starting;
  const token=++bootToken;
  /* Before the title the loading is simplified — white, logo pulsing in a
     corner, no tip; the boat with its tips is for starting, continuing,
     loading a save and skipping the story, once the player has chosen.
     Restarting returns to the title, so it passes the white again. */
  if(starting&&(!app.player||again))bootScreen=showLoading(doc.project,{simple:titleUp});
  const preloaded=starting?preload(doc.project,[doc.project,doc.rules,doc.recipes],bootScreen?.step??(()=>{})):undefined;
  // The opening scene has only the storm: the music comes in once the camp has faded in.
  const music=()=>playMusic(titleUp?musicForTitle(doc.project,game!.mapId):intro&&intro.ms<INTRO.clear?undefined:musicForMap(doc.project,game!.mapId));
  if(!booting)music();
  /* `canvas` is the box of the whole map (camera, pointer, anchors); `surface` only paints the part on screen. */
  const canvas=h('div',{className:'world'}),surface=h('canvas'),floor=h('canvas',{className:'ground'}),night=h('canvas',{className:'night'}),above=h('canvas',{className:'above'}),air=h('canvas',{className:'air'}),tip=h('div',{className:'order-tip',hidden:true}),info=h('div'),logList=h('ul',{className:'log'});
  const orders=systemsOn().includes('orders'),names=()=>new Map(game!.characters().map(c=>[c.id,c.name]));
  game!.variables=()=>eventRunner().read();
  const effects=overlays=screenEffects(()=>canvas),hops=new Map<string,number>();
  let actionEffect:(id:string,owner:string)=>Promise<void>=async()=>{};
  const sleep=(ms:number,signal?:AbortSignal)=>new Promise<void>((resolve,reject)=>{
    signal?.throwIfAborted();
    let left=ms,before=performance.now(),t=0;
    const stop=()=>{clearTimeout(t);reject(signal!.reason);};
    const tick=()=>{const now=performance.now();if(!paused)left-=now-before;before=now;
      if(left>0)t=window.setTimeout(tick,Math.min(50,Math.max(1,left)));else{signal?.removeEventListener('abort',stop);resolve();}};
    t=window.setTimeout(tick,Math.min(50,ms));
    signal?.addEventListener('abort',stop,{once:true});
  });
  const movement=(parallel:boolean)=>movementPort(game!,{parallel,sleep,changed:(id,jump)=>{if(jump)hops.set(id,performance.now()+340);else update();}});
  const world=(parallel:boolean)=>worldPort(game!,{parallel,changed:()=>update()});
  const poses=new Map<string,{name:ActorAnimation;start:number;ms:number}>();
  /** Emotes asked by events and who is startled: both show in the pile over the head. */
  const acting=new Map<string,{text:string}>(),scared=new Map<string,number>(),alarm=(id:string)=>scared.set(id,performance.now()+900);
  let saveRequested=false;
  /* Modo DEV session state: never in the save. Autosave starts paused in
   * DEV; the panel's switch is the only way back on. */
  const devLog=new DevLog(),devErrors:string[]=[];
  const devOverlays:Record<string,boolean>={};
  let devInspector='',devAllowAutosave=false,devFps=0,devFrames=0,devFpsAt=0;
  let devSnapshot:string|undefined,devSpeedLabel='normal',devAdvancing=false;
  /* Saves: three islands, each with a protected autosave and two manual
     slots, over IndexedDB with two invisible backups (docs/SAVE.md). The
     store opens behind the loading screen; the legacy single save
     migrates into Island 1/autosave there. */
  const slotsReady=ensureSlots().ready;
  let activePlayMs=0;
  let captureThumb:()=>Promise<string|undefined>=async()=>undefined;
  let saveParent:HTMLElement|undefined;
  const residentCount=()=>game!.characters()
    .filter(c=>!c.hidden&&(game!.observer||c.id!==game!.playerId)).length;
  const thumbnail=()=>Promise.race([captureThumb().catch(()=>undefined),new Promise<undefined>(done=>setTimeout(done,750))]);
  const currentCard=async():Promise<CurrentIsland&{thumb?:string}>=>{
    const slots=await slotsReady;
    return {island:activeIsland,name:slots.islandName(activeIsland),day:game!.day,
      hour:game!.hour,residents:residentCount(),playMs:basePlayMs+activePlayMs,
      thumb:await thumbnail()};
  };
  let writing:Promise<boolean>|undefined,loading=false,opening=false;
  const writeSlot=async(kind:SlotKind,manual:boolean):Promise<boolean>=>{
    // A load waits for the previous write; a manual save waits for autosave.
    if(writing)await writing;
    if(titleShowing||!game||loading||token!==bootToken)return false;
    const g=game,island=activeIsland;
    const task=(async()=>{
      try{
        const slots=await slotsReady;
        if(slots.kind==='memory')throw Error('Não foi possível acessar o armazenamento do navegador.');
        if(token!==bootToken||game!==g)return false;
        const card={day:g.day,hour:g.hour,residents:residentCount(),playMs:basePlayMs+activePlayMs};
        const snapshot=g.save(eventRunner().snapshot());
        const thumb=await thumbnail();
        await slots.write(island,kind,snapshot,{...card,thumb},{manual});
        stashRunLog(g);
        if(token===bootToken&&game===g){
          activePlayMs=Math.max(0,basePlayMs+activePlayMs-card.playMs);
          basePlayMs=card.playMs;
        }
        return true;
      }catch(e){if(token===bootToken)app.message(e);return false;}
    })();
    writing=task;
    try{return await task;}finally{if(writing===task)writing=undefined;}
  };
  /* The autosave table: five active minutes, new day, night skipped, new
     resident, region/island unlocked, travel, important milestone —
     never a buy or a collect, never mid-dialogue/cutscene, only with
     changes, near events coalesced (save-slots.ts). */
  const consistentMoment=()=>autosaveAllowed(playerPrefs().devMode,devAllowAutosave)
    &&!titleShowing&&!booting&&!intro&&!eventRunning()
    &&!visits.show&&!visitDialog&&!visitCelebration&&!fogScene&&!skipping&&!menuPaused&&!saveScreen&&!loading&&!opening&&!document.querySelector('dialog[open]');
  autosave=new AutosaveScheduler(()=>writeSlot('auto',false),consistentMoment);
  autosave.onState=state=>saveToast?.show(state);
  const scheduler=autosave;
  const loadSlot=async(island:number,kind:SlotKind)=>{
    if(loading)return;
    loading=true;
    try{
      if(writing)await writing;
      const slots=await slotsReady,raw=await slots.read(island,kind);
      if(!raw)throw Error('Nenhum save.');
      const saved=JSON.parse(raw) as GameSave;
      // Construct and validate before replacing the game or dismissing the title.
      const next=new Game(doc.project,doc.rules,saved,random);
      if(token!==bootToken)return;
      try{await slots.markPlayed(island,kind);}catch(e){app.message(e);}
      if(token!==bootToken)return;
      saveScreen?.dispose();saveScreen=undefined;
      if(titleUp){await titleScreen?.leave();if(token!==bootToken)return;}
      activeIsland=island;
      basePlayMs=slots.islands()[island].slots.find(s=>s?.kind===kind)?.playMs??slots.playMs(island);
      activePlayMs=0;
      game=next;restoreEventState(saved.events);selected=next.playerId;target='';
      intro=undefined;visits.reset();noticeCenter.reset();noticeWatch=undefined;skipTitle=true;bootAgain=true;
      // Neither the title nor the pause menu is part of the persisted game.
      titleUp=false;titleShowing=false;titleScreen=undefined;
      menuPaused=false;timePaused=false;paused=false;
      scheduler.settled();
      app.render();app.message('Partida carregada.');
    }catch(e){if(token===bootToken)saveToast?.show('open-error');app.message(e);}
    finally{loading=false;}
  };
  const loopRef:{start?:()=>void;openPause?:()=>void}={};
  /* Continuar/Carregar on the title follow the saves as they are now:
     first when they finish opening, and again when a save screen opened
     from the title closes, so a save deleted there moves Continuar to
     the newest left (or removes it) instead of leaving a stale label. */
  const refreshTitleSaves=()=>{
    void slotsReady.then(slots=>{
      if(token!==bootToken)return;
      const last=slots.lastPlayed();
      titleScreen?.update({hasSave:slots.hasSave(),
        continueSub:last?last.name+' · '+dayHour(last.day,last.hour):undefined});
    });
  };
  const closeSaveScreen=(back:'pause'|'game'|'title')=>{
    saveScreen?.dispose();saveScreen=undefined;
    if(back==='pause'){menuPaused=true;paused=true;loopRef.start?.();
      if(hud)hud.show('pause');else loopRef.openPause?.();}
    else if(back==='game'){menuPaused=false;paused=timePaused;loopRef.start?.();}
    else refreshTitleSaves();
  };
  const startWithLoadingRef:{current?:()=>Promise<void>}={};
  /* Opening a save screen never dies in silence: the toast answers the
     click at once ("Abrindo…", over the title too), the wait has a
     deadline, and a failure shows over the screen the player is on —
     not only in app.message, which the title covers. An attempt that
     times out is abandoned: `opening` frees for a new click and the
     late answer mounts nothing, so two screens never stack. */
  let openingAttempt=0;
  const openSaveScreen=async(mode:'load'|'save'|'new',back:'pause'|'game'|'title')=>{
    if(!saveParent){app.message(new Error('Não foi possível abrir.'));return;}
    if(opening){saveToast?.show('opening');return;}
    if(loading){saveToast?.show('open-error');return;}
    opening=true;
    const attempt=++openingAttempt;
    saveToast?.show('opening');
    if(back!=='title'){menuPaused=true;paused=true;loopRef.start?.();}
    try{
    const prepare=(async()=>{
      const slots=await slotsReady;
      const current=mode==='save'?await currentCard():undefined;
      return {slots,current};
    })();
    const {slots,current}=await Promise.race([prepare,
      new Promise<never>((_,fail)=>setTimeout(
        ()=>fail(Error('Os saves demoraram para abrir.')),12_000))]);
    if(token!==bootToken||attempt!==openingAttempt)return;
    saveScreen?.dispose();
    saveScreen=mountSaveScreen(saveParent,{slots,mode,current,
      inGame:back!=='title',hasUnsavedChanges:()=>scheduler.hasUnsavedChanges,
      onLoad:(island,kind)=>{void loadSlot(island,kind);},
      onSaveManual:async kind=>{
        const ok=await writeSlot(kind,true);
        if(ok){scheduler.settled();saveToast?.show('manual');}
        else saveToast?.show('error');
        return ok;},
      onNewIsland:(island,name)=>{void newIsland(island,name,back);},
      onClose:()=>{if(!loading&&!writing)closeSaveScreen(back);}});
    saveToast?.hide();
    }catch(e){
      if(token!==bootToken)return;
      saveToast?.show('open-error');
      app.message(e);closeSaveScreen(back);
    }
    finally{if(attempt===openingAttempt)opening=false;}
  };
  const newIsland=async(island:number,name:string,back:'pause'|'game'|'title')=>{
    const slots=await slotsReady;
    if(!slots.islands()[island].empty){saveToast?.show('error');return;}
    /* The square and the name were chosen on the Novo jogo screen; only
       discarding unsaved changes of the partida in progress still asks. */
    if(back!=='title'&&scheduler.hasUnsavedChanges){
      const ok=await confirmDialog(saveParent!,{title:'Nova ilha',
        text:'Mudanças ainda não salvas da partida atual serão descartadas.',
        confirm:'Criar'});
      if(!ok)return;
    }
    try{await slots.setIslandName(island,name);}
    catch(e){saveToast?.show('error');app.message(e);return;}
    saveScreen?.dispose();saveScreen=undefined;
    activeIsland=island;basePlayMs=0;activePlayMs=0;scheduler.settled();
    if(back==='title'){sfx('start');void startWithLoadingRef.current?.();}
    else{fresh();skipTitle=true;bootAgain=true;menuPaused=false;timePaused=false;paused=false;app.render();}
  };
  const saveNow=()=>{if(!titleShowing)void openSaveScreen('save',hud?.covering()?'pause':'game');};
  const loadSave=()=>{void openSaveScreen('load',hud?.covering()?'pause':'game');};
  stage.actions={...movement(false),...world(false),showNotification:notice=>notify(notice),
    emote:async(who,emote,ms,signal)=>{game!.actorCell(who);const shown={text:emotes[emote]};acting.set(who,shown);try{await sleep(ms,signal);}finally{if(acting.get(who)===shown)acting.delete(who);}},
    animateActor:async(who,name,ms,signal)=>{game!.actorCell(who);poses.set(who,{name,start:performance.now(),ms});try{await sleep(ms,signal);}finally{poses.delete(who);}},
    showImage:async(id,source,position,width)=>effects.image(id,source,position,width),clearImage:async id=>effects.clearImage(id),
    saveGame:async()=>{saveRequested=true;},
    transferPlayer:async(sceneId,x,y)=>{
      if(sceneId!==game!.mapId){game!.travelTo(sceneId,{x,y});scheduler.notify('travel');}
      else await movement(false).teleportActor(game!.playerId,x,y);
      update();
    },
    setCutscene:async on=>effects.cutscene(on),runExtension:(name,params,signal)=>effects.run(name,params,signal),clearExtensions:async()=>effects.clear(),
    // Cutscene camera: look at a resident (gliding), follow one, or come back to normal.
    focusCamera:async(entityId,zoom)=>{const g=game!,who=g.characters().find(c=>c.id===entityId),view=seeing();if(!who||!view||!cam.placed)return;eventCam={x:who.x+.5,y:who.y+.5,zoom};camFollow='';cam.tzoom=Math.min(TILE.max,TILE.start*zoom);camLook(cam,view,g.map,who.x+.5,who.y+.5);},
    resetCamera:async()=>{eventCam=undefined;camFollow='';const view=seeing(),g=game!;if(!view||!cam.placed)return;const people=g.characters().filter(c=>!c.hidden),at=g.observer&&people.length?{x:people.reduce((n,c)=>n+c.x,0)/people.length,y:people.reduce((n,c)=>n+c.y,0)/people.length}:g.position;cam.tzoom=TILE.start;camLook(cam,view,g.map,at.x+.5,at.y+.5);},
    followCamera:async(entityId,zoom)=>{eventCam=undefined;camFollow=entityId;const view=seeing();if(view&&cam.placed)cam.tzoom=Math.min(TILE.max,TILE.start*zoom);},
    stopCameraFollow:async()=>{camFollow='';},
    /* A real fade over the view, controls dead for its whole duration. */
    fadeCamera:async(direction,ms,color,signal)=>{
      const host=canvas.parentElement;if(!host)return;
      let veil=host.querySelector<HTMLElement>(':scope>.transition-fade');
      if(!veil){veil=document.createElement('div');veil.className='transition-fade';host.append(veil);}
      veil.style.background=color||'#000';
      veil.style.transition='none';
      veil.style.opacity=direction==='out'?'0':'1';
      void veil.offsetWidth;
      veil.style.transition=`opacity ${Math.max(0,ms)}ms ease`;
      veil.style.opacity=direction==='out'?'1':'0';
      await transitionLock.run(()=>new Promise<void>((resolve,reject)=>{
        const done=()=>{clearTimeout(t);signal?.removeEventListener('abort',stop);resolve();};
        const stop=()=>{clearTimeout(t);reject(signal!.reason);};
        const t=window.setTimeout(done,Math.max(0,ms));
        signal?.addEventListener('abort',stop,{once:true});
      })).finally(()=>{if(direction==='in')veil.remove();});
    },
    // Coloured bits over a resident (particles.burst): each colour fires at once, so several steps make confetti.
    burstParticles:async(who,count,color)=>{particles.confetti(who,color,Math.min(28,Math.max(6,Math.round(count))));}};
  stage.finish=()=>effects.cutscene(false);
  actionEffect=async(id,owner)=>{
    const recipe=findRecipe(doc.recipes,id);if(!recipe)return app.message('Efeito não encontrado: '+id);
    const port=previewPort({showDialogue:async()=>{}},()=>{},{...stage.actions,...movement(true),...world(true)});
    try{await new EventRunner().run(recipe,port,entityIds(doc.project),doc.recipes.filter(r=>r!==recipe),{owner});}catch(e){app.message(e);}
  };
  parallels=new Parallels(eventRunner(),async(page,runner)=>{
    const recipe=doc.recipes.find(r=>r.id===page.eventId);if(!recipe)throw Error('Evento não encontrado: '+page.eventId);
    const port=previewPort({showDialogue:async()=>{}},()=>{},{...stage.actions,...movement(true),...world(true)});
    await runner.run(recipe,port,entityIds(doc.project),doc.recipes.filter(r=>r!==recipe),{owner:page.owner,parallel:true});
  },e=>app.message(e));
  // What is on screen glides towards the simulation, so nobody jumps from cell to cell.
  const shown=new Map<string,Glide&{facing:'down'|'up'|'left'|'right';until:number}>();
  /** Who is speaking right now: stands still, facing the player, while the balloon is up. */
  let talking:{id:string;at:number}|undefined;
  /** Footsteps are heard only near the middle of a zoomed-in view. */
  const earshot=(x:number,y:number)=>{
    const g=game!,cx=cam.x-.5,cy=cam.y-.5;
    return Math.max(0,Math.min(1,(cam.zoom-42)/16))*Math.max(0,1-Math.hypot(x-cx,y-cy)/7);
  };
  /** Residents crossing their doors, and those already inside. */
  const doors=new Map<string,{house:string;entering:boolean;start:number}>();
  const doorStep=(id:string,inside:string|undefined)=>{
    let d=doors.get(id);const now=performance.now();
    if(inside&&!d?.entering)doors.set(id,d={house:inside,entering:true,start:now});
    else if(!inside&&d?.entering)doors.set(id,d={house:d.house,entering:false,start:now});
    if(!d)return;
    const m=doorMotion(d.entering,now-d.start);if(m.done&&!d.entering){doors.delete(id);return;}
    return {house:d.house,entering:d.entering,...m};
  };
  const actors=(seconds:number)=>{
    const g=game!,houses=g.houseList(),plan=doc.project.settings?.start?.intro;
    // Before the camp only the newcomer is shown, wherever the scene puts them.
    if(intro&&!intro.camp&&plan){
      const f=introFrame(plan,intro.ms);
      return g.characters().filter(c=>c.id===g.playerId).map(({eating:_e,site:_s,product:_p,inside:_i,...c})=>
        ({...c,x:f.actor.x,y:f.actor.y,facing:f.facing,moving:f.moving,label:'',progress:0,badge:undefined,needs:undefined,heldLight:undefined}));
    }
    const rules=doc.project.settings?.visitors,guest=rules&&g.mapId===doc.project.scene.id?visits.view(rules,g.visitor):undefined;
    const others=g.characters().map(({eating,site,product,inside,...base})=>{
      // Eating shows the food itself; a recipe shows the dish; a building carries its own bar.
      const meal=doc.project.settings?.meal,dish=eating&&meal?.items.includes(eating.item)?propArt(doc.project,meal.plate)?.src:undefined;
      const c={...base,...(eating?{label:'',progress:0}:{}),...(product?{label:'',badge:{icon:itemIcon(product),image:itemView(product).image}}:{}),...(site?{label:'',progress:0}:{}),...(eating?{eating:{progress:eating.progress,icon:itemIcon(eating.item),image:itemView(eating.item).image,plate:dish}}:{})};
      // A carried lantern: gentle pulse, rare fault blink; reduced motion or
      // weather softens both, and the light quality keeps the pool of light
      // without the extra warm halo.
      if(c.heldLight){const prefs=playerPrefs(),held=c.heldLight;
        (c as {heldLight?:unknown}).heldLight={...held,halo:prefs.quality!=='leve',
          strength:held.fade*heldLampStrength(c.id,g.day,g.hour,performance.now(),
            {sun:doc.project.settings?.sky,reduced:!prefs.motion||prefs.weather==='reduced'})};}
      // A hop lifts the drawing for a moment.
      const up=Math.max(0,(hops.get(c.id)??0)-performance.now()),lift=up?Math.sin(up/340*Math.PI)*.45:0;
      const acting=poses.get(c.id),pose=acting&&animationPose(acting.name,Math.min(1,(performance.now()-acting.start)/Math.max(1,acting.ms)));
      // Cooking is done right up against the fire, from whichever side.
      const near=c.workVisual?.motion==='stir'&&c.workTarget?{x:Math.sign(c.workTarget.x-c.x),y:Math.sign(c.workTarget.y-c.y)}:undefined;
      const posed=(x:number,y:number,facing:'down'|'up'|'left'|'right'='down',moving=false)=>({...c,actionMotion:actorSpriteMotion(acting?.name)??c.actionMotion,x:x+(pose?.dx??0),y:y-lift+(pose?.dy??0),angle:pose?.angle,scale:pose?.scale,facing,moving});
      if(c.id===g.playerId&&!g.observer&&!eventRunning()){const p=g.precise;shown.set(c.id,{...startGlide(p.x,p.y,g.mapId),facing:'down',until:0});return posed(p.x,p.y);}
      const door=doorStep(c.id,inside),home=door&&houses.find(h=>h.id===door.house);
      const tent=door&&!home?g.shelterList().find(t=>t.id===door.house):undefined;
      if(door&&tent){
        // Steps up into the flap and fades.
        const x=tent.door.x,y=tent.door.y-door.into*.8;
        shown.set(c.id,{...startGlide(x,y,g.mapId),facing:'down',until:0});
        return {...posed(x,y,door.entering?'up':'down',door.into>0&&door.into<1),label:'',progress:0,badge:undefined,needs:undefined,heldLight:undefined,alpha:door.alpha,hidden:door.entering&&door.done};
      }
      if(door&&home){
        // From the cell outside the door to the middle of the doorway.
        const x=home.x+HOUSE_PATH[0].x+(DOOR_X-HOUSE_PATH[0].x)*Math.min(1,door.into*3),y=home.y+HOUSE_PATH[0].y-door.into*.73;
        // Past the sill only what shows through the opening is drawn (the mask of the door art).
        const clip=y<home.y+2.5?{x:home.x+DOOR_X+11/48,y:home.y+3-62/48,w:27/48,h:62/48}:undefined;
        shown.set(c.id,{...startGlide(x,y,g.mapId),facing:'down',until:0});
        return {...posed(x,y,door.entering?'up':'down',door.into>0&&door.into<1),label:'',progress:0,badge:undefined,needs:undefined,heldLight:undefined,alpha:door.alpha,clip,depth:home.y+HOUSE_PATH[0].y+.01,hidden:door.entering&&door.done};
      }
      let at=shown.get(c.id);
      const speaking=talking?.id===c.id&&performance.now()-talking.at<300;
      const distance=at?Math.hypot(c.x-at.x,c.y-at.y):0;
      if(!at||jumps(at,c.x,c.y,g.mapId)){at={...startGlide(c.x,c.y,g.mapId),facing:'down',until:0};shown.set(c.id,at);}
      else if(!speaking)glide(at,c.x,c.y,seconds,eventRunning()?g.stepMs(c.id):(c.stepMs??g.stepMs(c.id))*speed/300);
      const dx=c.x-at.x,dy=c.y-at.y;
      // Keep the last walking direction between steps; standing, look where the game says.
      const now=performance.now();
      if(speaking){at.until=0;at.facing='down';}
      else if(distance>0.01){at.until=now+150;if(Math.hypot(dx,dy)>0.01)at.facing=Math.abs(dx)>=Math.abs(dy)-.01?(dx>0?'right':'left'):(dy>0?'down':'up');}
      const moving=!speaking&&now<at.until;if(!moving&&c.look&&!speaking)at.facing=c.look;if((c.id===g.attending||speaking)&&!moving)at.facing='down';
      const angling=game!.sim.fishing(c.id);
      if(angling&&!speaking){const dx=angling.water.x-c.x,dy=angling.water.y-c.y;at.facing=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');}
      if(c.workTarget&&!speaking){const dx=c.workTarget.x-c.x,dy=c.workTarget.y-c.y;at.facing=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');}
      // In the shallow sea the water covers the feet.
      const feet={x:Math.round(at.x),y:Math.round(at.y)},wet=g.inShallows(feet);
      const lean=near&&!moving?{x:near.x*.3,y:near.y*(near.y>0?.6:.35)}:{x:0,y:0};
      if(moving&&!paused)sounds.step(c.id,g.surfaceAt({x:Math.round(at.x),y:Math.round(at.y)}),earshot(at.x,at.y));
      const x=at.x+lean.x,y=at.y+lean.y;
      return {...posed(x,y,at.facing,moving),...(wet?{clip:{x:x-2,y:y-3,w:5,h:3.78}}:{})};
    });
    return guest?[...others,{...guest.actor,label:'',progress:0} as unknown as typeof others[number]]:others;
  };
  /** Door frame of each house with someone crossing it. */
  const houseDoors=()=>{const out:Record<string,number>={};for(const d of doors.values()){const m=doorMotion(d.entering,performance.now()-d.start);if(!m.done)out[d.house]=Math.max(out[d.house]??0,m.frame);}return out;};
  /** The ground of the house being decorated; with something in hand, where it fits. */
  const yardZones=()=>{
    const yard=hud?.decorating(),home=yard&&game!.houseList().find(h=>h.id===yard.house);if(!yard||!home)return [];
    if(!yard.holding)return [{x:home.x,y:home.y,w:HOUSE_GROUND.w,h:HOUSE_GROUND.h,kind:'ok' as const,icon:''}];
    const items=game!.houseCatalog.items;
    return Array.from({length:HOUSE_GROUND.w*HOUSE_GROUND.h},(_,n)=>{const x=n%HOUSE_GROUND.w,y=Math.floor(n/HOUSE_GROUND.w);
      return {x:home.x+x,y:home.y+y,w:1,h:1,kind:placeProblem(home.house,yard.holding,x,y,-1,items)?'bad' as const:'ok' as const,icon:''};});
  };
  /** The area just dragged stays lit until its order is chosen or dropped. */
  let area:{a:Point;b:Point}|undefined;
  let drawn='',drag:{a:Point;b:Point;pointer:number;agent:string}|undefined;
  /** A hand dragging the map: it moves the view instead of clicking. Middle button always, left when the map is free. */
  let panning:MapPress|undefined;
  const rodImages=new Map<string,HTMLImageElement>();
  const fx=createFishingFx(rodArt(doc.project,src=>{let img=rodImages.get(src);if(!img){img=new Image();img.src=src;rodImages.set(src,img);}return img;}));
  const sounds=createGameSfx(wiring.audio);
  /** Outline and shine colours; the project may choose its own in settings.highlight. */
  const lit=(part:'hover'|'selected'|'bottle'|'rare')=>doc.project.settings?.highlight?.[part]??{hover:'#ffffff',selected:'#ffd34d',bottle:'#7fe3ff',rare:'#ffd34d'}[part];
  const loot=createCollectFx(id=>({icon:itemIcon(id),image:itemView(id).image}),()=>sounds.play('coletar'),
    id=>{const r=doc.project.economy?.items.find(i=>i.id===id)?.rarity;return r==='raro'||r==='lendario'?lit('rare'):undefined;});
  const bolt=createBoltFx();
  /** A little chime with each new heart, and whoever whistles does. */
  const moods=()=>{for(const cue of game?.takeMoodCues()??[]){particles.burst(cue.id,'hearts');if(wiring.audio)chime([880,1320,1760],.05);if(cue.whistle)sounds.tune(cue.whistle);}};
  const growth=createGrowthFx(()=>{if(wiring.audio)chime([1320],.05);});
  const need=createNeedFx();
  /** What goes in the middle of the ring that fills while someone works. */
  const workOf=(c:ReturnType<Game['characters']>[number])=>{
    if(!c.progress||c.eating||c.site||c.needs)return undefined;
    if(c.product)return {progress:c.progress,icon:itemIcon(c.product),image:itemView(c.product).image};
    return {progress:c.progress,icon:c.label==='Descansando'?'💤':'⚙️',image:c.workVisual?.image};
  };
  /** Hunger and tiredness come before any other balloon. */
  const alertOf=(id:string)=>{
    const c=game!.sim.condition(id);if(!c)return undefined;
    // No bed, no bench: on its feet all night, and cross about it.
    if(game!.sleepless(id))return ['need:angry',...(c.cold?['need:cold']:[]),'need:tired'].map(item=>({item,count:1}));
    const icons=[...(c.starving||c.exhausted?['need:angry']:[]),...(c.hungry?['need:food']:[]),...(c.cold&&!c.working?['need:cold']:[]),...(c.tired||c.resting?['need:tired']:[])];
    return icons.length?icons.map(item=>({item,count:1})):undefined;
  };
  const talk=createTalkFx();
  /* Com o módulo de partículas desligado o balão de humor, o confete, a poeira e o clima
     não nascem; os bichos do cenário (passarinhos, sapos, borboletas, animais da fazenda) ficam. */
  const particles=createParticles(wiring.particles);
  let lastList:readonly {id:string;x:number;y:number;moving?:boolean;hidden?:boolean;facing?:'up'|'down'|'left'|'right'}[]=[],airWait=0;
  /** Characters as last drawn, for the piles over their heads. */
  let lastRaw:ReturnType<Game['characters']>=[];
  /** The picture of something the project sells or gives, by item id (Fase F falls). */
  const itemImage=(id?:string)=>{const src=id?doc.project.economy?.items.find(i=>i.id===id)?.image:undefined;return src?imageOf({image:src}):undefined;};
  /** Things falling right now (visual plan, Fase F), short-lived and never saved. */
  const falls:FallItem[]=[];
  /** The sheet of a pack prop named in the settings. */
  const sheetOf=(ref?:string)=>{
    const [packId,propId]=ref?.split(':')??[],pack=doc.project.packs?.find(k=>k.id===packId),def=pack?.props.find(d=>d.id===propId),set=pack?.images.find(i=>i.id===def?.image);
    return set&&imageOf({image:set.src});
  };
  /** The particle layer, at half the frame rate. */
  const airFrame=(seconds:number)=>{
    airWait+=seconds;if(airWait<1/(playerPrefs().quality==='leve'?15:32)||!seen||!game)return;
    /* Nature follows the game speed, damped (particles.ts): fast about
       1.9x, very fast about 3.2x, only the visual clock — no extra
       particle is born. Reduced motion and light quality stay at 1x. */
    const calm=!playerPrefs().motion||playerPrefs().quality==='leve';
    const passed=(paused?0:airWait)*natureSpeedFactor(speed,calm);airWait=0;
    const stagePen=screenStage?.ready?screenStage.pen('air'):undefined;
    if(!stagePen)return;
    const g=game,shower=g.meteorShower;
    /* How lit the lamps are right now: the lighthouse beam fades in and out with them. */
    const lampFade=intro&&!intro.camp?1:doc.project.settings?.sky?.dayNight?lampLevel(g.hour,doc.project.settings.sky):1;
    /* Chimney smoke (visual plan, Fase D): only a home with the chimney and a fireplace inside, and only at
       night, when the fireplace lights itself. */
    const chimneys=lampFade>.35&&!(intro&&!intro.camp)?g.houseList().flatMap(h=>h.house.extras?.includes('chamine')&&fireplaces(h.house).length?[{x:h.x+CHIMNEY_MOUTH.x,y:h.y+CHIMNEY_MOUTH.y}]:[]):[];
    /* Fase F — quedas: fruta sacudida de uma árvore colhida e ninho de uma árvore derrubada. O motor só
       anota de onde para onde; a imagem (arte do item, ninho) é montada aqui e a lista se limpa sozinha. */
    for(const f of g.takeFalls()){
      const born=performance.now();
      if(f.kind==='fruit'){
        const img=f.item?itemImage(f.item):undefined;if(!img)continue;
        falls.push({kind:'fruit',x0:f.x0,y0:f.y0,x1:f.x1,y1:f.y1,born,life:1.7,fall:.52,size:.34,color:'#e86a4a',picture:img as CanvasImageSource,...(f.ref?{leafRef:f.ref}:{})});
      }else{
        const img=sheetOf(f.ref),h=img?(img as HTMLImageElement).height:0;
        falls.push({kind:'nest',x0:f.x0,y0:f.y0,x1:f.x1,y1:f.y1,born,life:2.2,fall:.7,size:NEST_SIZE,color:'#8a6a3f',...(img&&h?{picture:img as CanvasImageSource,crop:[0,0,h,h] as const}:{})});
      }
    }
    for(let i=falls.length-1;i>=0;i--)if((performance.now()-falls[i].born)/1000>=falls[i].life)falls.splice(i,1);
    /* The sea's living look (docs/WEATHER.md, Fase C): the clear-sea day, the lake mist of calm mornings
       and the storm surf, from the hour, the sky, the day's draw and the shared wind. */
    const seaR=seaRulesOf(doc.project),skySea=intro&&!intro.camp?'storm':g.weather==='clear'&&g.cloudy?'cloudy':g.weather,sunSea=doc.project.settings?.sky,exposedSea=g.map.weatherExposed!==false&&!inside&&!(intro&&!intro.camp);
    const sea=seaR?{crystal:crystalLook({rules:seaR,seed:doc.project.id,day:g.day,hour:g.hour,sky:skySea,sun:sunSea}),lakeMist:exposedSea?lakeMistLevel({rules:seaR,seed:doc.project.id,day:g.day,hour:g.hour,sky:skySea,windSpeed:g.windAt(cam.x,cam.y)?.speed??0,sun:sunSea}):0,surf:surfTarget(skySea,seaR),bioluminescence:exposedSea?bioluminescenceLevel({rules:seaR,night:fireflyLevel(g.hour,doc.project.settings?.sky),sky:skySea}):0}:undefined;
    /* Dew on the grass and flowers at first light; rain washes it away and cloud keeps it softer (docs/WEATHER.md, Fase D). */
    const dew=exposedSea?dewLevel(g.hour,sunSea)*(skySea==='clear'?1:skySea==='cloudy'?.4:0):0;
    if(playerPrefs().quality==='leve'){const critters=screenStage?.ready&&worldDraw?.active?[] as WorldItem[]:undefined;stagePen.begin();
      particles.draw(stagePen as Parameters<typeof particles.draw>[0],{critters,farmOnly:true,farmAnimals:g.farmAnimals(),sheet:sheetOf,project:doc.project,map:landscape(),actors:lastList,glows:[],dark:isNight(g.hour,doc.project.settings?.sky),fireflies:fireflyLevel(g.hour,doc.project.settings?.sky),weather:g.weather,meteors:shower,fullMoon:g.fullMoon,wind:(x:number,y:number)=>g.windAt(x,y),sea,lampLevel:lampFade,dew,chimneys,falls,surfaceAt:p=>g.surfaceAt(p),view:seen},passed);
      stagePen.end();screenStage?.world(critters??[],'critters');return;}
    const art=doc.project.settings?.shoreArt,plan=doc.project.settings?.start?.intro;
    const critters=screenStage?.ready&&worldDraw?.active?[] as WorldItem[]:undefined;
    const pen=stagePen as Parameters<typeof particles.draw>[0];stagePen.begin();
    particles.draw(pen,{critters,farmAnimals:g.farmAnimals(),sheet:sheetOf,water:{foam:sheetOf(art?.foam),ripples:sheetOf(art?.ripples),spot:sheetOf(art?.spot)},rareWater:g.rareWatersNow().map(w=>({x:w.x,y:w.y,w:w.w,h:w.h,tint:w.rare?.tint})),spots:g.fishingSpots(),spotRipples:art?.spotRipples,rippling:art?.spotRipples?g.shoals():[],stormComing:(!!intro&&!intro.camp)||g.stormComing,afloat:[...plan&&g.mapId===doc.project.scene.id?[{...plan.shore,w:2,h:3}]:[],...[guestBoat()].filter(b=>!!b)],project:doc.project,map:dressFires(landscape(),doc.project,(x,y)=>g.fireState(x,y)),actors:lastList,work:lastList.flatMap(c=>{const kind=striking.get(c.id);return kind&&!c.moving?[{x:c.x,y:c.y,facing:c.facing,kind}]:[];}),glows:g.glows(),sleepers:[...sleepers],/* The opening is a stormy night, whatever the game's sky says. */dark:(!!intro&&!intro.camp)||isNight(g.hour,doc.project.settings?.sky),fireflies:intro&&!intro.camp?0:fireflyLevel(g.hour,doc.project.settings?.sky),weather:intro&&!intro.camp?'storm':g.weather,motion:playerPrefs().motion,meteors:shower,fullMoon:g.fullMoon,wind:(x:number,y:number)=>g.windAt(x,y),sea,lampLevel:lampFade,dew,chimneys,falls,surfaceAt:p=>g.surfaceAt(p),view:seen},passed);
    stagePen.end();
    screenStage?.world(critters??[],'critters');
  };
  /** The map without the camp while the newcomer has not set it up yet, and
   * without a tent still growing out of its owner's bag. */
  const landscape=()=>{
    const map=game!.map,f=visits.show?.kind==='arrive'?visits.frame():undefined;
    const pitching=new Set(propFx.filter(x=>x.kind==='pitch'&&performance.now()-x.started<900).map(x=>x.id));
    if((!f||f.camp)&&!pitching.size)return map;
    return {...map,packProps:map.packProps?.filter(p=>(!f||f.camp||!p.id.startsWith('visita-'))&&!pitching.has(p.id))};
  };
  /** Tents packed or pitched: the shrinking/growing picture, unless motion is reduced. */
  const tentFx=()=>{
    for(const fx of game?.takeTentFx()??[]){
      if(!playerPrefs().motion)continue;
      propFx.push({source:{pack:fx.pack,prop:fx.prop,x:fx.at.x+Math.floor(fx.w/2),y:fx.at.y+fx.h-1},direction:1,started:performance.now(),kind:fx.kind,owner:fx.owner,id:fx.build});
      sounds.play(fx.kind==='pack'?'coletar':'colocar');
    }
  };
  const guestBoat=()=>{
    const g=game!,rules=doc.project.settings?.visitors,guest=rules&&g.mapId===doc.project.scene.id?visits.view(rules,g.visitor):undefined;
    const image=guest&&propArt(doc.project,guest.boat.ref)?.src;
    return guest&&image?{image,x:guest.boat.x,y:guest.boat.y,w:2,h:2}:undefined;
  };
  /** The boat the newcomer arrived in: crossing the sea during the opening,
   *  then left bobbing on the shore of the main map, as scenery. */
  const shoreBoat=()=>{
    const plan=doc.project.settings?.start?.intro;
    if(!plan||game!.mapId!==doc.project.scene.id)return undefined;
    const sea=intro&&!intro.camp?introFrame(plan,intro.ms):undefined;
    return {image:plan.boat,...(sea?sea.boat:plan.shore),w:2,h:3};
  };
  const propFx:PropFx[]=[];
  let over:Point|undefined;
  /** Where the mouse is, in cells; a tree under it fades (see canvas.ts). */
  let hover:{cell:Point;x:number;y:number}|undefined;
  /** Fences and gates for the Construir menu. */
  /* The island map: what it shows and the picture of the ground behind it. */
  const thumbs=new Map<string,{source:HTMLImageElement;url?:string}>();
  const thumb=(packId:string,propId:string)=>{
    const pack=doc.project.packs?.find(p=>p.id===packId),prop=pack?.props.find(p=>p.id===propId),sheet=pack?.images.find(i=>i.id===prop?.image);if(!pack||!prop||!sheet)return;
    const id=packId+':'+propId;let t=thumbs.get(id);
    if(!t){t={source:new Image()};t.source.src=sheet.src;thumbs.set(id,t);}
    if(!t.url&&t.source.complete&&t.source.naturalWidth){const size=Number(pack.tileSize),c=document.createElement('canvas');c.width=prop.w*size;c.height=prop.h*size;
      c.getContext('2d')!.drawImage(t.source,prop.x*size,prop.y*size,c.width,c.height,0,0,c.width,c.height);t.url=c.toDataURL();}
    return t.url;
  };
  let housePreview:{version:number;url:string}|undefined;
  let chart:{key:string;value:{image:HTMLCanvasElement;x:number;y:number;w:number;h:number}}|undefined;
  const does=(type:string|undefined,test:(id:string)=>boolean)=>interactionsOf(doc.rules,type).some(a=>test(a.id));
  const mapGround=()=>{
    const g=game!,map=g.map,shut=g.fogClosed(),id=[g.mapId,map.objects?.length??0,...shut.map(f=>f.id)].join(':');if(chart?.key===id)return chart.value;
    const water=/(agua|água|rio|mar|lago|water)([-_].*)?$/i,color=(m:string)=>/ponte|bridge/i.test(m)?'#a8743f':water.test(m)?(/rio/i.test(m)?'#63c5d6':'#3ba9bd'):/areia|sand/i.test(m)?'#ecd496':/caminho|path/i.test(m)?'#cfa66b':/grama-clara/i.test(m)?'#97c862':/grama|grass/i.test(m)?'#7eb854':/musgo|moss/i.test(m)?'#5b9150':/lama|mud/i.test(m)?'#8a7152':/terra|soil/i.test(m)?'#a5854f':/cascalho|gravel/i.test(m)?'#a9a698':'#8c9a84';
    const names=(i:number)=>map.overlays?.[i]||map.materials?.[i]||map.tiles[i]||'';
    let x0=map.width,y0=map.height,x1=0,y1=0;
    for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){const m=map.materials?.[y*map.width+x]||map.tiles[y*map.width+x]||'';if(water.test(m))continue;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
    // The pier and boats stand in the water: the chart has to reach them too.
    for(const p of map.packProps??[])if(/pier|píer|cais|navio|naufr/i.test(p.prop)){x0=Math.min(x0,p.x);x1=Math.max(x1,p.x+4);y0=Math.min(y0,p.y);y1=Math.max(y1,p.y+2);}
    x0=Math.max(0,x0-3);y0=Math.max(0,y0-3);x1=Math.min(map.width-1,Math.max(x1+3,x0));y1=Math.min(map.height-1,Math.max(y1+3,y0));
    const w=x1-x0+1,h=y1-y0+1,k=4,image=document.createElement('canvas');image.width=w*k;image.height=h*k;const c=image.getContext('2d')!;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){c.fillStyle=color(names((y+y0)*map.width+x+x0));c.fillRect(x*k,y*k,k,k);}
    for(const o of map.objects??[]){
      const tree=does(o.type,a=>a==='cortavel'),rock=does(o.type,a=>a==='mineravel');if(!tree&&!rock)continue;
      c.fillStyle=tree?'#3e7a3a':'#8c8c96';c.beginPath();c.arc((o.x-x0+.5)*k,(o.y-y0+.5)*k,k*(tree?1.3:1),0,Math.PI*2);c.fill();
    }
    // What is still under fog is not on the map either: one bank of cloud over the hidden land and the sea around it.
    if(shut.length){
      const grids=shut.map(f=>fogGrid(f,map.width,map.height)),fog=(x:number,y:number)=>grids.some(f=>inFog(f,x,y)),bank=new Set<number>(),R=7;
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(!water.test(map.materials?.[y*map.width+x]||map.tiles[y*map.width+x]||'')&&fog(x,y))
        for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++)if(dx*dx+dy*dy<=R*R&&fog(x+dx,y+dy))bank.add((y+dy)*map.width+x+dx);
      for(const [tone,size,drop] of [['#c3d0e2',1.5,.7],['#e4ebf5',1.35,0]] as const){
        c.fillStyle=tone;for(const i of bank){const x=i%map.width-x0,y=Math.floor(i/map.width)-y0;c.beginPath();c.arc((x+.5)*k,(y+.5+drop)*k,k*(size+((x*7+y*13)%5)*.12),0,Math.PI*2);c.fill();}
      }
      c.fillStyle='rgba(255,255,255,.7)';
      for(let y=2;y<h;y+=7)for(let x=(y%4)*3;x<w;x+=13)if([-4,0,4].every(d=>bank.has((y+y0)*map.width+x+x0+d)))for(const [dx,dy,r] of [[-1.6,.3,1.1],[0,-.3,1.6],[1.7,.3,1.2]]){c.beginPath();c.arc((x+dx)*k,(y+dy)*k,r*k,0,Math.PI*2);c.fill();}
    }
    chart={key:id,value:{image,x:x0,y:y0,w,h}};return chart.value;
  };
  const mapPlaces=():MapPlace[]=>{
    const g=game!,map=g.map,people=g.characters().filter(c=>!c.hidden);
    const region=(x:number,y:number)=>{const b=mapGround(),dx=(x-b.x)/b.w-.5,dy=(y-b.y)/b.h-.5;
      const ns=dy<-.17?'norte':dy>.17?'sul':'',ew=dx<-.17?'oeste':dx>.17?'leste':'';return ns&&ew?(ns==='norte'?'nor':'su')+(ew==='oeste'?(ns==='norte'?'oeste':'doeste'):(ns==='norte'?'deste':'deste')):ns||ew||'centro';};
    const out:MapPlace[]=[],full=g.store?Object.keys(g.store.warehouse).filter(i=>g.store!.warehouse[i]>0).length+' / '+g.warehouseSlots():'';
    const houses=new Set(g.houseList().map(h=>h.id));
    let stores=0,homes=0;
    for(const s of g.buildSites()){
      const at={x:s.x+Math.floor(s.w/2),y:s.y+Math.floor(s.h/2)},image=thumb(s.building.pack,s.building.prop),work=s.done?'':' (em obra)';
      if(s.building.opens==='warehouse')out.push({id:s.id,kind:'warehouse',...at,name:s.building.name+' '+ ++stores+work,detail:region(at.x,at.y),image,...(s.done?{note:full}:{})});
      else if(s.building.house||s.building.shelter||houses.has(s.id))out.push({id:s.id,kind:'house',...at,name:s.building.name+' '+ ++homes+work,detail:region(at.x,at.y),image});
    }
    for(const o of map.objects??[])if(o.type!=='tag-casa-cozinha'&&does(o.type,a=>a.startsWith('receita')))out.push({id:o.id,kind:'fire',x:o.x,y:o.y,name:'Fogueira',detail:region(o.x,o.y)});
    for(const c of people)out.push({id:c.id,kind:'resident',x:c.x,y:c.y,name:c.name,detail:c.label||g.activityOf(c.id)||region(c.x,c.y),image:g.modelOf(c.id)?.portrait});
    const guest=g.visitor;
    if(guest)out.push({id:'visitante:'+guest.id,kind:'visitor',x:guest.spot.camp.x,y:guest.spot.camp.y,name:guest.name,detail:'Visitante de barco · '+region(guest.spot.camp.x,guest.spot.camp.y),image:g.modelOf(guest.id)?.portrait});
    /* Recursos para achar o item: foto e nome do material que o objeto rende
       (árvore rende madeira, pedra rende pedra), um marcador por item no
       ponto mais central de onde ele aparece. */
    const found=new Map<string,{x:number;y:number}[]>();
    for(const o of map.objects??[]){
      const gives=interactionsOf(doc.rules,o.type).flatMap(a=>a.gives);
      const item=gives.map(x=>doc.project.economy?.items.find(i=>i.id===x.item)).find(i=>i?.category==='material');
      if(item)found.set(item.id,[...(found.get(item.id)??[]),{x:o.x,y:o.y}]);
    }
    for(const [itemId,spots] of found){
      const item=doc.project.economy!.items.find(i=>i.id===itemId)!;
      const cx=spots.reduce((n,p)=>n+p.x,0)/spots.length,cy=spots.reduce((n,p)=>n+p.y,0)/spots.length;
      const at=[...spots].sort((a,b)=>(a.x-cx)**2+(a.y-cy)**2-((b.x-cx)**2+(b.y-cy)**2))[0];
      out.push({id:'recurso:'+itemId,kind:'resource',x:at.x,y:at.y,name:item.name,
        detail:spots.length+(spots.length===1?' lugar':' lugares')+' · '+region(at.x,at.y),image:item.image});
    }
    // Farm animals the player keeps (galinha, vaca, ovelha…), from the live
    // actors — not residents, and never the talking neighbours.
    out.push(...farmMapPlaces(g.farmAnimals(),region));
    g.pins().forEach((p,i)=>out.push({id:p.id,kind:'pin',x:p.x,y:p.y,name:p.name||'Alfinete '+(i+1),detail:region(p.x,p.y)}));
    // Nothing under fog is given away.
    return out.filter(p=>!g.foggy(Math.round(p.x),Math.round(p.y)));
  };
  const lookAt=(x:number,y:number)=>camLook(cam,viewSize(),game!.map,x+.5,y+.5);
  /* Southern edge of the closed fog on this map, per column, worked out once per set of
     closed areas: the camera stop and the trees at the edge both read it. */
  let fogFrontCache:{key:string;top:number[]}|undefined;
  const closedFogFronts=()=>{
    const g=game!,closed=g.fogClosed();if(!closed.length)return undefined;
    const key=g.mapId+':'+closed.map(f=>f.id).join('|');
    if(fogFrontCache?.key!==key)fogFrontCache={key,top:fogFronts(closed.map(f=>fogGrid(f,g.map.width,g.map.height)),g.map.width,g.map.height)};
    return fogFrontCache.top;
  };
  const fenceHost=()=>({
    pieces:()=>[...game!.brushes().map(b=>{
      const [packId,name]=b.material.split(':'),pack=doc.project.packs?.find(q=>q.id===packId),material=pack?.materials.find(m=>m.id===name),image=pack?.images.find(q=>q.id===material?.image),cell=Number(material?.variants??0);
      return {id:b.id,name:b.name,cost:b.cost,tab:b.tab,art:material&&image?{src:image.src,x:cell%image.columns,y:Math.floor(cell/image.columns),columns:image.columns,rows:image.rows}:undefined};
    }),...game!.pieces().map(i=>{
      const s=i.placement!.stages[0],gate=i.piece!.shape==='gate',pack=doc.project.packs?.find(q=>q.id===s.pack);
      const single=i.piece!.shape==='single',prop=pack?.props.find(q=>q.id===(single?s.prop:s.prop+(gate?'-h':'-10'))),image=pack?.images.find(q=>q.id===prop?.image);
      return {id:i.id,name:i.name,single,tab:i.piece!.tab,cost:i.piece!.cost,art:prop&&image?{src:image.src,x:prop.x,y:prop.y,w:prop.w,h:prop.h,columns:image.columns,rows:image.rows}:undefined};
    })],
    checkPiece:(id:string,at:Point)=>game!.pieceProblem(id,at),
    placePiece:(id:string,at:Point)=>{game!.placePiece(id,at);
      const material=game!.brushes().find(b=>b.id===id)?.material;
      sounds.play(material?.endsWith(':caminho')?'por-caminho':material?.endsWith(':grama-alta')?'por-grama':material?.endsWith(':ponte')?'martelo':'colocar');update();hud?.update();},
    pieceAt:(at:Point)=>!!game!.pieceAt(at),
    removePiece:(at:Point)=>{game!.removePiece(at);sounds.play('apagar');update();hud?.update();}
  });
  /** A gate opens while someone is going through it. */
  const openGates=(map:Game['map'],people:{x:number;y:number}[])=>{
    // Any item whose piece is a gate, when its pack also has the open drawing (`…-h-aberto`, `…-v-aberto`).
    const gates=new Set((doc.project.economy?.items??[]).filter(i=>i.piece?.shape==='gate').flatMap(i=>i.placement?.stages.slice(0,1)??[]).flatMap(s=>['-h','-v']
      .filter(d=>doc.project.packs?.find(q=>q.id===s.pack)?.props.some(q=>q.id===s.prop+d+'-aberto')).map(d=>s.pack+':'+s.prop+d)));
    const gate=(p:{pack:string;prop:string})=>gates.has(p.pack+':'+p.prop);
    const used=(p:{x:number;y:number})=>people.some(c=>Math.abs(c.x-p.x)<.7&&Math.abs(c.y-p.y)<.7);
    if(!map.packProps?.some(p=>gate(p)&&used(p)))return map;
    return {...map,packProps:map.packProps.map(p=>gate(p)&&used(p)?{...p,prop:p.prop+'-aberto'}:p)};
  };
  /** The hole under the seed being held lights up. */
  /** DEV world overlays as zones: resident paths and closed fog cells. */
  const devZones=()=>{
    if(!devOverlays.caminhos&&!devOverlays.nevoa)return [];
    const g=game!,out:{x:number;y:number;w:number;h:number;kind:'ok'|'bad';icon:string}[]=[];
    if(devOverlays.caminhos)for(const c of g.characters()){
      const path=g.pathFor(c.id,g.position);
      for(const cell of path??[])out.push({x:cell.x,y:cell.y,w:1,h:1,kind:'ok',icon:''});
    }
    if(devOverlays.nevoa)for(const fog of g.fogClosed()){
      const grid=fogGrid(fog,g.map.width,g.map.height);
      for(let y=0;y<g.map.height;y++)for(let x=0;x<g.map.width;x++)
        if(grid.cells[y*g.map.width+x])out.push({x,y,w:1,h:1,kind:'bad',icon:''});
    }
    return out.slice(0,4000);
  };
  const holeZone=()=>{
    const held=hud?.placingItem();
    return held&&over&&game!.fitsPlot(held,over)?[{x:over.x,y:over.y,w:1,h:1,kind:'ok' as const,icon:itemIcon(held)}]:[];
  };
  /** Money just taken off the ground: its own sound instead of the counter's. */
  let picked=false;
  const crabsAtDawn=()=>{
    const washed=game?.takeBuried();if(!washed?.length)return;
    talk.bury(washed.map(w=>{
      const [packId,propId]=w.ref.split(':'),pack=doc.project.packs?.find(k=>k.id===packId),def=pack?.props.find(d=>d.id===propId),set=pack?.images.find(i=>i.id===def?.image),size=pack?.tileSize??48;
      return {x:w.x,y:w.y,crab:sheetOf(doc.project.settings?.shoreArt?.crab),image:set&&imageOf({image:set.src}),source:[(def?.x??0)*size,(def?.y??0)*size,size,size] as [number,number,number,number]};
    }));
  };
  /** The area on screen; arriving in another one comes up from black. */
  let areaShown='';
  const arriveIn=()=>{const id=game!.mapId;if(id===areaShown)return;const first=!areaShown;areaShown=id;if(first||!playerPrefs().motion||!canvas.parentElement)return;
    const veil=document.createElement('div');veil.className='area-fade';canvas.parentElement.append(veil);
    const release=transitionLock.begin();window.setTimeout(()=>{veil.remove();release();},600);};
  /** Damp ground after rain and the heat cracks of a dry spell (docs/WEATHER.md, Fase E): shared with
   *  the ground painter like the tide hour. Real seconds since the rain stopped; resets when it rains. */
  let groundDry=0;
  const groundFrame=(seconds:number)=>{
    const rules=groundRulesOf(doc.project);if(!rules){setGroundLook({wet:0,cracks:0});return;}
    const raining=game!.weather!=='clear';
    if(raining)groundDry=0;else groundDry+=Math.max(0,Math.min(1,seconds));
    /* O perfil visual ativo (Fase H) pode deixar o chão úmido mesmo em tempo seco: umidade visual. */
    setGroundLook({wet:visualWet(wetGroundLevel({raining,sinceRain:groundDry,rules}),activeVisual(doc.project)?.profile),
      cracks:game!.heatwave?crackLevel({dryDays:game!.dryDays(),hot:true,rules}):0});
  };
  /** Fruit ripeness/ant cues are discrete. Refresh the presentation snapshot
   * at most every 150 ms (or on a forced draw/map change), not on every RAF.
   * Harvesting and simulation still read the authoritative orchard directly. */
  let fruitPaint:{map:string;at:number;fruit:ReturnType<Game['fruits']>;sign:string}|undefined;
  const fruitPicture=(g:Game,force:boolean)=>{
    const at=performance.now();
    if(force||!fruitPaint||fruitPaint.map!==g.mapId||at-fruitPaint.at>=150){
      const fruit=g.fruits();
      const sign=digest(Object.entries(fruit).filter(([,f])=>f.length).map(([id,f])=>[id,f.map(x=>[x.i,x.ripe,x.golden])]));
      fruitPaint={map:g.mapId,at,fruit,sign};
    }
    return fruitPaint;
  };
  const fireRefs=new Set((doc.project.packs??[]).flatMap(pack=>pack.props.filter(prop=>prop.effect==='fire').map(prop=>pack.id+':'+prop.id)));
  const draw=(seconds=0,force=true)=>{if(game){setTideHour(game.hour);
    groundFrame(seconds);
    // The clear-sea day (docs/WEATHER.md, Fase C) is shared with the ground painter like the tide hour.
    const seaR=seaRulesOf(doc.project);setSeaLook({crystal:seaR?crystalLook({rules:seaR,seed:doc.project.id,day:game.day,hour:game.hour,sky:game.weather==='clear'&&game.cloudy?'cloudy':game.weather,sun:doc.project.settings?.sky}):0});}arriveIn();crabsAtDawn();tentFx();bottleNews();const plan=doc.project.settings?.start?.intro,sea=intro&&!intro.camp&&plan?introFrame(plan,intro.ms):undefined,view=frameView(),shower=game!.meteorShower,/* The sea crossing happens at night; under the black fade the day is already there,
     so the camp fades in in daylight, at the game's morning hour. */light=!wiring.lighting||capturingPhoto?'#ffffff':intro&&!intro.camp?(sky=skyColor(0,'clear',doc.project.settings?.sky)):ambient||skyNow(); if(!sea&&!booting&&!titleUp){rainNow();screenStage?.meteors?.(shower,!playerPrefs().motion||playerPrefs().weather==='reduced');}if(!view||!screenStage?.ready)return;const g=game!,raw=actors(seconds);lastRaw=(intro?[]:raw) as unknown as typeof lastRaw;const list=raw.map(c=>intro?{...c,label:'',progress:0,badge:undefined}:c).map(c=>loot.flash(c.id)?{...c,flash:true}:c).map(c=>c.needs||alertOf(c.id)?{...c,label:'',progress:0}:c.balloon?{...c,label:'',progress:0}:hud&&c.progress?{...c,label:'',badge:undefined,progress:c.progress}:c).map(c=>hud?{...c,progress:0}:c).map(c=>shower&&!c.moving&&!c.actionMotion&&!c.workVisual?{...c,facing:'up' as const}:c),zones=capturingPhoto?[]:[...hud?.build?.zones()??[],...holeZone(),...yardZones(),...devZones()],fruitPic=fruitPicture(g,force),fruits=fruitPic.fruit;perf.charactersListed+=list.length;for(const c of list)need.hold(c.id,alertOf(c.id)??c.needs);const flicker=g.map.packProps?.some(p=>p.x>=view.x-4&&p.y>=view.y-4&&p.x<=view.x+view.w+4&&p.y<=view.y+view.h+4&&fireRefs.has(p.pack+':'+p.prop))?Math.floor(performance.now()/90):0,lampFade=doc.project.settings?.sky?.dayNight&&!(intro&&!intro.camp)?lampLevel(g.hour,doc.project.settings.sky):1,signature=counted(digest([JSON.stringify(devOverlays),g.mapId,g.rareWatersNow().map(w=>w.id+'@'+g.day+':'+Math.floor(g.hour)).join('|'),g.fogClosed().map(f=>f.id).join('|'),shoreTideKey(doc.project,g.map,performance.now()),sea?.boat,guestBoat()?.x,guestBoat()?.y,visits.frame()?.camp,view,/* Light in coarse steps: dawn and dusk must not repaint the whole map every shade. */light?[Math.round(parseInt(light.slice(1,3),16)/32),Math.round(parseInt(light.slice(5,7),16)/16)]:'',playerPrefs().lamps,playerPrefs().shadows,playerPrefs().motion,playerPrefs().quality,Math.round(lampFade*20),lampFade>.01&&playerPrefs().motion?Math.floor(performance.now()/110):0,list,g.houseList(),artVersion,houseDoors(),drag?.a,drag?.b,zones.map(zone=>[zone.x,zone.y,zone.w,zone.h,zone.kind,zone.icon,'image' in zone&&!!zone.image,'id' in zone&&zone.id,'paid' in zone&&zone.paid,'progress' in zone&&[siteProgress(zone.progress??0),sitePhase(zone.progress??0)]]),flicker,breeze(view,g.weather),iconVersion(),hover&&!titleUp&&!capturingPhoto?treeUnder(hover.x,hover.y):undefined,fruitPic.sign])),busy=[...screenStage?.ready?[]:[fx.busy(g,list),loot.busy(),growth.busy(),bolt.busy()],need.busy(),talk.busy(),occlusionFadeBusy(performance.now()),groundPendingBusy()].some(Boolean);while(propFx.length&&performance.now()-propFx[0].started>900)propFx.shift();if(!force&&signature===drawn&&!busy&&!list.some(c=>c.workVisual||(c as {eating?:unknown}).eating)&&!propFx.length)return;drawn=signature;
    repaint++;perf.repaints++;surfaceMark.reset();aboveMark.reset();
    const over=drawScene(surface,doc.project,dressRegrow(dressFires(openGates(landscape(),list),doc.project,(x,y)=>g.fireState(x,y)),doc.project,id=>g.recovery(id)),{world:worldDraw,indexed:true,layers:{ground:floor,light:night,top:above},lamps:playerPrefs().lamps,lampLevel:lampFade,lampBlink:playerPrefs().motion&&playerPrefs().weather!=='reduced',view,actors:list,/* After arriving the boat stays on the shore, as scenery. */extras:[shoreBoat(),guestBoat()].filter(b=>!!b),propFx,zones,fruits,selection:capturingPhoto?undefined:drag??(area=hud?.orderAgent()?area:undefined)??taskBox(),names:false,overheads:false,selected:capturingPhoto||(intro&&!intro.camp)?undefined:g.focus.card||undefined,held:capturingPhoto||(intro&&!intro.camp)?undefined:g.attending??undefined,houses:g.houseList().map(h=>({...h,door:houseDoors()[h.id]??0})),cooling:g.sim.cooldownsView,lights:true,ambient:light||undefined,fullMoon:g.fullMoon,/* Reduced motion: no wind reaches the drawing, so the boats sit still. */wind:playerPrefs().motion?windOf(g.weather):undefined,/* The shared wind (docs/WIND.md), sampled where the camera is looking: grass and trees lean its way. */windVector:(()=>{const air=playerPrefs().motion?g.windAt(cam.x,cam.y):undefined;if(!air)return undefined;const wr=windRulesOf(doc.project);return {x:air.x,y:air.y,speed:air.speed,lean:windAnswer(wr,'grama',air).lean,treeLean:windAnswer(wr,'arvore',air).lean,sway:windAnswer(wr,'grama',air).sway};})(),pointer:hover&&!titleUp&&!capturingPhoto&&!(intro&&!intro.camp)?{x:hover.x,y:hover.y}:undefined,sun:visualShadow(playerPrefs().shadows&&doc.project.settings?.sky?.dayNight&&!(intro&&!intro.camp)?sunShadow(g.hour,doc.project.settings.sky):undefined,activeVisual(doc.project)?.profile),fogFronts:capturingPhoto?undefined:closedFogFronts(),collision:!!devOverlays.colisao,regions:!!devOverlays.regioes,grid:!!devOverlays.grade});lastList=list;if(worldDraw?.active)worldDraw.items.push(...talk.sprites(g.map.tileSize));else talk.draw(over,g.map.tileSize);};
  let ambient='',repaint=0;
  /** The repaint key of the frame; counted, so the benchmark sees how much text is built per frame. */
  const counted=(text:string)=>{perf.signatureChars+=text.length;return text;};
  /** The wind comes with the weather: none on a clear day. */
  const windOf=(weather:string)=>weather==='clear'?0:weather==='storm'?1:.6;
  let moverPacks:unknown,movers=new Map<string,'sway'|'tree'|'float'|'anim'>();
  /** Changes a dozen times a second while something in view is moving by itself. */
  const breeze=(view:{x:number;y:number;w:number;h:number},weather:string)=>{
    const packs=doc.project.packs;
    if(packs!==moverPacks){moverPacks=packs;movers=new Map();for(const k of packs??[])for(const d of k.props){const kind=d.frames>1&&d.fps>0?'anim':d.float?'float':d.sway?'sway':d.h>=2&&(d.tags?.includes('cortavel')||(d.category??'').toLowerCase().includes('rvore'))?'tree':undefined;if(kind)movers.set(k.id+':'+d.id,kind);}}
    const motion=playerPrefs().motion,wind=windOf(weather),moving=(game!.map.packProps??[]).some(p=>{
      if(p.x<view.x-8||p.y<view.y-2||p.x>view.x+view.w+8||p.y>view.y+view.h+3)return false;
      const kind=movers.get(p.pack+':'+p.prop);return !!kind&&(kind==='anim'||motion&&(kind!=='tree'||wind>0));});
    /* The boats bob where they float — the one left on the shore and the
       visitor's — so while either shows in the view the scene keeps
       repainting; out of view, or under reduced motion, neither costs
       a single extra frame. */
    const boats=playerPrefs().motion?[shoreBoat(),guestBoat()].filter(b=>!!b):[];
    return moving||afloatVisible(boats,view)?Math.floor(performance.now()/80):0;
  };
  const surfaceMark=watchPaint(surface),aboveMark=watchPaint(above);
  /** What happens to a character: the rod, the loot, the experience and the lightning. */
  const mistTrail=createMistTrail();
  const actionFx=(pen:Parameters<typeof bolt.draw>[0],list:Parameters<typeof loot.draw>[2])=>{
    const g=game!;
    for(const a of list)if(g.inShallows({x:Math.round(a.x),y:Math.round(a.y)})){
      const t=g.map.tileSize,k=(performance.now()/1100)%1,x=(a.x+.5)*t,y=(a.y+.78)*t;
      pen.ring(x,y,t*.24,t*.07,'#ffffff',1.5,.75);pen.ring(x,y,t*(.24+k*.2),t*(.07+k*.06),'#e7f8ff',1,.6*(1-k));
    }
    mistTrail.draw(pen,list,g.map.tileSize,g.cloudy&&g.map.weatherExposed!==false&&playerPrefs().weather!=='reduced');
    fx.draw(pen,g,list);loot.draw(pen,g.map.tileSize,list);growth.draw(pen,g.map.tileSize,list);bolt.draw(pen,g.map.tileSize);
  };
  /** On the Phaser screen they move every frame without the scene being painted again. */
  const effectFrame=()=>{
    const pen=screenStage?.ready?screenStage.pen('fx'):undefined;if(!pen)return;
    pen.begin();actionFx(pen,lastList);pen.end();
  };
  const ambience=createAmbience();
  /** Inside a house or shelter: music right down, rain muffled, outside shut out. */
  let inside=false;
  /** Night, crickets, sea, river and fire, as heard from where the camera is. */
  let near={sea:0,river:0,fire:0,waterfall:0},listened=-1e9;
  const listen=(now:number)=>{
    const g=game!,map=g.map;if(now-listened<400)return;listened=now;
    const cx=Math.round(cam.x-.5),cy=Math.round(cam.y-.5),closeness=Math.max(.35,Math.min(1,(cam.zoom-16)/40));
    const level=(x:number,y:number,reach:number)=>Math.max(0,1-Math.hypot(x-cx,y-cy)/reach)*closeness;
    near={sea:0,river:0,fire:0,waterfall:0};
    for(let y=Math.max(0,cy-11);y<=Math.min(map.height-1,cy+11);y++)for(let x=Math.max(0,cx-11);x<=Math.min(map.width-1,cx+11);x++){
      const material=map.materials?.[y*map.width+x];
      if(material?.endsWith(':agua'))near.sea=Math.max(near.sea,level(x,y,12));
      else if(material?.endsWith(':rio'))near.river=Math.max(near.river,level(x,y,10));
    }
    const fires=new Set((doc.project.packs??[]).flatMap(k=>k.props.filter(d=>d.effect==='fire').map(d=>k.id+':'+d.id)));
    // A waterfall is heard from further off than the river it feeds, and louder at its base.
    for(const p of dressFires(map,doc.project,(x,y)=>g.fireState(x,y)).packProps??[])if(fires.has(p.pack+':'+p.prop))near.fire=Math.max(near.fire,level(p.x,p.y,8)*(p.prop===doc.project.settings?.campfire?.embers.split(':')[1]?.4:1));
    for(const k of doc.project.packs??[])for(const d of k.props)if(d.effect==='waterfall')
      for(const p of map.packProps??[])if(p.pack===k.id&&p.prop===d.id){
        const base=waterfallBase(d,p.x,p.y);
        near.waterfall=Math.max(near.waterfall,waterfallLevel(Math.hypot(base.x-cx,base.y-cy))*closeness);
      }
  };
  const atmosphere=(seconds:number,now:number)=>{
    const g=game!,rules=doc.project.settings?.sky;
    // Under cover or in the sea crossing there is no sky to cloud over.
    screenStage?.haze(g.cloudy&&g.map.weatherExposed!==false&&!inside&&!(intro&&!intro.camp),playerPrefs().quality==='leve'||playerPrefs().weather==='reduced');
    // One shared wind for everything on screen (docs/WIND.md): the clouds drift and the rain slants the way it blows.
    const air=g.windAt(cam.x,cam.y);
    screenStage?.wind(air?air.x:1,air?air.speed:0,air?air.y:0);
    // The crossing is a storm: only the sea there. From the camp fade on it is day,
    // so the nature sounds crossfade in under the music.
    const crossing=!!intro&&!intro.camp,night=crossing?0:rules?.dayNight?nightAmount(g.hour,rules):0;
    screenStage?.vignette(playerPrefs().quality==='leve'?0:crossing?1:night);
    /* The sky as drawn: overcast and dry is cloudy, the rainy bell already falls as rain. */
    const sky=g.weather==='clear'&&g.cloudy?'cloudy':g.weather,hourNow=rules?.dayNight?g.hour:12;
    /* Camera grade over the existing light: bloom + GradientMap at dusk/night,
       pale yellow + weak shimmer in a heat wave, and the warm rim of the low sun. Light quality turns it all off. */
    /* O perfil visual ativo (Fase H) multiplica o brilho difuso e o brilho de borda do horário. */
    const prefs=playerPrefs(),look=visualLook(prefs.quality==='leve'||crossing||inside?{bloom:0,grade:'none' as const,gradeAmount:0,shimmer:0,rim:{side:0,strength:0}}
      :lightGrade(hourNow,{heat:g.heatwave&&g.map.weatherExposed!==false,sun:rules,sky,meteors:g.meteorShower}),activeVisual(doc.project)?.profile);
    screenStage?.grade(prefs.motion&&prefs.weather!=='reduced'?look:{...look,shimmer:0},prefs.quality!=='leve');
    // Relevo com luz: só onde o projeto pediu (settings.relief) e nunca na qualidade leve.
    syncRelief(prefs.quality==='leve'?{settings:{...doc.project.settings,relief:undefined}}:doc.project);
    /* Slow cloud shadows over the land: only under a clouded sun, never indoors, in the crossing or in light quality. */
    const shadeOn=!wiring.lighting||!prefs.shadows||prefs.quality==='leve'||crossing||inside||g.map.weatherExposed===false?0:cloudShade(hourNow,sky,rules);
    screenStage?.cloudShadows(shadeOn>.01?{strength:shadeOn}:undefined);
    listen(now);
    // From the fade out on, the crossing goes silent: no sea, no storm leaking into the camp.
    /* The shower's own track breaks the night silence on purpose, once per night;
       the night key belongs to the evening the night began, so midnight never replays it. */
    const dawn=rules?.dawn??6,nightDay=g.hour<dawn?g.day-1:g.day;
    updateEventMusic(musicForMeteors(doc.project),!titleUp&&!intro&&!booting&&g.meteorShower,doc.project.id+':'+nightDay,booting||paused&&!menuPaused);
    if(wiring.audio)ambience.update(seconds,crossing?{music:0,crickets:0,nature:0,sea:intro!.ms>=INTRO.dim?0:.6,river:0,fire:0,waterfall:0}:soundscape(night,g.weather!=='clear',near,inside),booting||paused&&!menuPaused,menuPaused?.28:1,menuPaused&&inside?.12:menuPaused?.25:inside?.18:1);
  };
  const glyphs:Record<string,string>={'need:food':'🍞','need:tired':'💤','need:angry':'💢','need:bag':'🎒'};
  /* Cold is the UI kit's snowflake in ice blue, the same snow as the card. */
  const artOf=(id:string)=>id==='need:cold'?{icon:'',kit:'snow' as const,kitColor:'#2e9bd6'}
    :{icon:glyphs[id]??itemIcon(id),image:doc.project.economy?.items.find(i=>i.id===id)?.image};
  const bubbleView=(b:Bubble):HeadBubble=>{
    switch(b.kind){
      case 'alert':return {alert:true};
      /* Wants to talk: three dots forming and clearing, never the speech emoji.
         Important talk always keeps the little red dot on the balloon. */
      case 'talk':return {dots:true,...b.important?{badge:'' as const}:{}};
      case 'need':return {icons:[artOf(b.item)]};
      case 'missing':return {icons:b.items.map(artOf),badge:'?'};
      case 'full':return {icons:[artOf('need:bag')],badge:'✕'};
      case 'escaped':return {icons:[{icon:'🐟'}],badge:'✕'};
      case 'worn':return {icons:b.items.map(artOf),badge:'!'};
      case 'work':return {icons:[{icon:b.icon,image:b.image}],progress:b.progress};
      case 'sleep':return {icons:[{icon:'💤'}]};
      case 'words':return {text:b.text};
      case 'dots':return {dots:true};
      default:return {icons:[{icon:b.text}]};
    }
  };
  /** Over the visitor's head: the item they ask for, or the mission they want and how far it goes. */
  const guestBubble=(guest:{wish?:{item:string};mission?:Goal}):HeadBubble|undefined=>{
    if(guest.wish)return {icons:[artOf(guest.wish.item)],badge:'?' as const};
    const goal=guest.mission,m=game!.visitorMission();if(!goal||!m)return undefined;
    const art=goal.icon?{icon:goal.icon}:goal.items?.[0]?artOf(goal.items[0]):{icon:'❗'};
    return {icons:[art],badge:(m.done?'!':'?') as '!'|'?',...(m.done?{}:{progress:m.have/m.count})};
  };
  // Reuse the Phaser outline and existing speech bubbles. Scan nearby targets only a few times per second.
  let guideAt=0,guideCache:ReturnType<Game['discoveryGuide']>,guideTarget:string|undefined,guidePoint:{x:number;y:number;name:string}|undefined,guideSpeaker:string|undefined,guideSpeech='',guideUntil=0,guideKey='',guideContext='';
  const guide=()=>{
    if(!game||!playerPrefs().discoveryHints||titleShowing||intro||booting||eventRunning()||visits.show||visitCelebration||visitDialog||fogScene||menu.open)return undefined;
    const now=performance.now(),g=game,context=(g.focus.card??'')+':'+(hud?.orderAgent()??'');if(now<guideAt&&context===guideContext)return guideCache;guideAt=now+650;guideContext=context;
    const h=g.discoveryGuide();guideCache=h;guideTarget=undefined;guidePoint=undefined;
    const people=g.characters().filter(c=>!c.hidden&&(g.observer||c.id!==g.playerId)),who=people.find(c=>c.id===g.focus.card)??people[0];if(!h||!who){guideKey='';return h;}
    const model=g.modelOf(who.id)?.id??who.id;
    if(h.kind==='select'||(!g.focus.card&&['order','wood','stone','bag'].includes(h.kind)))guideTarget='a:'+who.id;
    if(h.item&&hud?.orderAgent()){
      const near=(o:Point)=>Math.abs(o.x-who.x)<24&&Math.abs(o.y-who.y)<24&&!g.foggy(o.x,o.y),matches=(o:{id:string;interaction:string})=>g.actionAt(o.id,o.interaction)?.gives.some(x=>x.item===h.item);
      // Prefer loose things the resident can collect without first needing a tool.
      const loose=g.gatherTargets('coletar',near).filter(matches),candidates=loose.length?loose:[...g.gatherTargets('cortar',near),...g.gatherTargets('minerar',near)].filter(matches);
      const o=candidates.sort((a,b)=>Math.hypot(a.x-who.x,a.y-who.y)-Math.hypot(b.x-who.x,b.y-who.y))[0],p=o&&g.map.packProps?.find(q=>'tag-p-'+q.id===o.id);if(p&&o){guideTarget='p:'+p.id+'@'+p.x+','+p.y;guidePoint={x:o.x,y:o.y,name:doc.project.economy?.items.find(i=>i.id===h.item)?.name??'Recolher'};}
    }
    if(h.kind==='craft'){const b=g.buildSites().find(b=>b.done&&b.building.id===(doc.project.settings?.firstSteps?.bench??'bancada'));if(b){const p=g.map.packProps?.find(p=>p.id===b.id);if(p){guideTarget='p:'+p.id+'@'+p.x+','+p.y;guidePoint={x:p.x,y:p.y,name:b.building.name};}}}
    const key=h.kind+':'+who.id;if(key!==guideKey){guideKey=key;guideSpeech=discoveryLine(progression?.guide,model,h.kind)??'';guideSpeaker=who.id;guideUntil=now+6500;}
    return h;
  };
  /** One pile per character, placed again every frame so it follows the camera. */
  const headFrame=()=>{
    const g=game!,box=canvas.getBoundingClientRect(),frame=viewport.getBoundingClientRect();
    heads.hide(!!hud?.covering());if(!box.width||!frame.width){nameTag.hide();return;}
    const cell=box.width/g.map.width,t=g.map.tileSize,prefs=playerPrefs(),now=performance.now();
    const hovered=intro&&!intro.camp?undefined:hover&&whoAt(hover.x,hover.y)?.id,chosen=intro&&!intro.camp?undefined:g.focus.card||undefined,list:Head[]=[];
    const colour=(part:'hover'|'selected'|'bottle')=>parseInt(lit(part).slice(1),16);
    /* The thing under the pointer and the one whose order buttons are open. */
    const thingKey=(id?:string)=>{const p=id?g.map.packProps?.find(q=>q.id===id):undefined;return p?'p:'+p.id+'@'+p.x+','+p.y:undefined;};
    const pointed=hover&&!hovered&&!menu.open&&!hud?.build?.placing()?thingKey(taggedAt(doc.project,g.map,hover.cell)??g.objectAt(hover.cell)??undefined):undefined,aimed=bubble?thingKey(target):undefined;
    const discovery=hud?.covering()||hud?.build?.active()?undefined:guide();
    const toolRecipient=!hud?.covering()&&!hud?.build?.active()&&!menu.open&&!eventRunning()&&prefs.discoveryHints?hud?.guidedRecipient():undefined;
    screenStage?.highlight([
      ...(discovery&&guideTarget?[{match:guideTarget,color:0xffcf48,pulse:prefs.motion,strength:6}]:[]),
      ...(aimed?[{match:aimed,color:colour('selected')}]:[]),
      ...(pointed&&pointed!==aimed?[{match:pointed,color:colour('hover')}]:[]),
      ...(chosen?[{match:'a:'+chosen,color:colour('selected')}]:[]),
      ...(hovered&&hovered!==chosen?[{match:'a:'+hovered,color:colour('hover')}]:[]),
      {match:'p:bottle-',prefix:true,color:colour('bottle'),pulse:prefs.motion,strength:5}]);
    for(const c of lastRaw){
      if(c.hidden)continue;
      const model=g.modelOf(c.id),sprite=model?.sprite,tall=sprite&&model?sprite.frames[0].h*sprite.anchor.y*model.scale/t:.6;
      const x=box.left-frame.left+(c.x+.5)*cell,feet=box.top-frame.top+(c.y+.5)*cell,talk=g.talkTo(c.id),fish=g.sim.fishing(c.id);
      if((scared.get(c.id)??0)<=now)scared.delete(c.id);
      const wear=c.id===g.playerId?{}:g.sim.wearOf(c.id),worn=Object.keys(wear).filter(t=>wear[t]>=1);
      const bubble=pickBubble({scared:scared.has(c.id)||fish?.phase==='reel',emote:acting.get(c.id)?.text,wantsTalk:!!talk?.important||!!talk&&!!g.request(c.id),canTalk:!!talk,
        need:alertOf(c.id)?.map(n=>n.item),missing:(c.needs??need.current(c.id))?.map(n=>n.item),escaped:fx.escaped(c.id),worn,work:workOf(c),daily:c.balloon});
      const guest=c.id===g.visitor?.id&&!visits.show?g.visitor:undefined;
      // Sleep and tiredness show as letters rising, not as a balloon (the light mode has no particles).
      const dozing=prefs.quality!=='leve'&&(bubble?.kind==='sleep'||bubble?.kind==='need'&&bubble.item==='need:tired');
      if(dozing)sleepers.add(c.id);else sleepers.delete(c.id);
      const points=g.sim.state().agents[c.id]?.train?.points,name=names().get(c.id)??c.name;
      list.push({id:c.id,discovery:toolRecipient===c.id||!!discovery&&guideTarget==='a:'+c.id,x,feet,top:feet-tall*cell,cell,name:prefs.showNames||c.id===chosen||c.id===hovered?name:undefined,bubble:guest?guestBubble(guest):bubble&&!dozing?bubbleView(bubble):discovery&&guideSpeaker===c.id&&now<guideUntil&&guideSpeech?{text:guideSpeech}:undefined,
        gains:loot.lines(c.id).map(l=>({key:l.item,text:'+'+l.count,art:artOf(l.item)})),star:hud&&points&&c.id===hovered&&(g.observer||c.id!==g.playerId)?name+': pontos para gastar':undefined});
    }
    heads.update(list,Math.max(.6,Math.min(frame.width/1280,frame.height/800))*prefs.uiScale/100);
    /* The name of one thing on the map: the clicked one at once, the pointed one after resting on it.
       Never two, never over a resident (their own name is already over the head). */
    const named=hud?.covering()||menu.open||eventRunning()||panning?undefined
      :namedThing(now,{picked:pickedName,pointed:restThing,since:restAt,delay:NAME_DELAY_MS});
    if(named)nameTag.show(named.name,box.left-frame.left+(named.x+.5)*cell,box.top-frame.top+named.y*cell-2);
    else if(discovery&&guidePoint&&!panning)nameTag.show(guidePoint.name,box.left-frame.left+(guidePoint.x+.5)*cell,box.top-frame.top+guidePoint.y*cell-2);
    else nameTag.hide();
  };
  app.repaint=()=>{draw();present();};
  canvas.append(floor,surface,night,air,above);
  /** The part of the map being painted, kept while the screen stays inside it so panning is cheap. */
  let seen:{x:number;y:number;w:number;h:number;scale:number;map:string}|undefined;
  /** While a CaptureFrame photo is being taken the loop stands still and the painted
   *  area is the photographed one, wherever on the map it lies. */
  let capturingPhoto=false,captureView:typeof seen;
  const frameView=()=>{
    if(captureView){seen=captureView;const map=game!.map;
      for(const layer of [floor,surface,night,air,above])Object.assign(layer.style,{left:seen.x/map.width*100+'%',top:seen.y/map.height*100+'%',width:seen.w/map.width*100+'%',height:seen.h/map.height*100+'%'});
      return seen;}
    const map=game!.map,parent=canvas.parentElement;if(!parent)return;
    const box=canvas.getBoundingClientRect(),vp=parent.getBoundingClientRect(),cell=box.width/map.width;if(!cell)return;
    const left=Math.max(0,Math.floor((vp.left-box.left)/cell)),top=Math.max(0,Math.floor((vp.top-box.top)/cell));
    const right=Math.min(map.width,Math.ceil((vp.right-box.left)/cell)),bottom=Math.min(map.height,Math.ceil((vp.bottom-box.top)/cell));
    const prefs=playerPrefs(),light=prefs.quality==='leve',sharp=Math.max(.25,Math.ceil(Math.min(light?1:2,cell*renderPixelRatio(devicePixelRatio||1,prefs.renderScale)/map.tileSize)*4)/4);
    if(!seen||seen.map!==game!.mapId||left<seen.x||top<seen.y||right>seen.x+seen.w||bottom>seen.y+seen.h||Math.abs(sharp-seen.scale)>.3||seen.w>right-left+14){
      const x=Math.max(0,left-3),y=Math.max(0,top-3),w=Math.min(map.width,right+3)-x,h=Math.min(map.height,bottom+3)-y;
      seen={x,y,w,h,map:game!.mapId,scale:Math.min(sharp,4096/(w*map.tileSize),4096/(h*map.tileSize))};
    }
    for(const layer of [floor,surface,night,air,above])Object.assign(layer.style,{left:seen.x/map.width*100+'%',top:seen.y/map.height*100+'%',width:seen.w/map.width*100+'%',height:seen.h/map.height*100+'%'});
    return seen;
  };
  /* The sky: daylight by the game clock, darker under rain; it changes gradually. */
  let sky='',skyAt=0,storm='' as '' |'rain'|'storm';
  const overcast=()=>game!.cloudy?'cloudy' as const:game!.weather;
  const skyNow=()=>{
    const rules=doc.project.settings?.sky;if(!rules)return '';
    let target=rules.dayNight?skyColor(game!.hour,overcast(),rules,game!.heatwave):skyColor(12,overcast(),rules,game!.heatwave);
    // Full-moon night: brighter and bluer, so the island reads under the moon.
    if(game!.fullMoon&&isNight(game!.hour,rules))target='#'+[1,3,5].map(k=>{const v=parseInt(target.slice(k,k+2),16),c=k===5?Math.min(255,v+30):k===3?Math.min(255,v+18):Math.min(255,v+8);return Math.round(c).toString(16).padStart(2,'0');}).join('');
    // Star-shower night: the shower lights the night itself, ambient up on
    // every channel (and bloom with it, in lightGrade) — not just a cooler tint.
    if(game!.meteorShower)target=meteorAmbient(target);
    const now=performance.now();
    if(!sky){sky=target;skyAt=now;}
    else if(now-skyAt>150){
      const step=Math.min(1,(now-skyAt)/2500);skyAt=now;
      sky='#'+[1,3,5].map(k=>{const a=parseInt(sky.slice(k,k+2),16),b=parseInt(target.slice(k,k+2),16),next=Math.round(a+(b-a)*step);return (next===a&&a!==b?a+Math.sign(b-a):next).toString(16).padStart(2,'0');}).join('');
    }
    return sky;
  };
  const rainNow=()=>{
    const rainbow=game!.devRainbow;
    if(rainbow!==undefined)screenStage?.rainbow?.(rainbow);
    const weather=game!.weather,want=weather==='clear'?'':weather;if(!doc.project.settings?.sky?.weather||want===storm||!canvas.parentElement)return;
    const ended=storm!=='';
    stopStorm?.();storm=want;stopStorm=want?startStorm(canvas.parentElement,()=>paused,{storm:want==='storm',sky:0,screen:()=>screenStage,fall:()=>rainSpeedFactor(speed,!playerPrefs().motion||playerPrefs().quality==='leve'),muffle:()=>menuPaused&&inside?.16:menuPaused?.28:inside?.22:1,audibleWhenPaused:()=>menuPaused}):undefined;
    // After a daytime rain: now and then a rainbow lingers on the screen for a few seconds.
    if(rainbow===undefined){
      if(want===''){if(ended&&!isNight(game!.hour,doc.project.settings?.sky))screenStage?.rainbow?.(rainbowAfterRain(doc.project.id,game!.day));}
      else screenStage?.rainbow?.(false);
    }
  };
  stage.head=(entityId,speaker)=>{
    const g=game!,who=actors(0).find(c=>entityId?c.id===entityId:c.name===speaker);
    if(who)talking={id:who.id,at:performance.now()};
    if(!who||!canvas.isConnected)return;
    const box=canvas.getBoundingClientRect(),cell=box.width/g.map.width;
    return {x:box.left+(who.x+.5)*cell,y:box.top+who.y*cell};
  };
  const update=()=>{
    const g=game!,state=g.sim.state();draw();
    if(!titleShowing&&!booting)scheduler.markDirty();
    // The level is for whoever builds the game: this panel is hidden in Play.
    const xp=g.experience(),level=xp?['Nível '+xp.level+' · '+Math.floor(xp.xp)+(xp.next?' / '+xp.next:'')+' XP (interno)']:[];
    logList.replaceChildren(...[...level,...log.slice(-6).reverse()].map(l=>h('li',{},l)));
    if(!state.agents[selected])selected=g.playerId;
    const agent=state.agents[selected],object=g.map.objects?.find(o=>o.id===target),type=g.rules.objectTypes.find(t=>t.id===object?.type);
    const give=(fn:()=>void)=>{if(paused)return;try{fn();update();}catch(e){app.message(e);}};
    info.replaceChildren(
      h('h2',{},`${names().get(selected)??''} · mapa ${g.mapId}`),h('p',{className:'muted'},`turno ${state.world.tick}`),
      ...doc.rules.attributes.map(a=>h('div',{className:'row'},a.id,h('progress',{max:a.max,value:agent.attributes[a.id]??a.initial}),String(agent.attributes[a.id]??a.initial))),
      h('p',{},'Inventário: '+(Object.entries(agent.inventory).filter(x=>x[1]).map(([k,v])=>`${k} ×${v}`).join(', ')||'vazio')),
      h('p',{},'Habilidades: '+(TRADES.flatMap(k=>{const l=levelOfTrade(agent.train,k.id);return l?[`${k.name} nv ${l}`]:[];}).join(', ')||'nenhuma')),
      ...(Object.keys(agent.states).length?[h('p',{},'Estados: '+Object.entries(agent.states).map(([k,v])=>`${k}=${v}`).join(', '))]:[]));
    if(!orders)return;
    info.append(h('h2',{},object&&type?type.label:'Ordens: clique num objeto'),
      h('div',{className:'row'},...(object&&type?type.interactions.flatMap(a=>[
        h('button',{type:'button',onclick:()=>give(()=>{g.sim.order({kind:'interact',agentId:selected,objectId:object.id,interaction:a.id,priority,repeat});})},a.label),
        h('button',{type:'button',onclick:()=>give(()=>{g.sim.order({kind:'interact',objectId:object.id,interaction:a.id,priority,repeat});})},a.label+' (qualquer um)')]):[])),
      h('ul',{},...state.orders.slice(-8).reverse().map(o=>{const i=o.input;return h('li',{},`${i.kind==='move'?`ir para ${i.x},${i.y}`:i.kind==='fish'?`pescar em ${i.waterX},${i.waterY}`:i.kind==='build'?`construir ${i.siteId}`:`${i.interaction} em ${i.objectId}${i.repeat>1?` (${o.completed}/${i.repeat})`:''}`} · ${o.status}${o.reason?': '+o.reason:''} `,
        o.status==='queued'||o.status==='active'?iconButton('erase','Cancelar ordem',()=>{g.sim.cancel(o.seq);update();}):null);})));
  };
  const run=async(eventId:string,owner?:string)=>{
    if(!eventId||eventRunning())return;
    const recipe=doc.recipes.find(r=>r.id===eventId),skippable=!!recipe?.skippable;
    let skip:HTMLElement|undefined;
    // A skippable cutscene (like the new house) offers a "Pular": click anywhere on the corner layer to end it at once.
    if(skippable){skip=h('div',{className:'intro-layer'},h('button',{type:'button'},'Pular'));skip.addEventListener('click',()=>{eventRunner().skip();});viewport.append(skip);}
    try{await playEvent(eventId,doc.recipes,entityIds(doc.project),line=>{
      // Ambient light is shown on the test screen; other camera effects are listed.
      const light=/^luz ambiente (#\w+)/.exec(line);if(light){ambient=light[1];draw();}
      log.push(line);
    },owner);}catch(e){app.message(e);}
    finally{
      skip?.remove();
      // If the scene was skipped, the recipe never reached camera.reset / cutscene off: put the screen back.
      effects.cutscene(false);
      if(eventCam){eventCam=undefined;camFollow='';const view=seeing(),g=game;if(g&&view&&cam.placed){const people=g.characters().filter(c=>!c.hidden),at=g.observer&&people.length?{x:people.reduce((n,c)=>n+c.x,0)/people.length,y:people.reduce((n,c)=>n+c.y,0)/people.length}:g.position;cam.tzoom=TILE.start;camLook(cam,view,g.map,at.x+.5,at.y+.5);}}
    }
    if(saveRequested){saveRequested=false;scheduler.notify('milestone');}
    if(canvas.isConnected)update();
  };
  /** A resident just got a house: close the window and play their short celebration, with the cutscene's tune. */
  const houseCutscene=async(owner:string)=>{
    const id=doc.recipes.some(r=>r.id==='casa-nova-'+owner)?'casa-nova-'+owner:doc.recipes.some(r=>r.id==='casa-nova')?'casa-nova':undefined;
    if(!id)return;
    const tune=doc.project.settings?.cutsceneMusic;
    hud?.show(undefined);
    if(tune)playMusic(tune);
    try{await run(id,owner);}finally{if(tune)music();}
  };
  const authoredItem=(id:string)=>doc.project.economy?.items.find(i=>i.id===id);
  const itemName=(id:string)=>{const entry=authoredItem(id);return (entry?fishDisplay(entry).name:fishArt(id)?.name)??({madeira:'Madeira',pedra:'Pedra',planta:'Planta'} as Record<string,string>)[id]??id;};
  const itemIcon=(id:string)=>authoredItem(id)?.icon??fishArt(id)?.icon??({madeira:'🪵',pedra:'🪨',planta:'🌿'} as Record<string,string>)[id]??'📦';
  const itemView=(id:string)=>({name:itemName(id),icon:itemIcon(id),image:authoredItem(id)?.image??fishArt(id)?.image});
  /** The task being looked at in the card: its place lights up on the map. */
  let shownTask:{who:string;id:number}|undefined;
  const taskBox=()=>{
    const t=shownTask&&game!.tasksOf(shownTask.who).find(t=>t.id===shownTask!.id);if(!t)return undefined;
    const {width,height}=game!.map,{x,y,w,h}=t.area;return {a:{x:Math.max(0,x),y:Math.max(0,y)},b:{x:Math.min(width,x+w)-1,y:Math.min(height,y+h)-1}};
  };
  const TASK_GLYPH:Record<string,'basket'|'hammer'|'pin'|'gift'|'moon'>={coletavel:'basket',recolher:'basket','colher-fruta':'basket',construir:'hammer',ir:'pin',descansar:'moon'};
  const TASK_NAME:Record<string,string>={construir:'Construir',ir:'Ir até lá',pescar:'Pescar',rocar:'Roçar',preparar:'Preparar solo',descansar:'Descansar'};
  const tasksOf=(id:string)=>game!.tasksOf(id).map(t=>{
    const item=t.item??doc.rules.tools?.[t.action],name=TASK_NAME[t.action]??doc.rules.objectTypes.flatMap(x=>x.interactions).find(a=>a.id===t.action)?.label??game!.rules.objectTypes.flatMap(x=>x.interactions).find(a=>a.id===t.action)?.label??game!.rules.pot?.recipes.find(r=>r.id===t.action)?.label??(mixItems(t.action)?t.item?itemName(t.item):'Cozinhar':'Tarefa');
    return {id:t.id,name,...(item?{item}:{glyph:TASK_GLYPH[t.action]??'basket' as const}),left:t.left,progress:t.progress,stuck:t.stuck,resting:t.resting};});
  const bagOf=(id:string)=>Object.entries(game!.sim.state().agents[id]?.inventory??{}).filter(x=>x[1]>0)
    .map(([item,count])=>({id:item,...itemView(item),wear:game!.sim.wearOf(id)[item],locked:game!.sim.state().agents[id]?.locked?.[item]??0,count}));
  /* The autosave table, watched on the game state: a new day, a resident
     who just arrived, a region that opened, a milestone reached. */
  let seenDay=game!.day,seenResidents=residentCount(),
    seenFog=game!.fogClosed().length,seenMilestones=game!.milestoneView()?.reached??0;
  const watchAutosave=()=>{
    if(titleShowing||booting||!game)return;
    const day=game.day,residents=residentCount(),fog=game.fogClosed().length,
      milestones=game.milestoneView()?.reached??0;
    if(day>seenDay)scheduler.notify('new-day');
    if(residents>seenResidents)scheduler.notify('resident');
    if(fog<seenFog)scheduler.notify('unlock');
    if(milestones>seenMilestones)scheduler.notify('milestone');
    seenDay=day;seenResidents=residents;seenFog=fog;seenMilestones=milestones;
  };
  /* Notification producers that watch state instead of events: milestone
     news (discovery popup), finished buildings (the first house is a
     discovery), new shop offers, special weather and friendship levels.
     The first pass only takes the baseline, so loading a save never
     announces the past. */
  const watchNotifications=(now:number)=>{
    if(!game||titleShowing||booting||now-noticeWatchAt<400)return;
    noticeWatchAt=now;
    const g=game,view=g.milestoneView(),benchId=doc.project.settings?.firstSteps?.bench??'bancada';
    if(view?.news)notify({key:`milestone:${view.reached}:${view.news.name}`,kind:'discovery',
      title:'Marco alcançado: '+view.news.name,icon:view.list[view.reached-1]?.icon??'🏁',
      detail:view.news.unlocked.length?'Novidades liberadas para a ilha.':undefined,
      lines:view.news.unlocked,priority:10});
    for(const news of g.progressNews())notify({...news,priority:8});
    const done=g.buildSites().filter(b=>b.done);
    const shop=doc.project.economy?.shop;
    const offers=new Set(shop?g.shopNow(shop).offers.map(o=>o.item):[]);
    const people=g.characters().filter(c=>!c.hidden);
    const bonds=new Map<string,number>();
    for(let i=0;i<people.length;i++)for(let j=i+1;j<people.length;j++){
      const a=people[i],b=people[j];
      bonds.set(a.id+'|'+b.id,g.friendship(a.id,b.id));
    }
    const houses=done.filter(b=>b.building.shelter).length;
    const bench=done.some(b=>b.building.id===benchId);
    const before=noticeWatch;
    const rareWater=g.rareWatersNow().map(w=>w.id).join('|');
    noticeWatch={builds:new Set(done.map(b=>b.id)),offers,weather:g.weather,heat:g.heatwave,
      meteors:g.meteorShower,bonds,houses,bench,rareWater};
    if(!before)return;
    // A water in its rare state (docs/FISHING: waters[].rare): one gentle notice, naming the water, never the fish.
    if(rareWater&&before.rareWater!==rareWater)
      notify({key:`rareWater:${rareWater}:${g.day}:${Math.floor(g.hour)}`,kind:'top',
        title:g.rareWatersNow().map(w=>w.rare?.name??w.name).join(', '),
        detail:'Repare na água: ela mudou por um tempo.',icon:'✨',priority:5});
    for(const site of done){
      if(before.builds.has(site.id))continue;
      const image=site.building.pack&&site.building.prop?thumb(site.building.pack,site.building.prop):undefined;
      if(site.building.id===benchId&&!before.bench)
        notify({key:'discovery:first-bench',kind:'discovery',title:'Agora podemos fabricar!',
          detail:'A bancada abriu novas tarefas e a coleta ao redor.',lines:['Fabricação','Segunda tarefa','Coleta contínua'],image,icon:'🔨',priority:9});
      else if(site.building.shelter&&before.houses===0)
        notify({key:'discovery:first-house',kind:'discovery',title:'Primeira casa pronta',
          detail:site.building.name+' — agora dá para morar de verdade na ilha.',image,icon:'🏠',priority:9});
      else notify({key:`built:${site.id}`,kind:'top',title:'Construção concluída',
        detail:site.building.name,image,icon:'icon:hammer'});
    }
    for(const item of offers){
      if(before.offers.has(item))continue;
      const v=itemView(item);
      notify({key:`shop:${item}`,kind:'top',title:'Novo produto na Loja',detail:v.name,
        image:v.image,icon:v.icon});
    }
    if(g.weather==='storm'&&before.weather!=='storm')
      notify({key:`weather:storm:${g.day}:${Math.floor(g.hour)}`,kind:'top',
        title:'Tempestade chegando',detail:'Melhor procurar abrigo.',icon:'⛈️',priority:3});
    if(g.heatwave&&!before.heat)
      notify({key:`weather:heat:${g.day}`,kind:'top',title:'Onda de calor',
        detail:'Sol forte hoje: sombra e água ajudam.',icon:'☀️'});
    if(g.meteorShower&&!before.meteors)
      notify({key:`weather:meteors:${g.day}`,kind:'top',title:'Chuva de estrelas',
        detail:'Olhe para o céu esta noite.',icon:'🌠'});
    const LEVEL=[[90,'Melhor amigo'],[50,'Amigo'],[20,'Colega']] as const;
    for(const [pair,points] of bonds){
      const was=before.bonds.get(pair);if(was===undefined)continue;
      const level=LEVEL.find(([at])=>points>=at&&was<at);
      if(!level)continue;
      const [a,b]=pair.split('|');
      const nameOf=(id:string)=>people.find(c=>c.id===id)?.name??id;
      notify({key:`bond:${pair}:${level[0]}`,kind:'top',
        title:`${nameOf(a)} e ${nameOf(b)}: ${level[1].toLowerCase()}s`,
        detail:'A amizade deles cresceu.',image:g.modelOf(a)?.portrait,icon:'icon:heart'});
    }
  };
  const handle=async(events:GameEvent[])=>{
    for(const e of events){
      if(e.type==='region.entered'){log.push(`entrou em ${e.regionId}`);if(e.eventId)await run(e.eventId,e.regionId);}
      else if(e.type==='event.trigger')await run(e.eventId,e.owner);
      else if(e.type==='action.effect')void actionEffect(e.effectId,e.entityId);
      else if(e.type==='items.collected'){scheduler.markDirty();scheduler.notify('collect');loot.add(e.entityId,e.at,e.items,e.from);for(const i of e.items){const rarity=doc.project.economy?.items.find(x=>x.id===i.item)?.rarity;
        if(rarity==='raro'||rarity==='lendario'){particles.burst(e.entityId,'stars');
          const v=itemView(i.item);
          notify({key:`rare:${i.item}`,kind:'top',
            title:(rarity==='lendario'?'Achado lendário: ':'Achado raro: ')+v.name,
            detail:(names().get(e.entityId)??e.entityId)+' encontrou.',image:v.image,icon:v.icon,priority:4});}}for(const i of e.items)if(i.item==='pedra')particles.disturb(e.at.x,e.at.y,'pedra');else if(game!.map.objects&&doc.project.economy?.items.find(x=>x.id===i.item)?.category==='other')particles.disturb(e.at.x,e.at.y,'planta');log.push((names().get(e.entityId)??e.entityId)+' pegou '+e.items.map(i=>itemName(i.item)+' +'+i.count).join(', '));}
      else if(e.type==='startle'){hops.set(e.entityId,performance.now()+340);alarm(e.entityId);}
      else if(e.type==='nature.sting'){particles.swarm(e.entityId,2.5);sounds.play('escapou',600);app.message((names().get(e.entityId)??e.entityId)+' levou picada!');log.push('picada');}
      else if(e.type==='nature.swarm'){const who=e.entityId;particles.chase(who,9.5,()=>{hops.set(who,performance.now()+340);sounds.play('escapou',600);},e.returns?{x:e.at.x+1.05,y:e.at.y-.9}:undefined);sounds.play('escapou');app.message('As abelhas estão atrás de '+(names().get(e.entityId)??e.entityId)+'!');log.push(e.returns?'abelhas atrás, depois voltam pra colmeia':'colmeia caiu, abelhas vão embora');}
      else if(e.type==='nature.ants'){particles.scatter(e.at.x,e.at.y);log.push('formigueiro destruído');}
      else if(e.type==='nature.critter')particles.disturb(e.at.x,e.at.y,'pedra');
      else if(e.type==='items.missing'){need.add(e.entityId,e.items);sounds.play('falta',400);log.push((names().get(e.entityId)??e.entityId)+' precisa de '+e.items.map(i=>itemName(i.item)).join(', '));}
      else if(e.type==='prop.transition'){propFx.push({source:e.source,direction:e.direction,started:performance.now()});particles.disturb(e.source.x,e.source.y,'tree');particles.thud(e.source.x,e.source.y,e.direction,.54);sounds.play('arvore-cai');treeLands(e.source);}
      else if(e.type==='map.entered'){scheduler.notify('travel');music();loot.clear();growth.clear();bolt.clear();need.clear();propFx.length=0;log.push('foi para '+e.mapId);}
      // One game hour is one real minute, and a resident covers about 1.8 cells a second.
      else if(e.type==='walk.long'){const hours=Math.max(.5,Math.round(e.tiles/108*2)/2);app.message(`${names().get(e.entityId)??e.entityId} vai longe: cerca de ${String(hours).replace('.',',')}h de caminhada só de ida.`);}
      else if(e.type==='train.xp')growth.add(e.entityId,e.at);
      else if(e.type==='train.points'){growth.party(e.entityId);hops.set(e.entityId,performance.now()+340);if(wiring.audio)chime([660,880,1110,1320],.14);app.message(`${names().get(e.entityId)??e.entityId} ganhou 100 pontos para evoluir. Abra a ficha.`);}
      else if(e.type==='order.failed'){log.push('não deu: '+e.reason);
        const falhou=game!.sim.state().orders.find(o=>o.seq===e.seq),who=falhou?.assignee??falhou?.input.agentId;
        if(e.reason==='mochila cheia'&&who){need.add(who,[{item:'need:bag',count:1}]);sounds.play('falta',400);}
        /* Deu por falta depois da espera: a ordem saiu da fila e sobe um aviso no topo, pelo
           gerenciador central (o mesmo dos marcos, da loja e do clima), com a foto do que faltou.
           O passo igual que esperava atrás saiu junto; o aviso diz quantos foram. */
        if(e.unmet){
          const nome=names().get(e.unmet.entityId)??e.unmet.entityId;
          const acao=falhou&&falhou.input.kind==='interact'?game!.actionAt(falhou.input.objectId,falhou.input.interaction):undefined;
          const falta=e.unmet.items[0],arte=falta?itemView(falta.item):undefined;
          const oQue=arte?.name?arte.name.toLowerCase():falta?.item??'o que faltou';
          const verbo=acao?.label?acao.label.toLowerCase():'cumprir a ordem';
          const quantos=e.unmet.dropped>1?` · ${e.unmet.dropped} ordens iguais saíram da fila`:'';
          notify({key:`unmet:${e.unmet.entityId}:${falta?.item??''}`,kind:'top',
            title:`${nome} não conseguiu ${verbo}`,detail:`porque não tem ${oQue}${quantos}`,
            image:arte?.image,icon:arte?.icon,priority:2});
          log.push(`${nome} não conseguiu ${verbo}: falta ${oQue}`);
        }}
      else if(e.type==='recipe.learned')particles.burst(e.entityId,'stars'),log.push('Receita nova: '+(game!.rules.pot?.recipes.find(r=>r.id===e.recipe)?.label??e.recipe));
      else if(e.type==='recipe.hint'){
        // The balloon shows the thing it lacked.
        if(e.item){need.add(e.entityId,[{item:e.item,count:1}]);log.push((names().get(e.entityId)??e.entityId)+': com '+itemName(e.item)+', isto ficava ótimo');}
        else log.push((names().get(e.entityId)??e.entityId)+': isto virava um prato na '+(game!.rules.objectTypes.find(t=>t.id===Object.entries(game!.rules.pot!.stations).find(([,places])=>places.includes(e.place!))?.[0])?.label??'outra estação'));
      }
      else if(e.type==='level.up')log.push('Chegou ao nível '+e.level);
      else if(e.type==='gather.ended'){const line=(names().get(e.entityId)??e.entityId)+' parou: '+e.reason;log.push(line);app.message(line);}
      else if(e.type==='tool.worn'){const text=(names().get(e.entityId)??e.entityId)+' precisa consertar: '+itemName(e.item).toLowerCase();log.push(text);app.message(text);}
      else if(e.type==='cook.burnt'){sounds.play('escapou');log.push((names().get(e.entityId)??e.entityId)+' queimou o prato');}
      else if(e.type==='fish.missed'){fx.missed(e.entityId);sounds.play('escapou');
        const text=e.item?itemName(e.item)+' escapou de '+(names().get(e.entityId)??e.entityId):'o peixe escapou';log.push(text);if(e.item)app.message(text);}
    }
    if(canvas.isConnected)update();
  };
  /** The ground trembles as the trunk lands, only for a tree in view. */
  const treeLands=(at:Point)=>{
    const force=doc.project.settings?.camera?.fallShake;if(!force||!playerPrefs().motion)return;
    setTimeout(()=>{if(seen&&!paused&&canvas.isConnected&&at.x>=seen.x&&at.y>=seen.y&&at.x<=seen.x+seen.w&&at.y<=seen.y+seen.h)screenStage?.shake(force,260);},540);
  };
  const menu=h('dialog',{className:'sim-menu ui-overlay'}) as HTMLDialogElement;
  /** The bolt falls where the player is looking. */
  const lightning=()=>{
    if(!seen||!game!.strikeDue)return;
    const hit=game!.strike({x:seen.x+seen.w/2,y:seen.y+seen.h/2});if(!hit)return;
    propFx.push({source:hit.source,direction:hit.direction,started:performance.now()+160});
    bolt.strike(hit.at,canvas.parentElement,()=>screenStage?.ready?screenStage:undefined);particles.disturb(hit.source.x,hit.source.y,'tree');particles.thud(hit.source.x,hit.source.y,hit.direction,.7);sounds.play('arvore-cai');rumble('raio');
    for(const id of hit.scared){hops.set(id,performance.now()+340);alarm(id);}
    app.message('Um raio derrubou uma árvore!');update();
  };
  /** The night goes by in a few seconds: real turns, many per frame, until someone wakes or the day breaks. */
  let skipping=false;const nightVeil=h('div',{className:'night-veil',onclick:()=>{skipping=false;}});let nightShown=0;
  const skipNight=async()=>{
    if(skipping){skipping=false;return;}
    const g=game!;if(paused||eventRunning()||!g.nightSkippable)return;
    skipping=true;viewport.append(nightVeil);requestAnimationFrame(()=>nightVeil.classList.add('on'));hud?.update();
    try{
      while(skipping&&game===g&&canvas.isConnected&&!paused&&!eventRunning()&&g.nightSkippable){
        const events:GameEvent[]=[],until=performance.now()+30;
        // An event stops the rush at once, so it plays at the hour it happened.
        do events.push(...g.tick());while(performance.now()<until&&g.nightSkippable&&!events.some(e=>e.type==='event.trigger'||e.type==='region.entered'));
        if(events.length)await handle(events);
        // The clock is redrawn now and then: its buttons must hold still long enough to be pressed.
        if(performance.now()-nightShown>400){nightShown=performance.now();hud?.update();}
        await new Promise(done=>setTimeout(done,16));
      }
    }catch(e){app.message(e);}
    skipping=false;scheduler.notify('night-skip');watchAutosave();
    nightVeil.classList.remove('on');setTimeout(()=>{if(!skipping)nightVeil.remove();},500);hud?.update();
  };
  /* Menus do not pause: inventory, shop, house and build screens keep time running.
     Only the explicit pause stops it; dialogue keeps its rule, except an event
     waiting on the shop screen, which is a market visit. */
  const step=async()=>{if(!booting&&!skipping&&!(intro&&!intro.camp)&&!visits.show&&!visitDialog&&!visitCelebration&&(!eventRunning()||hud?.shopping())&&!paused)try{
    /* Modo de teste: o passo do jogador anda por turno (tempo fixo), não pelo relógio da tela. */
    if(testMode&&input){
      const vx=(input.isDown('right')?1:0)-(input.isDown('left')?1:0),vy=(input.isDown('down')?1:0)-(input.isDown('up')?1:0);
      if(vx||vy){const r=game!.walk(vx,vy,TICK_MS/1000,input.isDown('run'));if(r.events.length)void handle(r.events);}
    }
    const here=()=>visits.watch(game!.visitor,id=>game!.characters().some(c=>c.id===id));here();await handle(game!.tick());here();scheduler.markDirty();watchAutosave();moods();lightning();hud?.update();workSounds();}catch(e){app.message(e);}};
  /** Who has chips or sparks flying this turn. */
  const striking=new Map<string,NonNullable<NonNullable<NonNullable<Parameters<typeof particles.draw>[1]['work']>[number]>['kind']>>(),sleepers=new Set<string>();
  /** Tool strokes and fishing, from what each character is doing this turn. */
  const workSounds=()=>{
    const sim=game!.sim,orders=sim.state().orders;
    striking.clear();
    for(const c of game!.characters()){
      sounds.fishing(c.id,sim.fishing(c.id)?.phase);
      if(c.eating){sounds.eat(c.id);continue;}
      if(sim.activity(c.id).state!=='working')continue;
      const input=orders.find(o=>o.status==='active'&&o.assignee===c.id)?.input;
      const doing=input?.kind==='interact'?input.interaction:input?.kind==='build'?'construir':undefined,bits=doing?doc.project.settings?.workParticles?.find(r=>r.interactions.some(i=>i.endsWith('*')?doing.startsWith(i.slice(0,-1)):i===doing))?.kind:undefined;if(bits)striking.set(c.id,bits);
      if(input?.kind==='interact')sounds.work(c.id,input.interaction);else if(input?.kind==='build')sounds.work(c.id,'construir');
    }
  };
  const act=async()=>{
    const result=game!.interact();
    if(result.kind==='event'){
      if(game!.characters().some(c=>c.id===result.owner))game!.face(result.owner,'player');
      await run(result.eventId,result.owner);
    }
    else{log.push(result.kind==='order'?result.label+'…':result.reason);update();}
  };
  // Same menus as the game, so pause and inventory can be tried here.
  const ui=uiOf(doc.project);
  const openMenu=(id:string)=>{
    const screen=ui.screens.find(s=>s.id===id&&s.kind==='menu');if(!screen)return;
    const g=game!,agent=g.sim.state().agents[g.playerId];
    const view=renderScreen(ui,screen,(a:ButtonAction)=>{
      if(a.kind==='screen'){openMenu(a.target);return;}
      menu.close();
      if(a.kind==='event')void run(a.target);
      else if(a.kind!=='resume')bar.querySelector<HTMLButtonElement>(`[data-menu=${a.kind}]`)?.click();
    },translatorFor(doc.project));
    view.update({name:names().get(g.playerId)??'',map:g.mapId,title:doc.project.title,inventory:agent?.inventory??{},
      attributes:doc.rules.attributes.map(a=>({id:a.id,value:agent?.attributes[a.id]??a.initial,max:a.max}))});
    menu.replaceChildren(view.root);if(!menu.open)menu.showModal();menu.querySelector('button')?.focus();
  };
  const pauseScreen=ui.screens.find(s=>s.kind==='menu'&&s.openWith==='menu');
  // Games with the HUD use the engine's fixed pause menu, unless the project drew its own.
  const fixedPause=!!doc.project.economy&&(!pauseScreen||JSON.stringify(pauseScreen)===JSON.stringify(defaultUi().screens.find(s=>s.id===pauseScreen.id)));
  const stopTest=()=>{menuPaused=false;timePaused=false;paused=false;stopSimulation();if(document.fullscreenElement)void document.exitFullscreen();app.go('scene');};
  /* Fades and cutscenes own the controls: no pause, no ESC, no orders, no
     camera until they finish — pausing mid-fade used to hide the veil and
     drop the player back half-transitioned. The offered Pular button is
     the one way out. Pausing before or after is untouched. */
  const fadePhase=()=>{
    if(intro&&!titleUp&&(intro.ms<900||intro.ms>=INTRO.dim&&intro.ms<INTRO.clear))return true;
    const show=visits.show;
    return show?.kind==='arrive'&&show.ms>=ARRIVAL.camp&&show.ms<ARRIVAL.clear;
  };
  const controlsLocked=()=>transitionLock.active||booting||loading||opening
    ||!!intro&&!titleUp||!!visits.show||!!visitCelebration||!!fogScene;
  const openPause=()=>{
    if(controlsLocked()||hud?.busy())return;
    menuPaused=true;paused=true;start();
    // Next turn of the event loop: the key that asked for pause must not close it right away.
    if(fixedPause){setTimeout(()=>hud?.show('pause'));return;}
    if(pauseScreen){openMenu(pauseScreen.id);return;}
    menu.replaceChildren(h('div',{className:'panel'},
      h('h2',{},'Pausa'),
      h('button',{type:'button',onclick:()=>{menu.close();menuPaused=false;paused=timePaused;start();}},'Continuar'),
      ...(app.player?[]:[h('button',{type:'button',className:'danger',onclick:()=>{menu.close();stopTest();}},'Sair do teste')])));
    if(!menu.open)menu.showModal();menu.querySelector('button')?.focus();
  };
  loopRef.openPause=openPause;
  listeners=new AbortController();
  addEventListener('error',e=>{devErrors.push(String(e.message||'erro'));
    if(devErrors.length>20)devErrors.shift();},{signal:listeners.signal});
  addEventListener('unhandledrejection',e=>{
    devErrors.push('promessa: '+String(e.reason));
    if(devErrors.length>20)devErrors.shift();},{signal:listeners.signal});
  listeners.signal.addEventListener('abort',()=>ambience.stop());
  document.addEventListener('fullscreenchange',()=>{
    if(!document.fullscreenElement&&canvas.isConnected&&!menu.open)openPause();
  },{signal:listeners.signal});
  addEventListener('blur',()=>{if(playerPrefs().pauseOnBlur&&canvas.isConnected&&!menu.open&&!paused&&!eventRunning())openPause();},{signal:listeners.signal});

  // Camera: close to the characters, zoom with limits, smooth pan by
  // screen edge, WASD/arrows, the right analog stick or a finger.
  const cam=Object.assign(createMapCamera(),{keys:new Set<string>(),mx:-1,my:-1});
  /** While a cutscene drives the camera, the player's panning waits and the view glides to the target. */
  let eventCam:{x:number;y:number;zoom:number}|undefined;
  const viewSize=()=>({w:canvas.parentElement?.clientWidth??0,h:canvas.parentElement?.clientHeight??0});
  const seeing=()=>{const view=viewSize();return view.w&&view.h?view:undefined;};
  /** `.world` is the box of the whole map: the pointer and the HUD anchors are read from it. */
  const frameCam=()=>{
    const view=seeing();if(!view||!cam.placed)return;
    const box=mapBox(cam,view,game!.map);
    Object.assign(canvas.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'});
  };
  addEventListener('keydown',e=>{if(canvas.isConnected&&!controlsLocked())cam.keys.add(e.key.toLowerCase());},{signal:listeners.signal});
  addEventListener('keyup',e=>cam.keys.delete(e.key.toLowerCase()),{signal:listeners.signal});
  canvas.addEventListener('wheel',e=>{e.preventDefault();if(controlsLocked()||menu.open||hud?.covering())return;const view=seeing();const box=canvas.parentElement!.getBoundingClientRect();if(view)glideZoom(cam,view,game!.map,e.deltaY<0?1.1:.9,e.clientX-box.left,e.clientY-box.top);},{passive:false});
  // Edge scroll only over the map itself, so reaching for a HUD button does not move the camera.
  addEventListener('pointermove',e=>{if(e.pointerId===TAP_POINTER||e.pointerType==='touch')return;const map=canvas.contains(e.target as Node)||e.target===canvas.parentElement;cam.mx=map?e.clientX/innerWidth:-1;cam.my=map?e.clientY/innerHeight:-1;},{signal:listeners.signal});
  document.documentElement.addEventListener('pointerleave',()=>{cam.mx=cam.my=-1;},{signal:listeners.signal});
  /** The first look is at the people, not at the middle of the sea. */
  const placeCam=()=>{
    const view=seeing();if(cam.placed||!view)return;
    const g=game!,people=g.characters().filter(c=>!c.hidden);
    const at=g.observer&&people.length?{x:people.reduce((n,c)=>n+c.x,0)/people.length,y:people.reduce((n,c)=>n+c.y,0)/people.length}:g.position;
    /* While fog is still closed, the first look sits a little farther north, toward it,
       so the closed part of the island is part of the opening view. */
    const north=g.fogClosed().length?2:0;
    cam.tzoom=TILE.start;camLook(cam,view,g.map,at.x+.5,at.y+.5-north,true);cam.placed=true;
  };
  /** The resident the camera goes along with, until the player moves it. */
  /** Who a cutscene camera goes along with; the player's own follow mode is game.focus.following. */
  let camFollow='';
  const moveCam=(seconds:number)=>{
    placeCam();const view=seeing();if(!view||!cam.placed||controlsLocked()||menu.open||drag||panning||hud?.covering())return; // A menu on screen owns the arrows: camera stays put. Paused world, free camera.
    if(eventCam){ease(cam,view,game!.map,seconds);return;}
    let dx=(cam.keys.has('d')||cam.keys.has('arrowright')?1:0)-(cam.keys.has('a')||cam.keys.has('arrowleft')?1:0);
    let dy=(cam.keys.has('s')||cam.keys.has('arrowdown')?1:0)-(cam.keys.has('w')||cam.keys.has('arrowup')?1:0);
    // Com a mão arrastando o mapa, esta função nem roda: a vista é dela.
    if(cam.mx>=0&&cam.mx<.04)dx-=1;if(cam.mx>.96)dx+=1;
    if(cam.my>=0&&cam.my<.04)dy-=1;if(cam.my>.96)dy+=1;
    const pad=navigator.getGamepads?.()[0];
    if(pad){const ax=pad.axes[2]??0,ay=pad.axes[3]??0;if(Math.abs(ax)>.18)dx+=ax;if(Math.abs(ay)>.18)dy+=ay;}
    if(dx||dy){camFollow='';if(game!.focus.exitFollow())hud?.update();}
    const along=game!.focus.following||camFollow;
    if(along){const who=lastList.find(c=>c.id===along);if(who)lookAt(who.x,who.y);}
    panBy(cam,view,game!.map,dx*850*seconds,dy*700*seconds);ease(cam,view,game!.map,seconds);
  };
  let last=0,cell='',warmed=0,visualDeadline=0,visualLimit=0;
  let screenStage:MapStage|undefined,worldDraw:WorldDraw|undefined,listedRepaint=-1,stageFailed=false;
/* ---- Relevo com luz (normal maps) do projeto (`settings.relief`) --------------------------------
   Genérico: o jogo diz qual arte veste qual mapa normal e com que força (material, família e o
   multiplicador do perfil visual ativo); aqui o mapa é carregado do `media/` do jogo e entregue à
   tela, que prende o mapa na textura e acende só o que está perto de uma luz. */
const reliefFiles=new Map<string,{image:HTMLImageElement;ready:boolean}>();
let reliefSign='';
function reliefFileOf(path:string){
  let file=reliefFiles.get(path);
  if(!file){
    const image=new Image();file={image,ready:false};reliefFiles.set(path,file);
    image.onload=()=>{file!.ready=true;reliefSign='';};
    image.src=mediaUrl(path);
  }
  return file.ready?file.image:undefined;
}
function syncRelief(project:Parameters<typeof reliefOf>[0]&Parameters<typeof activeVisual>[0]){
  if(!screenStage)return;
  const config=reliefOf(project);
  const scale=(activeVisual(project)?.profile.relief??100)/100;
  const plan=config?reliefPlan(config,scale):undefined;
  const materials=new Map<string,{normal:HTMLImageElement;intensity:number}>();
  if(plan)for(const [art,entry] of plan.entries){
    const image=reliefFileOf(entry.normal);
    if(image)materials.set(art,{normal:image,intensity:entry.intensity});
  }
  const sign=plan?[...materials].map(([art,m])=>art+':'+m.intensity).join('|')+'|'+plan.radius+'|'+plan.max:'';
  if(sign===reliefSign)return;
  reliefSign=sign;
  screenStage.relief(plan&&materials.size?{scale:1,radius:plan.radius,max:plan.max,materials}:undefined);
}
  /* Opening scene: a black veil with a skip button over the view; the camera follows the newcomer. */
  const veil=h('div',{className:'intro-layer',hidden:true});
  const endIntro=()=>{intro=undefined;music();stopIntroRain?.(true);stopIntroRain=undefined;veil.remove();viewport.classList.remove('in-intro');cam.placed=false;shown.clear();/* On the island at last: the newcomer is selected, card open, talk lit. */if(game){selected=game.playerId;choose(game.playerId);hud?.update();}};
  const arrive=()=>{
    const g=game!,at=doc.project.settings!.start!.intro!.walk;
    intro!.camp=true;shown.clear();stopIntroRain?.(true);stopIntroRain=undefined;
    // Still under the black veil: the sky becomes the game's morning at once, no dawn to watch.
    sky='';skyAt=0;
    try{g.sim.order({kind:'move',agentId:g.playerId,x:at.x,y:at.y,priority:60});}catch(e){app.message(e);}
  };
  const playIntro=(seconds:number)=>{
    if(titleUp)return true;
    const plan=doc.project.settings?.start?.intro;if(!intro||!plan)return false;
    // Paused, the veil steps aside so the pause menu can be used.
    veil.hidden=paused&&!fadePhase();viewport.classList.toggle('in-intro',!paused||fadePhase());
    if(!paused)intro.ms+=seconds*1000;
    // The storm dies down with the fade out and is gone, silent, before the camp fades in.
    // The handle stays, so that arriving cuts whatever a slow machine has not faded yet.
    if(intro.ms>=INTRO.dim)stopIntroRain?.();
    else if(!booting&&!intro.camp&&intro.ms<INTRO.dim&&!stopIntroRain&&viewport.isConnected)stopIntroRain=startStorm(viewport,()=>paused,{storm:true,sky:0,first:1.4,screen:()=>screenStage});
    let f=introFrame(plan,intro.ms);
    if(f.done){endIntro();return false;}
    if(f.camp&&!intro.camp)arrive();
    if(intro.ms>=INTRO.clear)music();
    veil.style.backgroundColor='rgba(0,0,0,'+f.black.toFixed(3)+')';
    placeCam();if(!cam.placed)return true;
    const g=game!,at=intro.camp?shown.get(g.playerId)??g.position:{x:f.actor.x,y:f.actor.y-2};
    cam.tzoom=TILE.start;camLook(cam,viewSize(),g.map,at.x+.5,at.y+.5,true);
    return true;
  };
  /** Both visits and the welcome celebration use the existing camera and cutscene veil. */
  let before:typeof cam|undefined;
  const sceneEnd=()=>{if(before)Object.assign(cam,before);before=undefined;veil.remove();viewport.classList.remove('in-intro');};
  /* Arrival and departure go through the central queue: they wait out the
     visit scene itself and are delivered right after, never over it. */
  const announceVisit=(name:string,joined:boolean,id?:string)=>{
    notify({key:`visitor:${id??name}:${joined?'joined':'left'}:${game!.day}`,kind:'top',
      title:joined?`${name} agora mora aqui!`:`${name} foi embora`,
      image:id?game!.modelOf(id)?.portrait:undefined,icon:'icon:people',priority:5});
  };
  const visitModel=(id:string)=>game!.modelOf(id)?.id??doc.project.scene.entities.find(e=>e.id===id)?.model??id;
  const finishVisit=(show?:VisitShow)=>{sceneEnd();if(show?.kind==='leave')announceVisit(show.who.name,false,show.who.id);};
  const playVisit=(seconds:number)=>{
    const show=visits.show,celebration=visitCelebration;
    if(!show&&!celebration){if(before)sceneEnd();return;}
    if(intro||fogScene||visitDialog||document.querySelector('dialog[open]'))return;
    if(game!.mapId!==doc.project.scene.id){if(show)finishVisit(visits.end());if(celebration){visitCelebration=undefined;announceVisit(celebration.name,true,celebration.id);}return;}
    if(!before){
      before={...cam};veil.replaceChildren(h('button',{type:'button',onclick:()=>{if(visitCelebration){visitCelebration=undefined;}finishVisit(visits.end());}},'Pular'));viewport.append(veil);
      if(celebration){particles.burst(celebration.id,'hearts');hops.set(celebration.id,performance.now()+340);announceVisit(celebration.name,true,celebration.id);}
      else if(show?.kind==='leave'){
        const line=visitLine(visitLines,visitModel(show.who.id),'leave');
        notify({key:`visitor:${show.who.id}:leaving:${game!.day}`,kind:'top',title:show.who.name,
          detail:line,image:game!.modelOf(show.who.id)?.portrait,icon:'icon:people',priority:5});
      }
    }
    veil.hidden=paused&&!fadePhase();viewport.classList.toggle('in-intro',!paused||fadePhase());
    if(celebration){
      if(!paused)celebration.ms+=seconds*1000;
      if(celebration.ms>=2400){visitCelebration=undefined;sceneEnd();return;}
      const actor=game!.characters().find(c=>c.id===celebration.id);if(actor){placeCam();cam.tzoom=TILE.start;camLook(cam,viewSize(),game!.map,actor.x+.5,actor.y+.5,true);}
      veil.style.backgroundColor='transparent';return;
    }
    const finished=!paused?visits.advance(seconds*1000):undefined;
    if(finished){finishVisit(finished);return;}
    const f=visits.frame();if(!f){sceneEnd();return;}
    veil.style.backgroundColor='rgba(0,0,0,'+f.black.toFixed(3)+')';
    placeCam();if(!cam.placed)return;
    cam.tzoom=TILE.start;camLook(cam,viewSize(),game!.map,f.actor.x+.5,f.actor.y+.5,true);
  };
  /* Fog over parts of the map (settings.fog): Phaser draws it; here, one warning on first coming
     near each and a short scene when one lifts. Clicking anywhere skips the scene. */
  const fogSay=h('div',{className:'sim-fog-say',hidden:true}),fogVeil=h('div',{className:'intro-layer'},h('button',{type:'button'},'Pular'));
  type FogReveal=NonNullable<ReturnType<Game['takeFogReveal']>>;
  let fogScene:{at:number;said:boolean;from:{x:number;y:number;zoom:number};reveal:FogReveal}|undefined,fogSayUntil=0,fogLooked=0;
  const FOG={arrive:1.5,lift:4.6,say:2.4,back:7.4,end:8.6};
  const endFogScene=(snap:boolean)=>{
    if(!fogScene)return;const {from}=fogScene;fogScene=undefined;fogVeil.remove();viewport.classList.remove('in-intro');
    cam.tzoom=from.zoom;camLook(cam,viewSize(),game!.map,from.x,from.y,snap);
  };
  fogVeil.addEventListener('click',()=>{endFogScene(true);fogSay.hidden=true;});
  const fogLift=()=>fogScene?Math.max(0,Math.min(1,(fogScene.at-FOG.arrive)/FOG.lift)):1;
  const fogFrame=(now:number,seconds:number)=>{
    const g=game!,view=viewSize();
    if(!doc.project.settings?.fog||!view.w)return;
    if(fogScene&&(fogScene.reveal.fog.map??doc.project.scene.id)!==g.mapId){fogScene=undefined;fogVeil.remove();viewport.classList.remove('in-intro');fogSay.hidden=true;}
    if(!fogSay.isConnected)viewport.append(fogSay);
    const say=(who:string|undefined,text:string,ms:number)=>{
      const person=who?g.characters().find(c=>c.id===who):undefined,face=who&&g.modelOf(who)?.portrait;
      fogSay.replaceChildren(...face?[h('img',{src:face,alt:''})]:[],h('div',{},...person?[h('b',{},person.name)]:[],h('span',{},text)));
      fogSay.hidden=false;fogSayUntil=now+ms;
    };
    if(now>fogSayUntil)fogSay.hidden=true;
    if(!fogScene&&!paused&&!visits.show&&!visitCelebration&&!visitDialog){const reveal=g.takeFogReveal();if(reveal)fogScene={at:0,said:false,from:{x:cam.tx,y:cam.ty,zoom:cam.tzoom},reveal};}
    if(fogScene){
      // Paused, the veil steps aside so the pause menu can be used.
      if(!fogVeil.isConnected)viewport.append(fogVeil);
      fogVeil.hidden=paused;viewport.classList.toggle('in-intro',!paused);
      if(!paused)fogScene.at+=seconds;
      const {at:t,from,reveal}=fogScene,path=reveal.fog.look??[reveal.fog.area[0]];
      if(t<FOG.back){
        const k=fogLift()*(path.length-1),i=Math.min(path.length-1,Math.floor(k)),a=path[i],b=path[i+1]??a;
        cam.tzoom=Math.min(from.zoom,TILE.start);camLook(cam,view,g.map,a.x+(b.x-a.x)*(k-i),a.y+(b.y-a.y)*(k-i));
      }else{cam.tzoom=from.zoom;camLook(cam,view,g.map,from.x,from.y);}
      if(!fogScene.said&&t>FOG.say){fogScene.said=true;say(reveal.who,reveal.text,5400);}
      if(t>=FOG.end)endFogScene(false);
      return;
    }
    if(!paused&&!intro&&now-fogLooked>400){
      fogLooked=now;
      for(const fog of g.fogClosed()){
        if(g.fogWarned(fog))continue;
        const grid=fogGrid(fog,g.map.width,g.map.height),near=g.characters().find(p=>!p.hidden&&nearFog(grid,Math.round(p.x),Math.round(p.y),3)),said=near&&g.warnFog(fog,near.id);
        if(said){say(said.who,said.text,5000);break;}
      }
    }
  };
  /* The camera never advances above closed fog: its top edge stops at the fog front, taking
     every column on screen into account (a band of fog stays in sight, so the edge is seen).
     Looking only at the middle column let it slip north through an open area and then across
     over a closed one beside it. The fog scene itself and the opening are exempt, they travel
     to look at it. */
  const clampFogCam=()=>{
    if(intro||fogScene||!cam.placed)return;const view=seeing(),fronts=closedFogFronts();if(!view||!fronts)return;
    cam.ty=Math.max(cam.ty,fogCameraTop(fronts,cam.tx,view.w/cam.tzoom)+view.h/2/cam.tzoom);
    cam.y=Math.max(cam.y,fogCameraTop(fronts,cam.x,view.w/cam.zoom)+view.h/2/cam.zoom);
  };
  const loop=(now:number)=>{
    if(capturingPhoto){last=now;frame=requestAnimationFrame(loop);return;}
    /* Behind the title the game only waits: no clock, no drawing, no Phaser
       rendering under a screen nobody can see. It wakes on the choice. */
    if(titleUp&&(!booting||screenStage?.ready)){last=now;screenStage?.rest(true);
      padCursor.frame(0,false,look);frame=requestAnimationFrame(loop);return;}
    const limit=playerPrefs().frameLimit;
    if(limit!==visualLimit){visualLimit=limit;visualDeadline=0;}
    const deadline=frameDeadline(now,visualDeadline,limit);
    if(deadline===undefined){frame=requestAnimationFrame(loop);return;}
    visualDeadline=deadline;
    const seconds=last?Math.min(.1,(now-last)/1000):0;last=now;
    devFrames++;if(now-devFpsAt>=1000){devFps=devFrames;devFrames=0;devFpsAt=now;}
    /* Five minutes of active play asks for an autosave; a waiting one goes
       as soon as the moment is consistent again (dialogue/cutscene over). */
    if(!booting&&!paused&&!titleShowing&&!intro){activePlayMs+=seconds*1000;scheduler.tick(seconds*1000);}
    if(consistentMoment())scheduler.momentConsistent();
    watchNotifications(now);notices?.update();
    if(canvas.isConnected&&seen&&now-warmed>(playerPrefs().quality==='leve'?350:120)){warmed=now;warmScene(doc.project,game!.map,seen,{x:cam.tx-cam.x,y:cam.ty-cam.y});}
    if(menu.open||!canvas.isConnected)padCursor.frame(0,false,look);
    if(canvas.isConnected){
      const vx=(input?.isDown('right')?1:0)-(input?.isDown('left')?1:0),vy=(input?.isDown('down')?1:0)-(input?.isDown('up')?1:0);
      if(!testMode&&(vx||vy)&&!booting&&!paused&&!hud?.busy()&&!hud?.placingItem()&&!hud?.build?.active()&&!eventRunning()&&!visits.show&&!visitCelebration&&!visitDialog&&!document.querySelector('dialog[open]')){
        try{const result=game!.walk(vx,vy,seconds,input?.isDown('run'));if(result.events.length)void handle(result.events);}catch(e){app.message(e);}
        const here=game!.mapId+game!.position.x+','+game!.position.y;if(here!==cell){cell=here;update();}
      }
      if(!booting&&!paused&&!intro)parallels?.sync(game!.parallelPages(),now);
      if(!booting&&!paused&&!intro&&!eventRunning()&&!document.querySelector('dialog[open]')){const due=game!.poll();if(due.length)void handle(due);}
      if(!hud?.orderAgent()||paused||eventRunning()||menu.open)tip.hidden=true;
      pointerLook();if(!playIntro(booting?0:seconds))moveCam(booting?0:seconds);playVisit(booting?0:seconds);fogFrame(now,booting?0:seconds);clampFogCam();frameCam();draw(seconds,false);airFrame(seconds);effectFrame();atmosphere(seconds,now);present();place();syncOrderHold();hud?.frame();headFrame();
      padCursor.frame(seconds,!menuPaused&&!eventRunning()&&!hud?.busy()&&!hud?.build?.placing(),look);
    }
    frame=requestAnimationFrame(loop);
  };
  /** Hands what was painted to the Phaser screen. */
  const present=()=>{
    perf.draws++;
    const view=seeing();if(!screenStage?.ready)return;
    const map=game!.map;
    // Closed fog is presented first and unconditionally, new game included: it never waits
    // on the camera being placed, the painted area or the world listing.
    const fogs=game!.fogClosed().map(f=>({id:f.id,grid:fogGrid(f,map.width,map.height),lift:0})),opening=fogScene?.reveal.fog;
    if(opening&&fogLift()<1)fogs.push({id:opening.id,grid:fogGrid(opening,map.width,map.height),lift:fogLift()});
    screenStage.fog(fogs.length?{areas:fogs,tile:map.tileSize}:undefined);
    if(!view||!cam.placed||!seen)return;
    const area={x:seen.x,y:seen.y,w:seen.w,h:seen.h};
    for(const [name,layer,version] of [['ground',floor,floor.dataset.sign??''],['surface',surface,repaint],['night',night,night.dataset.sign??''],['above',above,repaint]] as const){
      const on=layer.style.display!=='none'&&!(name==='surface'&&!surfaceMark.painted)&&!(name==='above'&&!aboveMark.painted);screenStage.show(name,on);
      // The area is the one the picture was painted for, kept until it is painted again.
      if(on){const key=version+':'+layer.width+'x'+layer.height;if(key!==sent[name]?.key)sent[name]={key,area};screenStage.paint(name,layer,sent[name].area,key);}
    }
    if(worldDraw&&listedRepaint!==repaint){
      listedRepaint=repaint;
      const items=worldDraw.active?worldDraw.items:[],marks=worldDraw.active?worldDraw.marks:[];
      perf.worldListings++;perf.worldItems+=items.length;perf.marksListed+=marks.length;
      screenStage.world(items);screenStage.marks(marks);
      screenStage.fires(worldDraw.active?worldDraw.fires:[],worldDraw.map);screenStage.night(worldDraw.active?worldDraw.light:undefined);
    }
    screenStage.freeze(paused);
    screenStage.camera(mapBox(cam,view,map),view,map.width,map.tileSize);
  };
  const sent:Record<string,{key:string;area:{x:number;y:number;w:number;h:number}}>={};
  const start=()=>{clearInterval(timer);if(testMode){timer=0;return;}timer=paused?0:window.setInterval(()=>void step(),speed);};
  loopRef.start=start;
  const playButton=()=>iconButton(timePaused?'play':'pause',timePaused?'Continuar':'Pausar o tempo',()=>{if(controlsLocked())return;timePaused=!timePaused;paused=timePaused||menuPaused;start();app.render();});
  // Same action map as the game; the mouse selects on the map.
  const controls=controlsOf(doc.project);
  const directions=['up','down','left','right'];
  input=new Input(controls,{ignore:'input,select,textarea',press:action=>{
    if(titleUp||saveScreen||controlsLocked())return;
    if(dialogInput(document.getElementById('dialogue') as HTMLDialogElement,action))return;
    if(hud?.takes(action))return;
    if(menu.open){if(action==='cancel'||action==='menu')menu.close();else dialogInput(menu,action);return;}
    if(action==='cancel'){if(eventRunning())cancelEvent();else openPause();return;}
    if(action==='menu'&&fixedPause){if(!eventRunning())openPause();return;}
    if(menuPaused||eventRunning())return;
    const opens=ui.screens.find(s=>s.kind==='menu'&&s.openWith===action);
    if(opens){openMenu(opens.id);return;}
    // Directions are read every frame by the loop.
    if(directions.includes(action))return;
    if(action==='interact'){if(!game!.observer)void act();}
    else if(!paused){const custom=controls.actions.find(x=>x.id===action);if(custom?.eventId&&custom.when!=='release')void run(custom.eventId);}
  },release:action=>{if(controlsLocked())return;const custom=controls.actions.find(x=>x.id===action);if(!paused&&custom?.eventId&&custom.when==='release'&&!eventRunning())void run(custom.eventId);}});
  // Small buttons over the head of the clicked character; clicking elsewhere lets it go on.
  let bubble:HTMLElement|undefined,spotMenu:HTMLElement|undefined;
  /** Closing the card. Selection never held the resident, so this only
   * ends the picking (and a brief alert hold); talk and order holds are
   * released by closing that talk or order. */
  const release=()=>{spotMenu?.remove();spotMenu=undefined;bubble?.remove();bubble=undefined;game!.closeCard();game!.releaseHold('order');};
  /** The small buttons over the head go along with the resident walking. */
  const place=()=>{
    if(!bubble)return;
    const g=game!,who=shown.get(g.focus.card);
    if(!who){release();return;}
    const cell=canvas.getBoundingClientRect().width/g.map.width;
    bubble.style.left=canvas.offsetLeft+(who.x+.5)*cell+'px';bubble.style.top=canvas.offsetTop+(who.y+.25)*cell+'px';
  };
  /** Conversar: an arrival greeting or authored event first; otherwise the day's
   * conversation with choices, a loose line shown on its own. */
  const talkWith=async(id:string)=>{
    const g=game!,t=g.talkTo(id);if(!t||eventRunning())return;
    g.holdFor(id,'talk');
    try{await talkBody(id,t);}finally{g.releaseHold('talk');update();hud?.update();}
  };
  const talkBody=async(id:string,t:NonNullable<ReturnType<Game['talkTo']>>)=>{
    const g=game!;
    const greeting=t.important&&doc.project.settings?.start?.greeting?.[g.modelOf(id)?.id??id]===t.eventId;
    const seed=g.talked(id),{dialogue}=previewMessages();
    if(greeting){await run(t.eventId,t.owner);
      if(seed)await dialogue.show(names().get(id)??id,seed,undefined,id);
      hud?.update();return;}
    const gift=g.takePresent(id);
    try{
      if(seed)await dialogue.show(names().get(id)??id,seed,undefined,id);
      if(gift)await dialogue.show(gift.speaker,gift.line,undefined,id);
      else{
        const talk=g.conversation(id);
        if(!talk){await run(t.eventId,t.owner);}
        else if(!talk.choices.length){g.answerTalk(talk,'');await dialogue.show(talk.speaker,talk.text,undefined,id);}
        else{
          let out=g.answerTalk(talk,await dialogue.choose(talk.speaker,talk.text,talk.choices,undefined,id));
          if(out.items){
            let item='+',from=0;
            while(item==='+'){
              const more=out.items.length>6?[{id:'+',text:'Mais…'}]:[];
              item=await dialogue.choose(talk.speaker,out.ask!,[...out.items.slice(from,from+6),...more,{id:'',text:'Deixa pra lá'}],undefined,id);
              from=from+6<out.items.length?from+6:0;
            }
            out={lines:[!item?'Tudo bem, fica para depois.':g.runErrand(talk,item)?'Entregue! Deu certo.':'Hum... não caiu bem.']};
          }
          for(const line of out.lines)await dialogue.show(talk.speaker,line,undefined,id);
        }
      }
    }catch(e){app.message(e);}
    update();hud?.update();
  };
  /** Picking a resident opens their card, leaves their routine alone and
   * the camera follows them at once (moveCam reads focus.following); an
   * important alert holds them looking for a few seconds. Quiet re-picks
   * (an order just given) never re-hold. */
  const choose=(id:string,quiet=false)=>{
    spotMenu?.remove();spotMenu=undefined;bubble?.remove();bubble=undefined;
    const g=game!,important=!quiet&&(!!g.talkTo(id)?.important||!!g.request(id)||g.isSad(id));
    selected=id;g.select(id,important);
    const at=shown.get(id);if(at&&g.attending===id)at.facing='down';
    const card=h('div',{className:'npc-info'});card.hidden=true;
    bubble=h('div',{className:'npc-actions'},card,h('div',{},
      iconButton('open','Mochila',()=>{card.textContent='Mochila: '+(bagOf(id).map(i=>i.name+' ×'+i.count).join(', ')||'vazia');card.hidden=!card.hidden;}),
      iconButton('info','Info',()=>{card.textContent=(names().get(id)??id)+' · '+g.activityOf(id);card.hidden=!card.hidden;}),
      iconButton('book','Diálogo',()=>{void talkWith(id);})))
    // With the HUD, the card on the left replaces the small buttons.
    if(hud)bubble.style.display='none';
    canvas.parentElement?.append(bubble);place();hud?.update();
  };
  // While an order is being given, the cursor says what a click on water will do.
  /** While an order is being given, that resident waits looking at the
   * player; the moment order mode ends, they are let go. */
  const syncOrderHold=()=>{
    const g=game!,ordering=hud?.orderAgent();
    if(ordering){if(g.attending!==ordering||g.focus.reason!=='order')g.holdFor(ordering,'order');}
    else if(g.focus.reason==='order')g.releaseHold('order');
  };
  const usesOf=(object:{type:string}|undefined)=>object?interactionsOf(game!.rules,object.type):[];
  /** Watering and removing a plant are symbols, never written options. */
  const actionGlyph=(id:string,label='')=>{const said=(id+' '+label).toLowerCase();
    return /regar/.test(said)?'water' as const:/(remover|arrancar)/.test(said)&&/planta/.test(said)?'remove-plant' as const:undefined;};
  /** What the character being ordered could do at this cell. A new kind of order adds its label here. */
  const actionAt=(p:{x:number;y:number}):string=>{
    const g=game!,site=g.buildAt(p);
    if(site){
      const at=g.buildSites().find(s=>s.id===site);if(!at?.done)return '🔨 Construir';
      const uses=g.actionsAt('tag-p-'+site);
      return at.building.market?'🛍️ '+at.building.name:at.building.recycle?'♻️ Reciclar':uses.some(a=>a.recipe)?station(uses).glyph+' '+station(uses).verb:'';
    }
    const placed=g.placementAt(p);
    if(placed)return g.placementActions(placed.id).some(a=>a.recipe)?station(g.placementActions(placed.id)).glyph+' '+station(g.placementActions(placed.id)).verb:g.placementActions(placed.id).map(a=>a.label).join(' · ')||(g.placementStatus(placed.id)??'');
    if(isWater(g.map,p))return '🎣 Pescar';
    const art=taggedAt(doc.project,g.map,p);
    const uses=usesOf(g.map.objects?.find(o=>o.id===art)??g.map.objects?.find(o=>key(o)===key(p)));
    return uses.some(a=>a.recipe)?station(uses).glyph+' '+station(uses).verb:uses.map(a=>a.label).join(' · ');
  };
  // The cursor says what a click here will do.
  const cursors=createCursors(action=>{const item=game?.rules.tools?.[action];return doc.project.economy?.items.find(i=>i.id===item)?.image;});
  let looked=0;
  /* The name of what sits on the map: the pointed thing waits the while, the clicked one shows at once. */
  type NamedThing={id:string;name:string;x:number;y:number};
  let restOn='',restAt=0,restThing:NamedThing|undefined,pickedName:NamedThing|undefined;
  const thingName=(cell:Point):NamedThing|undefined=>{
    const found=game!.nameAt(cell);
    // The anchor is part of the name: resting on another leaf of the same tree keeps it, another tree changes it.
    return found?{id:'n:'+found.kind+':'+found.name+'@'+found.x.toFixed(2)+','+found.y.toFixed(2),name:found.name,x:found.x,y:found.y}:undefined;
  };
  /* Trees whose drawn art covers a point, nearest first. Only props near the
     point are looked up, so this stays cheap on a whole island of trees. */
  let treeDefsFor:unknown,treeDefs=new Map<string,PropDef>();
  const treesAt=(x:number,y:number)=>{
    const packs=doc.project.packs;
    if(packs!==treeDefsFor){treeDefsFor=packs;treeDefs=new Map();
      for(const k of packs??[])for(const d of k.props)if(isTreeProp(d))
        treeDefs.set(k.id+':'+d.id,d);}
    const found:{key:string;bounds:ReturnType<typeof propDrawBounds>;baseY:number}[]=[];
    for(const p of game!.map.packProps??[]){
      if(Math.abs(p.x-x)>5||p.y<y-2||p.y>y+7)continue;
      const def=treeDefs.get(p.pack+':'+p.prop);if(!def)continue;
      const bounds=propDrawBounds(def,p.x+(p.dx??0),p.y+(p.dy??0));
      if(x>=bounds.left&&x<bounds.left+bounds.w&&y>=bounds.top&&y<bounds.bottom)
        found.push({key:p.id+'@'+p.x+','+p.y,bounds,baseY:p.y});
    }
    return found.sort((a,b)=>b.baseY-a.baseY);
  };
  /** The tree under the mouse, for the repaint key: moving over open ground
   *  repaints nothing, entering or leaving a canopy repaints once. */
  const treeUnder=(x:number,y:number)=>treesAt(x,y)[0]?.key;
  /** Whoever is hidden behind the tree at this point: the click goes through
   *  the faded canopy and lands on them, even above their head. */
  const whoBehindTree=(x:number,y:number)=>{
    const people=game!.characters().filter(c=>!c.hidden&&!c.inside)
      .map(c=>({id:c.id,at:shown.get(c.id)??c}));
    for(const tree of treesAt(x,y)){
      const hit=actorBehindTree(people.map(c=>({id:c.id,x:c.at.x,y:c.at.y})),{x,y},tree.bounds,tree.baseY);
      if(hit)return people.find(c=>c.id===hit.id);
    }
    return undefined;
  };
  const whoAt=(x:number,y:number)=>game!.characters().filter(c=>!c.hidden&&!c.inside).map(c=>({id:c.id,at:shown.get(c.id)??c}))
    .filter(c=>Math.abs(x-c.at.x-.5)<.45&&y>c.at.y-.15&&y<c.at.y+1).sort((a,b)=>b.at.y-a.at.y)[0]??whoBehindTree(x,y);
  const padCursor=createPadCursor(canvas);listeners.signal.addEventListener('abort',()=>padCursor.dispose());
  /** Something to rest or sleep on: a bench, a sleeping bag. */
  const restsOn=(o?:{type:string})=>!!o&&(o.type==='tag-banco'||o.type in (game!.rules.needs?.rest.beds??{}));
  const look=():string=>{
    const g=game!;
    if(panning)return 'grabbing';
    if(hud?.gifting())return cursors('gift');
    if(!hover||eventRunning()||menu.open||hud?.busy()||hud?.holding())return cursors('normal');
    if(hud?.build?.placing())return cursors('normal','',hud.build.invalid());
    if(hud?.placingItem())return cursors('normal');
    const p=hover.cell,who=whoAt(hover.x,hover.y),site=g.buildAt(p),id=g.objectAt(p);
    const guest=!visits.show&&g.mapId===doc.project.scene.id?g.visitor:undefined;
    if(guest&&visitorAt(guest.spot,hover.x,hover.y))return cursors('hand');
    const art=taggedAt(doc.project,g.map,p),object=g.map.objects?.find(o=>o.id===art)??g.map.objects?.find(o=>key(o)===key(p));
    if(!hud?.orderAgent())return cursors(who||site||id||usesOf(object).length||restsOn(object)?'hand':'normal');
    if(drag&&key(drag.a)!==key(drag.b))return cursors('area');
    if(site||g.emptyPlot(p))return cursors('hand');
    if(!id&&isWater(g.map,p))return cursors('tool','pescar');
    const actions=(!g.placementAt(p)&&usesOf(object).length?usesOf(object):id?g.actionsAt(id):[]).map(a=>a.id);
    const tool=actions.find(a=>g.rules.tools?.[a]);
    if(tool)return cursors('tool',tool);
    if(actions.length)return cursors('hand');
    if(g.clearingCells(p,p).length)return cursors('tool','rocar');
    if(g.preparationCells(p,p).length)return cursors('tool','preparar');
    return cursors('normal','',!g.canWalk(p));
  };
  const pointerLook=()=>{
    const now=performance.now();if(now-looked<80)return;looked=now;
    const view=canvas.parentElement;if(!view)return;
    canvas.style.cursor=look();
    const gift=hud?.gifting();view.style.setProperty('--cur-normal',cursors(gift?'gift':'normal'));view.style.setProperty('--cur-hand',cursors(gift?'gift':'hand'));
  };
  canvas.onpointerleave=()=>{tip.hidden=true;over=undefined;hover=undefined;restOn='';restAt=0;restThing=undefined;pickedName=undefined;};
  canvas.onpointermove=e=>{
    const g=game!,edge=canvas.getBoundingClientRect(),size=edge.width/g.map.width;
    hover={cell:cellAt(canvas,e,g.map),x:(e.clientX-edge.left)/size,y:(e.clientY-edge.top)/size};
    /* A hand on the map moves the view; the press only becomes a click when it never really moved. */
    if(panning&&panning.id===e.pointerId){
      tip.hidden=true;over=undefined;
      const step=pressMove(panning,e.clientX,e.clientY),view=seeing();
      if(step&&view){camFollow='';if(g.focus.exitFollow())hud?.update();panNow(cam,view,g.map,-step.dx,-step.dy);draw();}
      return;
    }
    /* What the pointer rests on, and since when: its name only shows after the while. */
    const resting=hover&&!whoAt(hover.x,hover.y)?thingName(hover.cell):undefined;
    if(resting?.id!==restOn){restOn=resting?.id??'';restAt=performance.now();restThing=resting;}
    if(pickedName&&pickedName.id!==restOn)pickedName=undefined;
    if(hud?.build?.placing()){tip.hidden=true;const at=cellAt(canvas,e,g.map);if(e.buttons&1)hud.build.drag(at);else hud.build.endDrag();hud.build.hover(at);draw();return;}
    over=cellAt(canvas,e,g.map);
    if(hud?.placingItem()){tip.hidden=true;draw();return;}
    hud?.build?.focus(g.buildAt(cellAt(canvas,e,g.map))??'');
    if(drag&&drag.pointer===e.pointerId){tip.hidden=true;const at=cellAt(canvas,e,g.map);/* Area orders stop at 10x10: the frame simply stops growing. */drag.b={x:drag.a.x+Math.max(-9,Math.min(9,at.x-drag.a.x)),y:drag.a.y+Math.max(-9,Math.min(9,at.y-drag.a.y))};draw();return;}
    const who=hud?hud.orderAgent():g.focus.card||undefined,cell=cellAt(canvas,e,g.map);
    const canOrder=!!who&&(g.observer||who!==g.playerId)&&!paused&&!eventRunning()&&!menu.open&&!hud?.busy();
    const placed=canOrder?g.placementAt(cell):undefined;
    const watering=!!placed&&g.placementActions(placed.id).some(a=>actionGlyph(a.id,a.label)==='water');
    const label=canOrder&&!watering?actionAt(cell):'';
    if(!tip.isConnected)canvas.parentElement?.append(tip);
    tip.classList.toggle('icon-only',watering);
    if(watering)tip.replaceChildren(hudIcon('water',26,'#2470a0'));
    else{const lead=leadingIcon(label);if(lead.icon)tip.replaceChildren(iconNode(lead.icon,{size:22}),lead.text);else tip.textContent=label;}
    tip.hidden=!label&&!watering;
    tip.style.left=e.clientX+'px';tip.style.top=e.clientY+24+'px';
  };
  /** What a station makes, and the words for it: a fire cooks, a bench or kiln makes things. */
  const station=(actions:readonly {id:string}[])=>actions.some(a=>a.id.startsWith('receita'))?{glyph:'🍲',verb:'Cozinhar',title:'Receitas'}:{glyph:'🛠️',verb:'Fabricar',title:'Fabricar'};
  /** Names of the residents whose favourite this is, among those who are here. */
  const lovers=(models:readonly string[])=>game!.characters().filter(c=>models.includes(game!.map.entities.find(e=>e.id===c.id)?.model??c.id)).map(c=>c.name);
  const recipeBook=()=>{
    const g=game!,pot=g.rules.pot;if(!pot)return;
    return {sections:pot.sections??[],recipes:pot.recipes.map(r=>({...itemView(r.item),id:r.id,label:r.label,section:r.section,known:g.knows(r.id),loved:r.favoriteOf?lovers(r.favoriteOf):[],needs:r.needs.map(n=>({...itemView(n.item),count:n.count}))}))};
  };
  /** A piece of a pack on its own canvas. */
  const pieceCanvas=(ref:string)=>{
    const [packId,propId]=ref.split(':'),pack=doc.project.packs?.find(k=>k.id===packId),def=pack?.props.find(d=>d.id===propId),sheet=sheetOf(ref),size=pack?.tileSize??48;
    if(!def||!sheet)return;
    const c=document.createElement('canvas');c.width=def.w*size;c.height=def.h*size;
    const draw=()=>c.getContext('2d')!.drawImage(sheet as CanvasImageSource,def.x*size,def.y*size,c.width,c.height,0,0,c.width,c.height);
    if((sheet as HTMLImageElement).complete===false)(sheet as HTMLImageElement).addEventListener('load',draw,{once:true});else draw();
    return c;
  };
  /** Nature art for the book, cut once per piece and kept. */
  const natureArt=new Map<string,string>();
  const collectionBook=()=>game!.collectionBook().map(e=>{
    if(e.tab==='nature'&&e.ref){
      let image=natureArt.get(e.ref);
      if(!image){const c=pieceCanvas(e.ref);if(c&&c.width){try{image=c.toDataURL();natureArt.set(e.ref,image);}catch{/* sheet not ready */}}}
      return {...e,image};
    }
    const view=e.ref?itemView(e.ref):undefined;
    return {...e,image:e.image??view?.image,icon:view?.icon??e.icon,
      needs:e.needs?.map(n=>({...n,image:n.image??itemView(n.id).image}))};
  });
  /** The drawn fallback for the treasure map, when CaptureFrame cannot run (no WebGL). */
  const drawnMapPicture=()=>{
    const view=game!.bottlePicture();if(!view)return;
    const size=40,c=document.createElement('canvas'),pen=c.getContext('2d')!,colors:Record<string,string>={agua:'#4f9fd1',areia:'#e8d39a',grama:'#7fb85a','grama-alta':'#6aa347',terra:'#b08a5e',madeira:'#9c6b3f'};
    c.width=view.width*size;c.height=view.height*size;
    view.cells.forEach((kind,i)=>{pen.fillStyle=colors[kind];pen.fillRect(i%view.width*size,Math.floor(i/view.width)*size,size,size);});
    for(const p of view.props){const art=pieceCanvas(p.ref);if(!art)continue;const k=size/48,w=art.width*k,h=art.height*k;pen.drawImage(art,(p.x+.5)*size-w/2,(p.y+1)*size-h,w,h);}
    pen.strokeStyle='#b4231f';pen.lineWidth=7;pen.lineCap='round';const x=view.mark.x*size,y=view.mark.y*size;
    pen.beginPath();pen.moveTo(x+9,y+9);pen.lineTo(x+31,y+31);pen.moveTo(x+31,y+9);pen.lineTo(x+9,y+31);pen.stroke();
    return c;
  };
  /** The bottle map as a real CaptureFrame photo of the place, repainted for the
   *  photographed area first so it works with the chest far off screen. The red X
   *  is drawn on the photo; the parchment sepia is the card's own filter. */
  const capturedMapPicture=async()=>{
    const view=game!.bottlePicture();if(!view||!screenStage?.ready)return undefined;
    const area={x:view.left,y:view.top,w:view.width,h:view.height};
    capturingPhoto=true;captureView={...area,scale:1,map:game!.mapId};seen=captureView;drawn='';
    try{
      draw();present();
      const photo=await screenStage.capture(area,480,320);if(!photo)return undefined;
      const pen=photo.getContext('2d')!,at=captureMark(area,view.mark,480,320);
      pen.strokeStyle='#b4231f';pen.lineWidth=7;pen.lineCap='round';
      pen.beginPath();pen.moveTo(at.x-11,at.y-11);pen.lineTo(at.x+11,at.y+11);
      pen.moveTo(at.x+11,at.y-11);pen.lineTo(at.x-11,at.y+11);pen.stroke();
      return photo;
    }catch{return undefined;}
    finally{captureView=undefined;seen=undefined;drawn='';capturingPhoto=false;draw();present();}
  };
  const showMap=()=>{void capturedMapPicture().then(picture=>hud!.story({type:'map',picture:picture??drawnMapPicture()}));};
  /** Save thumbnail: the visible frame, centre-cropped, kept beside the
   *  slot in the save store so an old save simply has none. */
  captureThumb=async()=>{
    try{
      const photo=await screenStage?.captureVisible(320,180);
      return photo?.toDataURL('image/webp',.72);
    }catch{return undefined;/* a thumbnail never blocks saving */}
  };
  const showChest=(prize:{money:{currency:string;amount:number}[];items:Record<string,number>})=>{
    const currency=(id:string)=>doc.project.economy?.currencies.find(c=>c.id===id);
    const icon=(image:string|undefined,emoji:string)=>{if(!image)return iconNode(emoji,{size:48});const img=document.createElement('img');img.src=image;img.width=img.height=48;return img;};
    hud!.story({type:'chest',closed:pieceCanvas('utilidades:bau-fechado'),open:pieceCanvas('utilidades:bau-aberto'),prizes:[
      ...prize.money.map(m=>({node:icon(currency(m.currency)?.image,currency(m.currency)?.icon??'🪙'),label:'+'+m.amount})),
      ...Object.entries(prize.items).map(([id,n])=>{const v=itemView(id);return {node:icon(v.image,v.icon),label:v.name+(n>1?' ×'+n:'')};})]});
  };
  /** A click on the bottle, or on the spot the map marks. */
  const bottleClick=(p:Point)=>{
    const g=game!,opened=g.openBottle(p);
    if(opened){
      sounds.play('concha-pegar');
      if(opened.type==='map')showMap();else hud!.story({type:'letter',text:opened.text,learned:opened.recipe&&g.rules.pot?.recipes.find(r=>r.id===opened.recipe)?.label});
      return true;
    }
    const dug=g.buildAt(p)?undefined:g.dig(p);if(!dug)return false;
    if(dug.type==='full')hud!.story({type:'note',text:'O Inventário está cheio. O baú fica aberto esperando.'});else{sounds.play('coletar');showChest(dug.prize);}
    return true;
  };
  const bottleNews=()=>{
    for(const news of hud?game?.takeBottleNews()??[]:[]){
      if(news.type==='unearthed'){showChest(news.prize);continue;}
      sounds.play('concha-pegar');
      if(news.first)hud!.story({type:'note',text:'Os caranguejos trouxeram uma garrafa até a areia. Clique nela antes que eles a levem de volta.'});else app.message('Uma garrafa chegou à praia.');
    }
  };
  const openBook=(ordering:string,id:string,actions:Game['rules']['objectTypes'][number]['interactions'],finish:(fn:()=>unknown)=>()=>void)=>{
    const g=game!,words=station(actions);
    // What the queue will already use is not there to be used again.
    let bag:Record<string,number>={};
    const count=()=>{const used=g.reserved(ordering);bag=Object.fromEntries(Object.entries(g.sim.state().agents[ordering]?.inventory??{}).map(([i,n])=>[i,Math.max(0,n-(used[i]??0))]));};
    const order=(action:string)=>(times=1)=>finish(()=>g.orderPlacement(ordering,id,action,times))();
    const need=(r:{item:string;count:number})=>({...itemView(r.item),have:bag[r.item]??0,count:r.count}),pot=g.rules.pot;
    // A pot: ingredients are chosen freely, and the book fills up with what has been made.
    const cooks=pot&&actions.some(a=>pot.recipes.some(r=>r.id===a.id));
    const free=():CookBook=>{
      const of=new Map(pot!.recipes.map(r=>[r.id,r])),all=actions.filter(a=>a.recipe),known=[...all.filter(a=>of.has(a.id)&&g.knows(a.id)),...all.filter(a=>!of.has(a.id))],other='preparos',foods=potItems(pot!);
      return {next:make,slots:0,title:words.title,verb:words.verb,hidden:all.length-known.length,
        sections:[...pot!.sections??[],...(all.some(a=>!of.has(a.id))?[{id:other,label:'Preparos',icon:'🧂'}]:[])],
        recipes:known.map(a=>({...itemView(a.gives[0]?.item??''),id:a.id,label:a.label,section:of.has(a.id)?of.get(a.id)!.section:other,needs:a.requires.map(need),run:order(a.id),loved:of.get(a.id)?.favoriteOf?lovers(of.get(a.id)!.favoriteOf!):[]})),
        pot:{max:pot!.max,items:Object.entries(bag).filter(([i,n])=>n>0&&foods.has(i)).map(([i,have])=>({...itemView(i),id:i,have})),
          mix:items=>{const m=g.mix(id,items);if(!m)return undefined;const out=m.interaction.gives[0];
            return {...(g.knows(m.key)?{dish:{...itemView(out.item),count:out.count}}:{}),needs:m.interaction.requires.map(need),run:times=>finish(()=>g.cook(ordering,id,items,times))()};}}};
    };
    const make=():CookBook=>{count();return cooks?free():{next:make,slots:actions.some(a=>a.id.startsWith('receita'))?g.rules.recipeSlots??30:actions.length,title:words.title,verb:words.verb,
      recipes:actions.filter(a=>a.recipe).map(a=>({...itemView(a.gives[0]?.item??''),id:a.id,label:a.label,
        needs:a.requires.map(r=>({...itemView(r.item),have:bag[r.item]??0,count:r.count})),run:order(a.id)}))};};
    const book=()=>hud!.cook(make());
    // Making is chosen first; the station's other actions never sit inside the book.
    const worn=g.sim.mendable(ordering);
    const others=actions.filter(a=>!a.recipe&&(!a.repairs||worn.length)).map((a):OrderOption=>({label:a.label,run:()=>order(a.id)(),...(a.repairs?{tool:worn[0],count:worn.length}:{})}));
    // The player's own worn tools, mended right here: the same repair, paid by the player's inventory and warehouse.
    const mine=actions.some(a=>a.repairs)?g.playerWorn():[];
    const own:OrderOption[]=mine.length?[{label:'Consertar as minhas',glyph:'hammer',count:mine.length,run:finish(()=>{const done=g.repairPlayerTools();sounds.play('ordem');log.push('Consertou '+done.map(t=>itemName(t).toLowerCase()).join(', '));})}]:[];
    const all=[...others,...own];
    if(all.length)hud!.chooseOrderActions([{label:words.verb,run:book,...(all.every(o=>o.tool)?{glyph:'hammer' as const}:{})},...all],'');else book();
  };
  /* Time paused: the player still clicks, buys and enters houses, but no new
     order reaches a resident until time runs again. */
  const finish=(fn:()=>unknown)=>()=>{if(paused)return;fn();sounds.play('ordem');hud?.finishOrder();update();};
  /** A finished bench, kiln or recycling centre was clicked: true when there was something to do there. */
  const useBuilding=(site:string,at:ReturnType<Game['buildSites']>[number],cell:Point,who:string):boolean=>{
    const g=game!,id='tag-p-'+site,uses=g.actionsAt(id);if(!hud)return false;
    if(at.building.market){release();hud.show('market',site);return true;}
    if(at.building.recycle){
      // A resident with rubbish in the bag takes it there; otherwise the player opens it.
      const leave=uses.find(a=>!a.recipe);
      if(who&&leave&&g.hasWaste(site,who)){release();try{finish(()=>g.orderPlacement(who,id,leave.id))();selected=who;log.push((names().get(who)??who)+' vai levar o lixo');}catch(err){app.message(err);}}
      else{release();hud.show('recycle',site);}
      return true;
    }
    if(!uses.some(a=>a.recipe))return false;
    const start=(person:string)=>{hud!.startOrder(person);area={a:cell,b:cell};openBook(person,id,uses,finish);};
    if(who)start(who);else{release();hud.choosePerson('Quem vai '+station(uses).verb.toLowerCase()+'?','Escolher',start);}
    return true;
  };
  let lastPick:{who:string;at:string;when:number}|undefined;
  /** Over a place that takes gatherings: what it makes, and setting a date there. */
  const spotButtons=(object:{id:string;x:number;y:number},place:string)=>{
    const g=game!,uses=g.actionsAt(object.id),at={x:object.x,y:object.y},items:Parameters<typeof placeButtons>[0]=[];
    if(uses.some(a=>a.recipe)){const words=station(uses);items.push({label:words.verb,icon:iconNode(words.glyph,{size:28}),
      run:()=>hud!.choosePerson('Quem vai '+words.verb.toLowerCase()+'?','Escolher',who=>{hud!.startOrder(who);area={a:at,b:at};openBook(who,object.id,uses,finish);})});}
    items.push({label:g.gatheringView()?.next?'Mudar evento':'Criar evento',icon:icon('calendar',28),run:()=>hud!.newGathering({mapId:g.mapId,...at,place})});
    spotMenu=placeButtons(items,()=>{spotMenu?.remove();spotMenu=undefined;});
    const cell=canvas.getBoundingClientRect().width/g.map.width;
    spotMenu.style.left=canvas.offsetLeft+(at.x+.5)*cell+'px';spotMenu.style.top=canvas.offsetTop+at.y*cell+'px';
    canvas.parentElement?.append(spotMenu);
  };
  const showActions=(ordering:string,a:Point,b:Point)=>{
    const g=game!,single=key(a)===key(b),id=g.objectAt(b),options:OrderOption[]=[];
    /* Double click on the same target: do its main action instead of asking again. */
    const again=single&&lastPick?.who===ordering&&lastPick.at===key(b)&&performance.now()-lastPick.when<600;
    lastPick=single?{who:ordering,at:key(b),when:performance.now()}:undefined;
    /** The picture of a choice: the tool that does it, or a basket for what is picked by hand. */
    const look=(use:string,label=''):Partial<OrderOption>=>{const glyph=actionGlyph(use,label),tool=doc.rules.tools?.[use];
      return glyph?{glyph}:tool?{tool}:use==='coletavel'||use==='recolher'||use==='colher-fruta'?{glyph:'basket'}:{};};
    try{
      // A click on open water goes straight to fishing.
      if(single&&!id&&isWater(g.map,b)){release();g.fish(ordering,b);sounds.play('ordem');selected=ordering;log.push((names().get(ordering)??ordering)+' vai pescar');hud?.finishOrder();update();hud?.update();return;}
      // Rocks, trees and other map objects, clicked on any cell their art covers.
      if(single&&!g.placementAt(b)){
        const art=taggedAt(doc.project,g.map,b),object=g.map.objects?.find(o=>o.id===art)??g.map.objects?.find(o=>key(o)===key(b)),uses=usesOf(object);
        if(object&&uses.length){
          if(hud&&uses.some(u=>u.recipe)){openBook(ordering,object.id,uses,finish);return;}
          const want=guide()?.item;
          const work:OrderOption[]=uses.map(use=>({...look(use.id,use.label),discovery:!!want&&use.gives.some(x=>x.item===want),label:use.label,run:finish(()=>{g.useObject(ordering,object.id,use.id);selected=ordering;log.push(use.label+'…');})}));
          // Offered only when there is something else of the same kind close by.
          for(const use of uses){const kind=gatherKind(use.id);
            if(kind?.keep&&g.continuousGatherReady()&&g.gatherTargets(kind.id,at=>around(object,at)).length>1)work.push({...look(kind.uses[0]),discovery:!!want&&use.gives.some(x=>x.item===want),loop:true,label:kind.keep,run:finish(()=>{g.orderGathering(ordering,kind.id,object.id);selected=ordering;log.push(kind.keep+'…');})});}
          const main=work.find((w,i)=>!w.loop&&['cortavel','mineravel','coletavel','recolher','recolher-pedra','recolher-madeira'].includes(uses[i]?.id))??work.find(w=>!w.loop)??work[0];
          if(work.length===1||again){release();(again?main:work[0]).run();hud?.update();}else hud?.chooseOrderActions(work,'');
          return;
        }
      }
      if(single&&id){
        const actions=g.actionsAt(id);
        if(hud&&actions.some(a=>a.recipe)){openBook(ordering,id,actions,finish);return;}
        options.push(...actions.map(action=>({...look(action.id,action.label),label:action.label,run:finish(()=>g.orderPlacement(ordering,id,action.id))})));
        const batch=g.batchTargets(id);if(batch.length>1)options.push({...look('regar'),count:batch.length,label:'Regar tudo',run:finish(()=>g.orderBatch(ordering,batch))});
        if(again&&options.length){release();options[0].run();hud?.update();}else hud?.chooseOrderActions(options,options.length?'':g.placementStatus(id)??'Sem ações disponíveis');
        return;
      }
      const cells=g.areaCells(a,b),prepare=g.preparationCells(a,b);
      const cut=g.clearingCells(a,b);
      // One icon action (the sickle, from the tool of the action): it clears tall grass and the decorative flowers.
      if(cut.length)options.push({...look('rocar'),count:cut.length,label:'Limpar área',run:finish(()=>g.clearArea(ordering,a,b))});
      if(prepare.length)options.push({...look('preparar'),count:prepare.length,label:'Preparar solo',run:finish(()=>g.prepareArea(ordering,a,b))});
      // Multiple disconnected crops may be selected in the same dragged rectangle.
      const all=new Map<string,{id:string;action:string}>();
      for(const cell of cells){const own=g.placementAt(cell);if(own)for(const t of g.batchTargets(own.id,a,b))all.set(t.id,t);}
      if(all.size)options.push({...look('regar'),count:all.size,label:'Regar tudo',run:finish(()=>g.orderBatch(ordering,[...all.values()]))});
      if(!single)for(const kind of GATHER_KINDS){const n=g.areaTargets(kind.id,a,b).length;
        if(n)options.push({...look(kind.uses[0]),count:n,label:kind.label,run:finish(()=>{g.orderArea(ordering,kind.id,a,b);selected=ordering;log.push(kind.label+'…');})});}
      /* While choosing tasks, a plain click on empty ground is clicking
         outside: stop choosing and close the card, keeping the queue.
         Clicking something actionable still queues the next task. */
      if(single&&!options.length){hud?.stopOrdering();update();hud?.update();return;}
      if(single)options.push({glyph:'pin',label:'Ir até aqui',run:finish(()=>g.sendTo(ordering,b))});
      if(again&&options.length){release();options[0].run();hud?.update();}else hud?.chooseOrderActions(options,options.length?'':'Não há nada para fazer nesta área.');
    }catch(err){app.message(err);}
  };
  canvas.onpointercancel=()=>{drag=undefined;panning=undefined;draw();};
  canvas.onpointerup=e=>{
    hud?.build?.endDrag();
    const held=panning;
    if(held&&held.id===e.pointerId){
      panning=undefined;try{canvas.releasePointerCapture(e.pointerId);}catch{/* the controller's cursor has no real pointer */}
      // Only a press the hand never dragged is a click: looking around never picks or orders anything.
      if(pressEnd(held)==='click')clickAt(e);else draw();
      return;
    }
    if(!drag||drag.pointer!==e.pointerId)return;
    const {a,agent}=drag,at=cellAt(canvas,e,game!.map),b={x:a.x+Math.max(-9,Math.min(9,at.x-a.x)),y:a.y+Math.max(-9,Math.min(9,at.y-a.y))};drag=undefined;
    if(hud?.orderAgent()===agent){area={a,b};showActions(agent,a,b);}
    draw();
  };
  /** A ring where the ground was clicked. */
  const ripple=(x:number,y:number)=>{if(!playerPrefs().motion)return;const ring=document.createElement('div');ring.className='click-ripple';ring.style.left=x+'px';ring.style.top=y+'px';document.body.append(ring);window.setTimeout(()=>ring.remove(),450);};
  /** Something other than the view owns a left press: an order being chosen, a piece or an item being
   *  placed, a hand full. Those keep their own click and drag; the map stays still under them. */
  const mapOwned=()=>menuPaused||eventRunning()||menu.open||!!hud?.busy()||!!hud?.orderAgent()||!!hud?.build?.placing()||!!hud?.placingItem()||!!hud?.holding()||!!hud?.decorating();
  canvas.onpointerdown=e=>{
    tip.hidden=true;spotMenu?.remove();spotMenu=undefined;
    const held=pressStart({id:e.pointerId,button:e.button,x:e.clientX,y:e.clientY,busy:mapOwned()});
    if(held){
      // The middle button always drags the map, even while an order is being given or a piece placed.
      e.preventDefault();panning=held;
      try{canvas.setPointerCapture(e.pointerId);}catch{/* the controller's cursor has no real pointer */}
      pointerLook();return;
    }
    if(e.button===0)clickAt(e);
  };
  canvas.addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault();});
  /** Clicking a visitor opens the normal themed dialogue, never recruits automatically. */
  const talkVisitor=async(guest:NonNullable<Game['visitor']>)=>{
    if(visitDialog)return;visitDialog=true;
    const g=game!,id=guest.id,model=guest.model??id,{dialogue}=previewMessages();
    const line=(slot:Parameters<typeof visitLine>[2])=>visitLine(visitLines,model,slot);
    try{
      visitLines=await visitorTexts;
      const wish=guest.wish,mission=g.visitorMission(),have=wish?g.store?.inventory[wish.item]??0:0;
      const ready=wish?have>=wish.count:!!mission?.done;
      const request=wish?`Pedido: ${wish.count} × ${itemName(wish.item)} (${Math.min(have,wish.count)}/${wish.count}).`:mission?`Missão: ${mission.label} (${mission.have}/${mission.count}).`:'';
      const pick=await dialogue.choose(guest.name,`${line('meet')}\n${request}`, [{id:'invite',text:'Convidar para morar'},{id:'later',text:'Agora não'}],undefined,id,{expression:'happy'});
      if(game!==g||g.visitor?.id!==id||g.visitor.day!==guest.day)return;
      if(pick!=='invite'){await dialogue.show(guest.name,line('later'),undefined,id,{expression:'neutral'});return;}
      if(!ready){await dialogue.show(guest.name,`${line('waiting')}\n${request}`,undefined,id,{expression:'thoughtful'});return;}
      g.welcomeVisitor(wish?.item);scheduler.notify('resident');watchAutosave();
      if(wish&&hud?.givingItem()===wish.item)hud.usedHand();
      update();hud?.update();
      await dialogue.show(guest.name,line('join'),undefined,id,{expression:'excited'});
      if(game===g)visitCelebration={id,name:guest.name,ms:0};
    }catch(err){app.message(err);}finally{visitDialog=false;update();hud?.update();}
  };
  /** A click on the map: pick a resident, choose a thing, or close the card. A drag never gets here. */
  const clickAt=(e:PointerEvent)=>{
    const g=game!,p=cellAt(canvas,e,g.map),box=canvas.getBoundingClientRect(),cell=box.width/g.map.width;
    if(playerPrefs().devMode){
      const named=g.nameAt(p),object=g.objectAt(p);
      devInspector='Célula '+p.x+','+p.y+' · '+g.surfaceAt(p)+
        (named?' · '+named.name+' ('+named.kind+')':'')+
        (object?' · objeto '+object:'')+
        (g.foggy(p.x,p.y)?' · névoa fechada':'')+
        (g.canWalk(p)?' · dá para andar':' · bloqueada');
    }
    if(e.button!==0||menuPaused||visits.show||visitCelebration||visitDialog||eventRunning()||menu.open||hud?.busy())return;
    ripple(e.clientX,e.clientY);
    const yard=hud?.decorating();
    if(yard){const home=g.houseList().find(h=>h.id===yard.house);
      // Clicks outside the house's ground do nothing while decorating it.
      if(home&&p.x>=home.x&&p.y>=home.y&&p.x<home.x+HOUSE_GROUND.w&&p.y<home.y+HOUSE_GROUND.h)hud!.decorClick(p.x-home.x,p.y-home.y);
      update();return;}
    if(hud?.build?.placing()){hud.build.click(p);canvas.setPointerCapture(e.pointerId);update();return;}
    if(!hud?.holding()&&!hud?.placingItem()&&bottleClick(p)){update();hud?.update();draw();return;}
    if(!hud?.holding()&&!hud?.placingItem()&&g.pickMoney(p)){picked=true;update();hud?.update();draw();return;}
    const site=g.buildAt(p);
    if(site){
      const at=g.buildSites().find(s=>s.id===site)!,builder=hud?.orderAgent()??g.focus.card;
      if(at.done){if(!paused&&(at.building.house||at.building.shelter)&&builder&&g.houseView(site).house.owner===builder){release();try{g.goHome(builder);sounds.play('ordem');log.push((names().get(builder)??builder)+' vai para casa');}catch(err){app.message(err);}update();}else if(at.building.house){const house=g.houseView(site).house,asked=paused?undefined:hud?.orderAgent();
        if(asked&&!house.owner)hud!.offerHouse(site,asked);
        else{if(asked&&house.owner)app.message(new Error('Esta casa já tem morador.'));hud?.show('house',site);}}else if(at.building.shelter){release();hud?.show('shelter',site);}else if(at.building.opens)hud?.show(at.building.opens);else if(useBuilding(site,at,p,!paused&&builder&&(g.observer||builder!==g.playerId)?builder:'')){update();hud?.update();draw();}return;}
      hud?.build?.focus(site);
      if(!paused&&builder&&(g.observer||builder!==g.playerId)){
        release();try{g.assignBuilder(site,builder);sounds.play('ordem');log.push((names().get(builder)??builder)+' vai construir');}catch(err){app.message(err);}
        hud?.finishOrder();update();hud?.update();
      }else if(!paused){release();hud?.build?.assign(site);}
      return;
    }
    const guest=visits.show?undefined:g.visitor;
    if(guest&&g.mapId===doc.project.scene.id){
      if(visitorAt(guest.spot,(e.clientX-box.left)/cell,(e.clientY-box.top)/cell)){
        if(!paused)void talkVisitor(guest);
        update();hud?.update();draw();return;
      }
    }
    const onSomeone=()=>{const x=(e.clientX-box.left)/cell,y=(e.clientY-box.top)/cell;
      return g.characters().filter(c=>!c.hidden&&!c.inside&&(g.observer||c.id!==g.playerId)).map(c=>({id:c.id,at:shown.get(c.id)??c}))
        .find(c=>Math.abs(x-c.at.x-.5)<.6&&y>c.at.y-.4&&y<c.at.y+1.1)??whoBehindTree(x,y);};
    // Something in hand goes to whoever is clicked; on free ground it is set down.
    if(hud?.holding()){
      const to=onSomeone();
      if(to){try{hud.offer(to.id);sounds.play('ordem');update();}catch(err){app.message(err);}return;}
      if(!hud.placingItem()){update();return;}
    }
    const planting=hud?.placingItem();
    if(planting){try{g.placeItem(planting,p);sounds.play('colocar');hud?.finishPlacement();update();app.message('Item colocado.');}catch(err){app.message(err);}return;}
    const ordering=paused?undefined:hud?.orderAgent();
    if(ordering){
      /* Someone behind the faded tree is picked through the canopy, not
         ordered against it; the ordering agent themself still gets the order. */
      const behind=whoBehindTree((e.clientX-box.left)/cell,(e.clientY-box.top)/cell);
      if(behind&&behind.id!==ordering&&(g.observer||behind.id!==g.playerId)){
        selected=behind.id;choose(behind.id);hud?.finishOrder();update();return;
      }
      drag={a:p,b:p,pointer:e.pointerId,agent:ordering};try{canvas.setPointerCapture(e.pointerId);}catch{/* the controller's cursor has no real pointer */}draw();return;}
    /* A click outside the card closes it, and closing is all it does: it
       never collects, plants or orders on the same click, and tasks already
       assigned stay assigned. Clicking a resident (even behind a canopy)
       still picks them instead. */
    if(g.focus.card){
      const x=(e.clientX-box.left)/cell,y=(e.clientY-box.top)/cell;
      const onResident=g.characters().filter(c=>!c.hidden&&!c.inside).map(c=>({id:c.id,at:shown.get(c.id)??c}))
        .find(c=>Math.abs(x-c.at.x-.5)<.45&&y>c.at.y-.15&&y<c.at.y+1)??whoBehindTree(x,y);
      if(!onResident){release();update();hud?.update();draw();return;}
    }
    try{if(g.playerCollect(p)){update();hud?.update();app.message('Colheita no seu inventário.');return;}}catch(err){app.message(err);hud?.refused(err);return;}
    const x=(e.clientX-box.left)/cell,y=(e.clientY-box.top)/cell;
    // Hit test against what is drawn: the sprite is taller than its cell and may be mid-step.
    const who=g.characters().filter(c=>!c.hidden&&!c.inside).map(c=>({id:c.id,at:shown.get(c.id)??c}))
      .filter(c=>Math.abs(x-c.at.x-.5)<.45&&y>c.at.y-.15&&y<c.at.y+1).sort((a,b)=>b.at.y-a.at.y)[0]??whoBehindTree(x,y);
    // A click on an empty hole offers the seeds that fit it.
    if(hud&&!who&&g.emptyPlot(p)){
      const seeds=g.plantables(p);
      if(!seeds.length){app.message('Você não tem sementes para plantar.');return;}
      /* The seed chosen here stays in hand, so the next holes plant with a plain click. */
      hud.plant(seeds.map(x=>({...itemView(x.item),count:x.count,run:()=>{g.placeItem(x.item,p);sounds.play('colocar');hud!.holdItem(x.item);update();}})));
      return;
    }
    // Tagged art is picked by any cell it covers, not only its base.
    // With a character picked, a click on water sends it fishing.
    const angler=g.focus.card;
    if(!paused&&!hud&&!who&&angler&&(g.observer||angler!==g.playerId)&&isWater(g.map,p)){
      release();try{g.fish(angler,p);sounds.play('ordem');selected=angler;log.push((names().get(angler)??angler)+' vai pescar');}catch(err){app.message(err);}
      update();return;
    }
    const art=taggedAt(doc.project,g.map,p),object=g.map.objects?.find(o=>o.id===art)??g.map.objects?.find(o=>key(o)===key(p));
    if(who&&(g.observer||who.id!==g.playerId)){selected=who.id;choose(who.id);}
    else{
      // A click outside closes the card. Closing it is all it does: no new order, and no task is touched.
      const closing=!!bubble||!!g.focus.card,chosen=g.focus.card||null;release();
      if(who)selected=who.id;
      else if(object){
        target=object.id;pickedName=thingName(p);
        const place=hud&&g.gatheringView()?.rules.places.find(x=>x.objectType===object.type);
        if(place){spotButtons(object,place.id);update();return;}
        if(!paused&&restsOn(object)&&!chosen&&!closing&&hud){
          hud.chooseRest(id=>{g.useObject(id,object.id,'descansar');sounds.play('ordem');log.push((names().get(id)??id)+' vai descansar');update();});
          update();return;
        }
        // Tagged art: the character picked goes and uses it.
        const use=isTagged(object)?g.rules.objectTypes.find(t=>t.id===object.type)?.interactions[0]:undefined;
        if(!paused&&!hud&&use&&g.observer&&chosen){try{g.sim.order({kind:'interact',agentId:chosen,objectId:object.id,interaction:use.id,priority:100});log.push(use.label+'…');}catch(err){app.message(err);}}
      }
      // Without a controlled character, the one picked walks to where you click. With the HUD, orders
      // are given only through "Ordem": a click outside just closes the card and keeps the tasks.
      else if(g.observer){if(!paused&&chosen&&!hud&&!closing){try{g.direct(chosen,p);}catch(err){app.message(err);}}}
      else if(!paused&&orders&&!closing){try{g.sim.order({kind:'move',agentId:selected,x:p.x,y:p.y,priority});}catch(err){app.message(err);}}
    }
    update();hud?.update();
  };
  const number=(value:number,label:string,max:number,set:(n:number)=>void)=>h('label',{className:'row'},label,h('input',{type:'number',min:'0',max:String(max),value:String(value),className:'short',onchange:e=>set(Math.max(0,Math.min(max,Math.trunc(Number((e.target as HTMLInputElement).value)||0))))}));
  const bar=h('div',{className:'row tools'},iconButton('back','Voltar ao editor',()=>{if(document.fullscreenElement)void document.exitFullscreen();app.go('scene');},{},true),
    iconButton('screens','Tela cheia 1080p',()=>{if(document.fullscreenElement)void document.exitFullscreen();else void document.documentElement.requestFullscreen();}, {},true),playButton(),
    iconButton('down','Avançar um turno',()=>void step()),select([['600','lento'],['300','normal'],['80','rápido']],String(speed),v=>{speed=Number(v);start();}),
    iconButton('restart','Reiniciar',()=>{bootAgain=true;fresh();app.render();}),
    iconButton('save','Salvar partida',()=>{try{saveNow();}catch(e){app.message(e);}}),
    iconButton('open','Carregar partida',()=>{try{loadSave();}catch(e){app.message(e);}}),
    ...(game!.observer?[]:[iconButton('hand','Interagir (E)',()=>void act(),{},true)]),
    ...(orders?[number(priority,'Prioridade',100,n=>priority=n),number(repeat,'Repetir',999,n=>repeat=Math.max(1,n))]:[]));
  for(const [kind,label] of [['save','Salvar partida'],['open','Carregar partida'],['restart','Reiniciar']] as const){
    const b=bar.querySelector<HTMLElement>(`[aria-label="${label}"],[title="${label}"]`);if(b)b.dataset.menu=kind==='open'?'load':kind;
  }
  if(fixedPause)bar.append(iconButton('pause','Menu (Esc)',openPause,{},true));
  else if(pauseScreen)bar.append(iconButton('pause','Menu (Esc)',()=>openMenu(pauseScreen.id),{},true));
  applyPause=value=>{if(value)parallels?.stop();start();};
  update();start();frame=requestAnimationFrame(loop);
  if(pending){const id=pending;pending='';queueMicrotask(()=>void run(id));}
  const viewport=h('div',{className:'viewport play-viewport'},canvas);
  saveParent=viewport;saveToast=mountSaveToast(viewport);
  notices=mountNotifications(viewport,{
    blocked:()=>transitionLock.active||booting||loading||opening||titleShowing||titleUp
      ||!!intro||!!visits.show||!!visitCelebration||visitDialog||!!fogScene
      ||eventRunning()||menu.open||!!saveScreen||!!hud?.covering()
      ||!!document.querySelector('dialog[open]'),
    setPaused:on=>{
      if(on){noticePauseWas=paused;paused=true;}
      else paused=noticePauseWas;
    },
    // Top notice: spoon on a glass. Discovery popup: two soft piano notes.
    sound:cue=>sfx(cue==='discovery'?'discovery':'notice'),
    confirmed:notice=>{if(/^(milestone|discovery|achievement):/.test(notice.key))game?.seenMilestone(notice.key);},
    reducedMotion:()=>!playerPrefs().motion
  },noticeCenter);
  const heads=createHeadLayer(viewport,id=>{const c=game!.characters().find(x=>x.id===id);if(c?.needs?.length&&hud)hud.showBag(id);else hud?.showPerson(id);});
  /** The one small tag with the name of what is pointed or picked on the map. */
  const nameTag=createNameTag(viewport);
  // The game is drawn by Phaser only; the editors keep their own 2D drawing.
  try{
    const made=createMapStage(viewport,[{name:'ground',depth:bandDepth(0)},{name:'surface',depth:bandDepth(2.5)},{name:'night',blend:'multiply',depth:bandDepth(7)},{name:'air',depth:bandDepth(8)},{name:'above',depth:bandDepth(9)}],()=>{canvas.classList.add('on-stage');drawn='';},projectSettings(doc.project).pixelArt);
    screenStage=made;worldDraw=createWorldDraw();listeners.signal.addEventListener('abort',()=>made.destroy());
  }catch(e){stageFailed=true;console.error(e);app.message(new Error('O Phaser não abriu neste computador; o jogo precisa dele.'));}
  touchGestures(viewport,{target:canvas,
    pan:(dx,dy)=>{if(controlsLocked())return;const view=seeing();if(view){camFollow='';if(game!.focus.exitFollow())hud?.update();panNow(cam,view,game!.map,dx,dy);}},
    pinch:(factor,x,y)=>{if(controlsLocked())return;const view=seeing();if(view)zoomAt(cam,view,game!.map,factor,x,y);},
    drags:()=>!!hud?.orderAgent()||!!hud?.build?.placing()},listeners.signal);
  if(intro){let skippingIntro=false;
    const skip=h('button',{type:'button',onclick:async()=>{if(skippingIntro||!intro)return;skippingIntro=true;
      /* Pular história: white fades over the storm, the loading screen is
         revealed from it, the camp warms up behind it and white lifts off
         the camp — nothing hitches, nothing cuts. */
      const screen=showLoading(doc.project);screen.step('Carregando…',.6);
      await new Promise(done=>setTimeout(done,480));
      if(intro&&!intro.camp)arrive();if(intro)endIntro();
      draw();await settle(30);screen.finish();}},'Pular');
    veil.append(skip);viewport.append(veil);viewport.classList.add('in-intro');veil.hidden=false;}
  /* ---- Modo DEV host: the panel (runtime-phaser/dev-panel.ts) reads a
   * view and calls act(); rules stay in core (Game.dev*), session state
   * (snapshot, overlays, log) stays here and never enters the save. ---- */
  const devEnsureSnapshot=()=>{
    if(!devSnapshot&&game&&!titleShowing){
      devSnapshot=JSON.stringify(game.save(eventRunner().snapshot()));
      devLog.add('Foto de antes do DEV guardada (dia '+game.day+').');
    }
  };
  const devReplace=(raw:string,label:string)=>{
    const saved=parsePartida(raw) as unknown as GameSave;
    const next=new Game(doc.project,doc.rules,saved,random);
    game=next;restoreEventState(saved.events);selected=next.playerId;
    intro=undefined;visits.reset();visitCelebration=undefined;visitDialog=false;noticeCenter.reset();noticeWatch=undefined;sceneEnd();scheduler.settled();
    drawn='';update();hud?.update();draw();
    devLog.add(label);
  };
  const devTracks=()=>{
    const s=doc.project.settings,out:{id:string;label:string;track:MusicTrack}[]=[];
    if(s?.music)out.push({id:'principal',label:'Principal',track:s.music});
    for(const [id,track] of Object.entries(s?.musicLibrary??{}))
      out.push({id,label:id,track});
    if(s?.cutsceneMusic)out.push({id:'cena',label:'Cena',track:s.cutsceneMusic});
    if(s?.title?.music)out.push({id:'titulo',label:'Título',track:s.title.music});
    return out;
  };
  const devHost={
    view:()=>{
      devEnsureSnapshot();
      const g=game!,state=g.devState(),mv=g.milestoneView();
      const perfNow=perfRead(),stageStats=screenStage?.stats();
      return {
        day:g.day,hour:g.hour,weather:g.weather,cloudy:g.cloudy,
        heatwave:g.heatwave,tide:g.tide,fullMoon:g.fullMoon,
        meteors:g.meteorShower,overrides:g.devOverrides,
        frozenClock:g.devFrozenClock,speed:devSpeedLabel,
        allowAutosave:devAllowAutosave,hasSnapshot:!!devSnapshot,
        currencies:(doc.project.economy?.currencies??[]).map(c=>({
          id:c.id,name:c.name,amount:g.store?.money[c.id]??0})),
        items:(doc.project.economy?.items??[]).map(i=>({id:i.id,name:i.name})),
        residents:g.characters().filter(c=>!c.hidden&&(g.observer||c.id!==g.playerId))
          .map(c=>({id:c.id,name:c.name})),
        away:g.devAway(),species:g.devFarmSpecies(),fogAreas:g.devFogAreas(),
        tracks:devTracks().map(t=>({id:t.id,label:t.label})),
        ambience:AMBIENCE_LOOPS.map(a=>({...a,mode:ambience.mode(a.id)})),
        overlays:{...devOverlays},inspector:devInspector,
        milestone:mv?'Marco '+mv.reached+' de '+mv.list.length+
          (mv.open?' · tudo liberado':''):undefined,
        firstStep:g.firstStepHint()?.text,
        diag:{
          fps:devFps,frameMs:devFps?1000/devFps:0,
          heap:(performance as unknown as {memory?:{usedJSHeapSize:number}})
            .memory?.usedJSHeapSize,
          lod:'zoom '+cam.zoom.toFixed(0)+' · texturas '+(stageStats?.textures??0)+
            ' · coisas '+(stageStats?.things??0),
          perf:'desenhos '+perfNow.draws+' · repinturas '+perfNow.repaints+
            ' · listagens '+perfNow.worldListings,
          state:'mapa '+state.mapId+' · dia '+state.day+' · moradores '+
            state.residents+' · céu '+state.weather,
          save:'partida ~'+Math.round(state.saveBytes/1024)+' KB · autosave '+
            (autosaveAllowed(playerPrefs().devMode,devAllowAutosave)
              ?'permitido':'pausado no DEV'),
          errors:[...devErrors],
          log:[...devLog.all(),...log.slice(-8)],
        },
      };
    },
    act:async(action:string,arg?:unknown):Promise<string>=>{
      devEnsureSnapshot();
      const g=game!,a=arg as Record<string,unknown>|undefined;
      const done=(label:string)=>{devLog.add(label);update();hud?.update();draw();return label;};
      switch(action){
        case 'overrides':{
          g.devSetOverrides(a!.patch as never,
            a!.duration as number|null|undefined);
          return done('Ajuste aplicado');
        }
        case 'clear-overrides':g.devClearOverrides();return done('Ajustes limpos');
        case 'freeze-clock':g.devFreezeClock(!!arg);return done(arg?'Relógio congelado':'Relógio andando');
        case 'set-hour':g.devSetHour(Number(arg));return done('Hora definida');
        case 'tick':await handle(g.tick());return done('1 tick');
        case 'advance':{
          if(devAdvancing)throw Error('Já está avançando.');
          devAdvancing=true;
          try{
            const ticks=ticksForHours(Number(arg),g.devDayLengthMs,TICK_MS);
            let left=ticks;
            while(left>0&&game===g&&canvas.isConnected){
              const events:GameEvent[]=[],until=performance.now()+24;
              do{events.push(...g.tick());left--;}
              while(left>0&&performance.now()<until&&
                !events.some(e=>e.type==='event.trigger'||e.type==='region.entered'));
              if(events.length)await handle(events);
              hud?.update();
              await new Promise(done=>setTimeout(done,0));
            }
            scheduler.markDirty();watchAutosave();
            return done('Avançou simulando ('+ticks+' ticks)');
          }finally{devAdvancing=false;}
        }
        case 'speed':{
          const label=String(arg);devSpeedLabel=label;
          speed=label==='0,25×'?1200:label==='rápido'?80:label==='turbo'?10:300;
          timePaused=false;paused=menuPaused;start();
          return done('Velocidade '+label);
        }
        case 'allow-autosave':
          devAllowAutosave=!!arg;
          if(devAllowAutosave)scheduler.momentConsistent();
          return done(devAllowAutosave?'Autosave permitido':'Autosave pausado');
        case 'manual-save':{
          const ok=await writeSlot('manual1',true);
          if(ok){scheduler.settled();saveToast?.show('manual');}
          else saveToast?.show('error');
          return done(ok?'Salvo no Manual 1':'Não salvou');
        }
        case 'restore':{
          if(!devSnapshot)throw Error('Sem foto de antes do DEV.');
          devReplace(devSnapshot,'Restaurado antes do DEV');
          return 'Restaurado antes do DEV';
        }
        case 'visitor':{
          const v=g.devVisitor(String(arg||''));
          return done('Visitante: '+(v?.name??''));
        }
        case 'bottle':g.devBottle();return done('Garrafa na praia');
        case 'encounter':{
          const people=g.characters().filter(c=>!c.hidden);
          const first=String(a?.a||people[0]?.id||'');
          const second=String(a?.b||people.find(c=>c.id!==first)?.id||'');
          if(!first||!second||first===second)throw Error('Escolha dois moradores.');
          g.devEncounter(first,second);
          return done('Encontro');
        }
        case 'reveal-fog':return done('Névoa aberta: '+g.devRevealFog(String(arg)));
        case 'first-steps':g.devFirstSteps(!!arg);return done('Primeiros passos');
        case 'milestone':return done('Marco '+g.devMilestone(!!arg));
        case 'open-everything':g.openEverything(true);return done('Tudo liberado');
        case 'overlay':{
          const id=String(arg);devOverlays[id]=!devOverlays[id];drawn='';
          return done('Camada '+id+(devOverlays[id]?' ligada':' desligada'));
        }
        case 'photo':{
          const photo=await screenStage?.captureVisible(1920,1080);
          if(!photo)throw Error('A tela ainda não está pronta para foto.');
          const link=document.createElement('a');
          link.href=photo.toDataURL('image/png');
          link.download='freedom-dia'+g.day+'.png';link.click();
          return done('Foto limpa salva');
        }
        case 'farm-animal':{
          const animal=g.devFarmAnimal(String(arg));
          return done('Animal: '+animal.species);
        }
        case 'renew':g.devRenew();return done('Natureza renovada');
        case 'finish-builds':return done(g.devFinishBuilds()+' obra(s) terminada(s)');
        case 'grow-crops':return done(g.devGrowCrops()+' plantação(ões) crescida(s)');
        case 'camera':{
          const who=g.characters().find(c=>c.id===String(arg));
          if(!who)throw Error('Morador não está neste mapa.');
          choose(who.id);lookAt(who.x,who.y);
          return done('Câmera em '+who.name);
        }
        case 'bring':g.devBring(String(arg));return done('Morador trazido');
        case 'freeze-resident':g.freeze(true,String(arg));return done('Morador congelado');
        case 'unfreeze-resident':g.freeze(false,String(arg));return done('Morador descongelado');
        case 'preset':
          g.devResident(String(a!.id),a!.preset as never);return done('Preset aplicado');
        case 'adjust':
          g.devResidentAdjust(String(a!.id),a!.what as never,Number(a!.delta));
          return done('Ajuste aplicado');
        case 'relation':
          g.devRelation(String(a!.a),String(a!.b),Number(a!.points));
          return done('Relação definida');
        case 'scene':{
          const id=String(a!.id),kind=String(a!.kind);
          if(kind!=='conversa')g.devResidentScene(id,kind as never);
          void talkWith(id);
          return done('Cena: '+kind);
        }
        case 'money':
          return done('Saldo: '+g.devMoney(String(a!.currency),
            a!.mode as 'set'|'add',Number(a!.value)));
        case 'give-item':
          return done('Item: '+g.devGiveItem(String(a!.item),Number(a!.count)));
        case 'market':return done(g.devMarket(!!arg)+' produto(s) no mercado');
        case 'tools':return done(g.devTools(!!arg)+' ferramenta(s)');
        case 'learn-all':return done(g.devLearnAll()+' receita(s)/coleção aprendida(s)');
        case 'track':{
          const found=devTracks().find(t=>t.id===String(arg));
          if(!found)throw Error('Faixa desconhecida.');
          playMusic(found.track);
          return done('Tocando: '+found.label);
        }
        case 'ambience':
          ambience.setMode(String(a!.id),a!.mode as never);
          return done('Ambiente ajustado');
        case 'stop-audio':
          stopMusic();stopEventMusic();ambience.stop();
          for(const loop of AMBIENCE_LOOPS)ambience.setMode(loop.id,'mudo');
          return done('Áudio parado');
        case 'speech':{
          const id=String(a!.id||''),kind=String(a!.kind);
          const who=g.characters().find(c=>c.id===id);
          if(!who)throw Error('Escolha um morador.');
          const talk=g.conversation(id),request=g.request(id);
          const line=kind==='pedido'&&request
            ?'Me arruma '+request.count+' de '+itemName(request.item)+'?'
            :kind==='presente'?'Tenho uma coisa pra você! 🎁'
            :talk?.text??'Oi! Que bom te ver por aqui.';
          const {dialogue}=previewMessages();
          void dialogue.show(who.name,line,undefined,id);
          return done('Fala de '+who.name);
        }
        case 'export':{
          const blob=new Blob([JSON.stringify(g.save(eventRunner().snapshot()),null,2)],
            {type:'application/json'});
          const link=document.createElement('a');
          link.href=URL.createObjectURL(blob);
          link.download='freedom-partida-dia'+g.day+'.json';link.click();
          setTimeout(()=>URL.revokeObjectURL(link.href),4000);
          return done('Partida exportada');
        }
        case 'import':{
          devReplace(String(arg),'Partida importada');
          return 'Partida importada';
        }
        case 'clear-log':devLog.clear();devErrors.length=0;return 'Log limpo';
        default:throw Error('Ação DEV desconhecida: '+action);
      }
    },
  };
  const economy=doc.project.economy;
  if(economy){
    const speeds=['300','80','30'];
    const settings=doc.project.hud??{};
    const ruleSkills=[...new Set(doc.rules.objectTypes.flatMap(t=>t.interactions.flatMap(a=>a.skill?[a.skill]:[])))];
    // Things gathered from the map are not in every catalogue; the screens still name and draw them.
    const found=[['peixe','Peixe','🐟'],['madeira','Madeira','🪵'],['pedra','Pedra','🪨'],['planta','Planta','🌿']].filter(([id])=>!economy.items.some(i=>i.id===id))
      .map(([id,name,icon])=>({id,name,icon,category:'material' as const,image:fishArt(id)?.image}));
    hud=mountHud(viewport,{discovery:()=>{const h=guide();return h?{...h,ordering:!!hud?.orderAgent(),hasTarget:!!guideTarget}:undefined;},novelties:()=>({build:(doc.project.economy?.buildings??[]).filter(b=>!b.shelter&&game!.unlockedBuilding(b.id)).map(b=>b.id),shop:game!.shopNow(doc.project.economy!.shop??{offers:[]}).offers.map(o=>o.item)}),map:{ground:mapGround,places:mapPlaces,
        go:p=>{camFollow='';lookAt(p.x,p.y);if(p.kind==='resident'){selected=p.id;choose(p.id);}},
        mark:(at,name)=>{const g=game!,view=canvas.parentElement!.getBoundingClientRect(),box=canvas.getBoundingClientRect(),cell=box.width/g.map.width;
          try{return g.pin(at??{x:Math.floor((view.left+view.width/2-box.left)/cell),y:Math.floor((view.top+view.height/2-box.top)/cell)},name);}catch(e){app.message(e);return '';}},
        rename:(id,name)=>game!.renamePin(id,name),
        unmark:id=>game!.unpin(id)},economy:{...economy,inventory:{...economy.inventory,get slots(){return game!.inventorySlots();}},warehouse:{...economy.warehouse,get slots(){return game!.warehouseSlots();}},items:[...economy.items.map(fishDisplay),...found]},canPlace:true,colors:settings.colors,peopleLabel:settings.peopleLabel,skills:TRADES.map(t=>({id:t.id,name:t.name})),store:()=>game!.store!,
      exchange:(id,from,moves,gift)=>game!.exchangeItems(id,from,moves,gift),
      giveMoney:(id,amount)=>game!.giveMoney(id,amount),
      lock:(id,item,on)=>game!.lockItem(id,item,on),
      tools:Object.values(doc.rules.tools??{}),
      eat:(id,item)=>game!.eat(id,item),
      recycling:{view:site=>game!.recyclingView(site),put:(site,item,count)=>{game!.recycleItem(site,item,count);sounds.play('colocar');update();}},
      market:{view:site=>game!.marketView(site),
        stock:(site,item,count)=>{game!.stockMarket(site,item,count);sounds.play('colocar');update();},
        unstock:(site,item,count)=>{game!.unstockMarket(site,item,count);sounds.play('colocar');update();}},
      transfer:(from,moves)=>game!.transferItems(from,moves),sell:(from,item,count)=>game!.sellItem(from,item,count),shopRoom:item=>game!.shopRoom(item),shopNow:shop=>game!.shopNow(shop),milestones:{view:()=>game!.milestoneView(),open:all=>game!.openEverything(all),seen:()=>game!.seenMilestone(),hint:()=>game!.firstStepHint(),note:id=>game!.noteFirstStep(id as never),history:()=>noticeCenter.history,journey:()=>game!.journeyView(),seenCollection:()=>game!.seenCollection()},recipes:recipeBook,collection:collectionBook,collectionStamp:()=>game!.collectionStamp,bottleMap:()=>game!.bottleState.map&&!game!.bottleState.map.open?showMap:undefined,shelf:{offers:()=>game!.shelfOffers(hasArt),buy:id=>{const told=game!.buyShelf(id,hasArt);scheduler.markDirty();scheduler.notify('buy');sounds.play('coletar');update();
        const inv=game!.inviteView();
        if(inv&&inv.length)void (async()=>{const {dialogue}=previewMessages();const pick=await dialogue.choose('Convite na garrafa','Quem você convida para vir no próximo barco?',inv.map(c=>({id:c.id,text:c.name})));if(pick)game!.chooseInvite(pick);update();})();
        if(told.map)showMap();else if(told.recipe)hud!.story({type:'letter',text:'Uma receita secreta, guardada entre duas conchas.',learned:game!.rules.pot?.recipes.find(r=>r.id===told.recipe)?.label});}},
      money:(currency,delta)=>{const own=picked&&delta>0;picked=false;sounds.play(own?'concha-pegar':`${currency==='shells'?'concha':'moeda'}-${delta>0?'ganha':'gasta'}`);},
      usedIn:item=>doc.rules.objectTypes.filter(t=>t.interactions.some(a=>a.requires.some(r=>r.item===item))||!!doc.rules.pot?.stations[t.id]&&doc.rules.pot.recipes.some(r=>doc.rules.pot!.stations[t.id].includes(r.place)&&r.needs.some(n=>n.item===item))).map(t=>t.label),
      people:()=>{const g=game!,state=g.sim.state();return g.characters().filter(c=>!c.hidden&&(g.observer||c.id!==g.playerId)).map(c=>{
        const agent=state.agents[c.id],model=g.modelOf(c.id);
        return {id:c.id,name:c.name,points:agent?.train?.points??0,bag:bagOf(c.id),inventory:agent?.inventory,portrait:model?.portrait,activity:c.label||g.activityOf(c.id),progress:c.progress,work:workOf(c),talks:!!g.talkTo(c.id),gifted:g.giftedToday(c.id),purse:g.purseOf(c.id),purseProfile:PURSE_LABELS[g.purseProfileOf(c.id)],night:g.nightOf(c.id),request:(r=>r&&{text:r.count+'× '+itemName(r.item),reward:r.prize?r.prizeCount+'× '+itemName(r.prize):r.money+' moedas',have:r.have,ready:r.have>=r.count,item:r.item,count:r.count,prize:r.prize,prizeCount:r.prizeCount,money:r.money})(g.request(c.id)),important:!!g.talkTo(c.id)?.important||!!g.request(c.id)||g.isSad(c.id),
          skills:(g.trainingOf(c.id)?.trades??[]).map(t=>({id:t.id,name:t.name,xp:t.level,level:t.level})),
          condition:g.sim.condition(c.id),tasks:tasksOf(c.id),slots:g.taskSlotsOf(c.id),bagSlots:9+g.sim.mods(c.id).bag,pause:{ready:g.wantsBreak(c.id),on:g.onBreak(c.id)},missing:c.needs?.map(n=>itemName(n.item)),missingItems:c.needs?.map(n=>n.item),
          needs:doc.rules.attributes.map(a=>({name:a.id,value:agent?.attributes[a.id]??a.initial,max:a.max}))};});},
      ...(doc.project.settings?.gatherings?{gatherings:{view:()=>game!.gatheringView(),
        person:(id:string)=>({name:names().get(id)??id,portrait:game!.modelOf(id)?.portrait}),
        date:(day:number)=>{const c=doc.project.settings?.calendar;if(!c)return {day,month:'Dia',label:'Dia '+day};const d=dateOf(c,day);return {day:d.day,month:d.monthName,label:d.label};},
        plan:p=>{game!.planGathering(p);sounds.play('ordem');update();},
        cancel:()=>{game!.cancelGathering();update();},
        release:()=>{game!.releaseForGathering();sounds.play('ordem');update();},
        show:()=>{const n=game!.gatheringView()?.next;if(n&&n.mapId===game!.mapId)lookAt(n.x,n.y);}}}:{}),
      tasks:{move:(who,id,to)=>{game!.moveTask(who,id,to);update();},cancel:(who,id)=>{game!.cancelTask(who,id);update();},
        pause:(who,on)=>{if(paused)return;if(on)game!.takeBreak(who);else game!.endBreak(who);sounds.play('ordem');update();},
        release:who=>{if(paused)return;game!.release(who);sounds.play('ordem');update();},
        show:(who,id)=>{shownTask=id===undefined?undefined:{who,id};draw();}},
      hovered:()=>hover&&whoAt(hover.x,hover.y)?.id,
      training:id=>game!.trainingOf(id),train:(id,trade,n)=>game!.train(id,trade,n),chooseAbility:(id,trade,level,ability)=>{const ok=game!.chooseAbility(id,trade,level,ability);if(ok)update();return ok;},
      profile:id=>{const p=game!.likesOf(id);return {about:p?.about,traits:p?.traits,ways:game!.waysKnown(id),tastes:game!.tastesKnown(id)};},
      bond:(from,to)=>game!.bond(from,to).label,friendHearts:(from,to)=>game!.heartsBetween(from,to),
      reacted:(id,item)=>{const t=game!.tastesKnown(id).find(k=>k.item===item);rumble('presente');app.message(`${names().get(id)??id} ${TASTE_REACTION[t?.taste??'neutral']}: ${itemName(item)}.`);},
      gaveMoney:(id,amount)=>{rumble('presente');app.message(`${names().get(id)??id} guardou ${amount} ${amount===1?'moeda':'moedas'}.`);update();},
      anchor:id=>{const g=game!,who=shown.get(id),box=canvas.getBoundingClientRect(),frame=viewport.getBoundingClientRect();
        // No name over someone who is behind a closed door.
        const d=doors.get(id);if(!who||!box.width||d?.entering&&doorMotion(true,performance.now()-d.start).done)return;
        const cell=box.width/g.map.width;return {x:box.left-frame.left+who.x*cell,y:box.top-frame.top+who.y*cell,cell};},
      night:{ready:()=>!paused&&game!.nightSkippable,running:()=>skipping,toggle:()=>void skipNight()},
      clock:()=>({day:game!.day,hour:game!.hour,date:game!.date?.label,dateHint:game!.date&&[game!.date.season?.name,'ano '+game!.date.year].filter(Boolean).join(', '),sky:doc.project.settings?.sky?{weather:game!.weather,cloudy:game!.cloudy,night:isNight(game!.hour,doc.project.settings.sky),fullMoon:game!.fullMoon,
        /* Only states the game really knows: strong sun in a heat wave, a meteor
           shower, a forced rainbow, and wind sampled where the camera looks
           (0.8 is the presentation line for "strong"; the sample is real). Mist
           and partly cloudy have no global state, so they are not invented. */
        heat:game!.heatwave&&heatSunHour(game!.hour,doc.project.settings.sky.weather?.heat)&&game!.map.weatherExposed!==false,
        meteors:game!.meteorShower,rainbow:game!.devRainbow===true,
        windStrong:(game!.windAt(cam.x,cam.y)?.speed??0)>=0.8}:undefined}),
      zoom:by=>{const view=seeing();if(view)glideZoom(cam,view,game!.map,by>0?1.2:1/1.2);},
      follow:{on:id=>game!.focus.watching&&game!.focus.following===id,toggle:id=>{game!.focus.toggleFollow(id);}},
      menuSound:open=>sfx(open?'pop':'puff'),
      focus:id=>{const g=game!,who=g.characters().find(c=>c.id===id);if(!who)return;if(g.focus.following!==id)g.focus.exitFollow();
        lookAt(who.x,who.y);},
      paused:()=>timePaused,togglePause:()=>{if(controlsLocked())return;timePaused=!timePaused;paused=timePaused||menuPaused;start();},
      speed:()=>speeds.indexOf(String(speed)),setSpeed:i=>{if(controlsLocked())return;speed=Number(speeds[i]);timePaused=false;paused=menuPaused;start();},
      selected:()=>game!.focus.card||undefined,rename:(id,name)=>{game!.rename(id,name);update();},select:(id,quiet)=>{choose(id,quiet);},release:()=>release(),
      talk:id=>{void talkWith(id);},
      request:(id,deliver)=>{if(deliver)game!.deliverRequest(id);else game!.refuseRequest(id);update();},
      openMenu:openPause,
      areaBox:()=>{const g=game!,box=canvas.getBoundingClientRect(),frame=viewport.getBoundingClientRect();if(!area||!box.width)return;
        const cell=box.width/g.map.width,{a,b}=area;return {x:box.left-frame.left+Math.min(a.x,b.x)*cell,y:box.top-frame.top+Math.min(a.y,b.y)*cell,w:(Math.abs(a.x-b.x)+1)*cell,h:(Math.abs(a.y-b.y)+1)*cell};},error:e=>{app.message(e);hud?.refused(e);},
      menu:{save:()=>{void openSaveScreen('save','pause');},
        load:()=>{void openSaveScreen('load','pause');},
        pause:()=>{menuPaused=true;paused=true;start();},resume:()=>{menuPaused=false;paused=timePaused;start();},
        restart:()=>{void confirmDialog(viewport,{title:'Recomeçar do início?',
          text:'O que não foi salvo se perde.',confirm:'Recomeçar'}).then(ok=>{
          if(ok){bootAgain=true;fresh();menuPaused=false;timePaused=false;paused=false;app.render();}
          else hud?.show('pause');});},
        exit:app.player?{label:'Sair para o início',run:()=>{
          void confirmDialog(viewport,{title:'Voltar ao início?',
            text:scheduler.hasUnsavedChanges
              ?'Mudanças ainda não salvas serão descartadas. Salve antes se quiser guardá-las.'
              :'Sua partida está salva.',
            confirm:'Sair'}).then(ok=>{if(ok)location.reload();else hud?.show('pause');});}}
          :{label:'Sair do teste',run:stopTest}},
      buy:(currency,offer,to)=>{const bought=game!.buyItem(currency,offer,to);scheduler.markDirty();scheduler.notify('buy');return bought;},
      interior:(on:boolean)=>{inside=on;},
      shelter:id=>{const g=game!,s=g.shelterList().find(t=>t.id===id);if(!s)return undefined;
        const occupants=g.characters().filter(c=>c.inside===id).map(c=>{const model=g.modelOf(c.id),sprite=model?.sprite;
          const picked=sprite&&poseOf(sprite,c.actionMotion==='sleep'?'sleep':c.actionMotion==='sit'?'sit':'idle','down');
          const frame=picked&&sprite?.frames[picked.clip.frames[picked.start]];
          return {id:c.id,name:c.name,asleep:c.actionMotion==='sleep',portrait:model?.portrait,...(sprite&&frame?{sprite:{image:sprite.image,width:sprite.width,height:sprite.height,frame,flip:picked.flip}}:{})};});
        return {name:s.name,inside:s.inside,owner:g.characters().find(c=>c.id===s.owner)?.name,occupants};},
      houses:{catalog:()=>game!.houseCatalog,forSale:()=>game!.houseSale,view:id=>{const g=game!,occupants=g.characters().filter(c=>c.inside===id).map(c=>{const model=g.modelOf(c.id),sprite=model?.sprite;
          const picked=sprite&&poseOf(sprite,c.actionMotion==='sleep'?'sleep':c.actionMotion==='sit'?'sit':'idle','down');
          const frame=picked&&sprite?.frames[picked.clip.frames[picked.start]];
          return {id:c.id,name:c.name,asleep:c.actionMotion==='sleep',portrait:model?.portrait,...(sprite&&frame?{sprite:{image:sprite.image,width:sprite.width,height:sprite.height,frame,flip:picked.flip}}:{})};});
        return {...g.houseView(id),occupants};},act:(id,action)=>{game!.houseAct(id,action);sounds.play('colocar');update();const owner=game!.takeHouseCutscene();if(owner)void houseCutscene(owner);},
        snapshot:id=>{const back=game!.houseSnapshot(id);return ()=>{back();update();};},
        stock:()=>game!.houseStock,buy:item=>{game!.buyForHouse(item);sounds.play('coletar');update();},demolish:id=>{game!.demolishHouse(id);sounds.play('colocar');update();},housed:()=>game!.housed(),low:id=>(game!.houseList().find(h=>h.id===id)?.y??0)>game!.map.height/2,
        coins:()=>game!.store?.money[economy.currencies[0]?.id??'']??0,people:()=>game!.characters().map(c=>({id:c.id,name:c.name})),knows:item=>game!.knownItem(item)},
      build:economy.buildings?.length||economy.items.some(i=>i.piece)?{
        ...fenceHost(),
        stock:(item,carried)=>{const g=game!,store=g.store!;return (store.inventory[item]??0)+(store.warehouse[item]??0)+(carried?Object.values(g.sim.state().agents).reduce((n,a)=>n+(a.inventory[item]??0),0):0);},
        buildings:()=>(economy.buildings??[]).filter(b=>game!.unlockedBuilding(b.id)),sites:()=>game!.buildSites(),
        check:(id,at)=>game!.buildProblem(id,at),place:(id,at)=>{const site=game!.placeBuilding(id,at);sounds.play('colocar');update();return site;},
        paused:()=>timePaused,assign:(site,ids)=>{if(paused)return;const g=game!,now=g.buildSites().find(s=>s.id===site)?.team??[];
          release();for(const id of now)if(!ids.includes(id))g.dismissBuilder(site,id);
          for(const id of ids)if(!now.includes(id))g.assignBuilder(site,id);
          update();},
        item:itemView,
        art:b=>{if(b.house){if(!housePreview||housePreview.version!==artVersion)housePreview={version:artVersion,url:yardPicture(newHouse(),false).toDataURL()};return housePreview.url;}
          return thumb(b.pack,b.prop);},
        origin:()=>{const g=game!,box=canvas.getBoundingClientRect(),frame=viewport.getBoundingClientRect();if(!box.width)return;
          return {x:box.left-frame.left,y:box.top-frame.top,cell:box.width/g.map.width,width:g.map.width,height:g.map.height};}
      }:undefined,
      dev:devHost,
      blocked:()=>menu.open||!!saveScreen||eventRunning()||!!document.querySelector('dialog[open]')});
    // shop.open events use the same shop, money and containers as the HUD.
    const screen=hud;
    stage.actions.openShop=async(shop,signal)=>{if(!sellsFrom(economy,shop))return false;await screen.openShop(shop,signal);return true;};
  }
  // The dark margin around the map also counts as "outside".
  viewport.addEventListener('pointerdown',e=>{if(e.target===viewport)release();});
  viewport.addEventListener('click',e=>{if((e.target as Element).closest?.('button'))sounds.play('clique');},true);
  if(titleUp){
    const enter=()=>{titleUp=false;titleShowing=false;titleScreen=undefined;menuPaused=false;paused=timePaused;screenStage?.rest(false);drawn='';start();music();hud?.update();};
    /* Iniciar: white fades over the title, the same loading screen is
       revealed from it, the game scene warms up behind it and white lifts
       off the game, so the first frames never hitch. */
    const startWithLoading=async()=>{const screen=showLoading(doc.project);screen.step('Carregando…',.6);
      await new Promise(done=>setTimeout(done,480));
      titleScreen?.dispose();enter();draw();await settle(30);screen.finish();};
    startWithLoadingRef.current=startWithLoading;
    /* O título já fala a língua do projeto: as frases do próprio motor (core/strings.ts) leem o
       idioma em uso a partir daqui, antes de qualquer outro ponto (D7). */
    setEngineTexts(doc.project.localization,activeLanguage(doc.project));
    titleScreen=mountTitle(viewport,{project:doc.project,modules:doc.modules,hasSave:false,
      /* Continuar: the title fades to white first, then the last partida
         loads behind the boat loading screen and white lifts off it. */
      onContinue:()=>{void (async()=>{
        const slots=await slotsReady,last=slots.lastPlayed();
        if(!last){app.message(new Error('Nenhum save.'));return;}
        sfx('start');
        await loadSlot(last.island,last.kind);
      })();},
      onLoad:()=>{void openSaveScreen('load','title');},
      /* Novo jogo opens the squares: pick a free island, name it, then
         Começar. Occupied islands show but cannot be picked. */
      onNew:()=>{void openSaveScreen('new','title');},
      onOptions:host=>{const close=()=>{host.hidden=true;host.replaceChildren();};
        const draw=()=>host.replaceChildren(settingsWindow(close,draw,'',()=>host.replaceChildren(keysWindow(draw,draw,()=>{}))));
        draw();}});
    /* The saves open (and migrate) behind the loading screen; Continuar
       and Carregar light up with the last partida when they are ready. */
    refreshTitleSaves();
  }
  /* Lift the barrier only when everything is decoded and the first frames, where
     ground chunks paint and textures reach the video card, happened behind the
     screen. A stuck asset or a missing Phaser never traps the player outside. */
  if(starting)bootDone=(async()=>{
    try{
      await preloaded;
      await slotsReady; /* saves open and migrate behind this screen */
      bootScreen?.step('Montando o mapa…',.95);
      const until=performance.now()+10000;
      while(token===bootToken&&performance.now()<until&&!(stageFailed||screenStage?.ready&&(titleUp?titleScreen?.painted:drawn&&canvas.isConnected)))
        await new Promise(done=>requestAnimationFrame(done));
      if(token===bootToken)await settle(titleUp?2:30);
    }catch{/* the barrier lifts anyway */}
    if(token!==bootToken)return;
    booting=false;bootScreen?.finish();bootScreen=undefined;music();
  })();
  const startup=findRecipe(doc.recipes,doc.project.scene.startEffectsId??'');
  if(!doc.project.settings?.sky?.weather&&startup?.steps.some(s=>s.action==='weather.set'&&s.weather==='rain'))
    void whenBooted().then(()=>{if(canvas.isConnected)stopStorm=startStorm(viewport,()=>paused);});
  /* What the game is doing, for the benchmark: counters of the work done and what the screen
     keeps. Read by tools/play-bench.py; nothing in the game reads it. */
  Object.assign(window,{freedomPerf:()=>({...perfRead(),stage:screenStage?.stats(),
    canvases:Array.from(document.querySelectorAll('canvas')).reduce((n,c)=>n+c.width*c.height,0),
    heap:(performance as unknown as {memory?:{usedJSHeapSize:number}}).memory?.usedJSHeapSize})});
  /* Session log for AI review (docs/RUN_LOG.md): the same names the old Phaser runtime
     exposed, now on the page that actually runs the game (play.html / TESTAR). */
  Object.assign(window,{freedomProgressionMetrics:()=>game?.progressionMetrics()??null,
    freedomRunLog:()=>game?.runLog().toJSON()??null,
    freedomRunLogJSONL:()=>game?.runLog().toJSONL()??'',
    freedomDownloadRunLog:()=>{if(game)downloadRunLog(game);},
    freedomRunLogKey:runLogKey(doc.project.id)});
  /* Inspeção somente leitura (docs/AGENT.md, fase 2): uma IA olha o que o jogo está fazendo.
     Nada aqui muda o jogo; as seções são genéricas do motor e um jogo pode registrar as suas. */
  /* Hash do estado lógico (o save inteiro, resumido em 64 bits): é o que o replay compara
     entre duas execuções. Não inclui imagem nem renderização. */
  const testHash=()=>{
    if(!game)return null;
    let snapshot:unknown=undefined;
    try{snapshot=eventRunner().snapshot();}catch{/* projeto sem eventos */}
    return digest(game.save(snapshot as never));
  };
  let inspectCache:{at:number;game:unknown;state:ReturnType<NonNullable<typeof game>['inspectState']>}|undefined;
  const inspectState=()=>{const now=Date.now();
    if(!inspectCache||inspectCache.game!==game||now-inspectCache.at>100)
      inspectCache={at:now,game,state:game?.inspectState() as never};
    return inspectCache.state;};
  const inspectors=new InspectRegistry()
    .register('view',()=>{
      const rect=canvas.getBoundingClientRect();
      return {camera:{x:+cam.x.toFixed(3),y:+cam.y.toFixed(3),zoom:+cam.zoom.toFixed(2),tx:+cam.tx.toFixed(3),ty:+cam.ty.toFixed(3),tzoom:+cam.tzoom.toFixed(2),placed:cam.placed},
        box:{x:Math.round(rect.left),y:Math.round(rect.top),width:Math.round(rect.width),height:Math.round(rect.height)},
        tile:{min:TILE.min,start:TILE.start,max:TILE.max},
        map:{id:doc.project.scene.id,width:doc.project.scene.width,height:doc.project.scene.height},
        selected:selected??null,
        titleScreen:!!document.querySelector('.title-screen')};
    },'Câmera e caixa do mapa na tela')
    .register('world',()=>({
      mapId:game?.mapId??null,playerId:game?.playerId??null,
      day:game?.day??null,hour:game?+game.hour.toFixed(2):null,
      people:(game?.characters()??[]).map(c=>({id:c.id,name:c.name,x:+(c.x??0).toFixed(2),y:+(c.y??0).toFixed(2),
        doing:(game?.activityOf(c.id)??c.label??null) as string|null})),
    }),'Quem está no mapa, onde e fazendo o quê')
    .register('ui',()=>{
      const text=(el:Element|null)=>((el as HTMLElement|null)?.innerText??'').trim().replace(/\s+/g,' ').slice(0,60);
      const buttons=Array.from(document.querySelectorAll<HTMLElement>('button,[role=button],[onclick],.title-btn,[data-testid]'))
        .filter(b=>b.getClientRects().length>0).map(b=>{
        const r=b.getBoundingClientRect();
        /* label é o nome do botão para quem lê a tela (aria-label ou title): a barra do jogo é
           feita de ícones sem texto, e sem isto "Construir", "Moradores" e "Loja" não apareceriam. */
        const label=((b.getAttribute('aria-label')??b.getAttribute('title')??'') as string).trim().replace(/\s+/g,' ').slice(0,60);
        /* cls: a classe do botão. A janela de construir tem dois "Construir" (o da barra e o do
           projeto), a casa tem "Sair" e o menu tem outro "Sair": sem a classe, quem lê a tela não
           sabe qual é qual. Serve só para escolher o botão certo — o clique continua por posição. */
        const cls=(b.className||'').toString().trim().replace(/\s+/g,' ').slice(0,60)||null;
        /* O rosto do morador (e outros botões só de imagem) não tem texto nem nome acessível:
           entra pelo papel de botão, e a classe diz quem é. */
        const role=b.getAttribute('role')||null;
        return {testid:b.dataset.testid??null,cls,role,text:text(b),label,x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2),disabled:(b as HTMLButtonElement).disabled===true};
      }).filter(b=>b.text||b.testid||b.label||b.role==='button').slice(0,40);
      const dialogs=Array.from(document.querySelectorAll('dialog[open]')).map(d=>({id:d.id||null,
        speaker:text(d.querySelector('#speaker')),line:text(d.querySelector('#line')),
        actions:Array.from(d.querySelectorAll('button')).map(b=>text(b)).slice(0,8)}));
      const windows=Array.from(document.querySelectorAll<HTMLElement>('.gh')).filter(w=>w.offsetParent!==null||w.getClientRects().length>0)
        .slice(0,6).map(w=>({text:text(w)}));
      return {titleScreen:!!document.querySelector('.title-screen'),buttons,dialogs,windows,
        text:(document.body.innerText||'').replace(/\s+/g,' ').trim().slice(0,300),
        message:text(document.querySelector('#message')),
        /* O aviso do topo que está na tela agora (título e detalhe), para o agente poder lê-lo. */
        notice:((document.querySelector('.gh-notice-top') as HTMLElement|null)?.innerText??'').replace(/\s+/g,' ').trim().slice(0,160)||null,
        /* Cartão de descoberta que cobre o mapa agora (título e "Continuar"): a cena de teste fecha
           antes da foto, senão sai o cartão no lugar do mapa. */
        discovery:((document.querySelector('.gh-discovery') as HTMLElement|null)?.innerText??'').replace(/\s+/g,' ').trim().slice(0,120)||null};
    },'Tela: título, botões, diálogos e recados')
    .register('runLog',()=>{
      const log=game?.runLog().toJSON() as {summary?:unknown;entries?:unknown[]}|null;
      return log?{summary:log.summary,entries:log.entries??[]}:null;
    },'Log da partida (resumo e entradas)')
    .register('progressionMetrics',()=>game?.progressionMetrics()??null,
      'Instrumentação local de progressão para playtest: tempo ativo, marcos, espera de calendário, intervalos e XP por atividade')
    .register('residents',()=>inspectState().residents??[],'Moradores, posição, necessidades, mochila e tarefas')
    .register('inventory',()=>inspectState().inventory??null,'Inventário e armazém da comunidade')
    .register('tasks',()=>inspectState().tasks??{},'Filas de tarefas e bloqueios')
    .register('relationships',()=>inspectState().relationships??null,'Amizades e vínculos')
    .register('visitors',()=>inspectState().visitors??null,'Visitante atual e próximos')
    .register('construction',()=>inspectState().construction??[],'Obras, progresso, equipe e faltas')
    .register('economy',()=>inspectState().economy??null,'Caixa, estoque e carteiras')
    .register('progression',()=>inspectState().progression??null,'Marcos, primeiros passos, progresso e coleção')
    .register('crops',()=>inspectState().crops??[],'Plantações do mapa atual')
    .register('animals',()=>inspectState().animals??[],'Animais de fazenda do mapa atual')
    .register('climate',()=>inspectState().climate??null,'Dia, hora, clima, maré e lua')
    .register('maps',()=>inspectState().maps??[],'Todos os mapas: qual está na tela, quem anda por trás, quanto deve ao relógio e o que tem em cada um')
    .register('routines',()=>inspectState().routines??[],'Atividade e sono de cada morador')
    .register('teste',()=>({deterministic:testMode,seeded:!!seededRandomSource,seed:pageParams.get('seed'),hash:testHash()}),
      'Modo de teste: semente e hash do estado');
  Object.assign(window,{freedomInspect:(only?:string[],limit=0,entity?:string)=>inspectors.answer(only,limit,entity),
    freedomScreenOf:(wx:number,wy:number)=>{
      /* `.world` é a caixa do mapa inteiro (mapBox): o ponto do mapa vira pixel dentro dela, e
         o centro da caixa só coincide com o centro da câmera quando o mapa cabe na tela. Com o
         mapa grande (a ilha) o cálculo antigo jogava o ponto para fora da janela. */
      const rect=canvas.getBoundingClientRect(),mapSize=game?.map;
      const cellX=mapSize&&rect.width?rect.width/mapSize.width:cam.zoom,cellY=mapSize&&rect.height?rect.height/mapSize.height:cam.zoom;
      return {x:rect.left+wx*cellX,y:rect.top+wy*cellY,zoom:cellX};
    },freedomInspectRegistry:inspectors});
  /* Ponte de teste da cena de teste do Agent (só com ?teste=1): os mesmos ajustes que o painel
     DEV tem à mão — importar uma partida descartável, forçar o céu e a hora e mirar num morador.
     Nada aqui vira regra do jogo nem entra no save. */
  const devBridge=testMode?{
    'import':(raw:unknown)=>{
      devReplace(String(raw),'Partida de teste importada');
      return {day:game?.day??null,hour:game?.hour??null,mapId:game?.mapId??null};
    },
    overrides:(a:unknown)=>{
      const o=(a??{}) as {patch?:Record<string,unknown>;duration?:number|null};
      const raw=(o.patch&&typeof o.patch==='object'?o.patch:o) as Record<string,unknown>;
      const {duration:ownDuration,...rest}=raw as {duration?:number|null};
      game!.devSetOverrides(rest as never,o.patch?o.duration:ownDuration);
      return {overrides:game!.devOverrides,weather:game!.weather};
    },
    'clear-overrides':()=>{game!.devClearOverrides();return {overrides:game!.devOverrides,weather:game!.weather};},
    hour:(h:unknown)=>{game!.devSetHour(Number(h));return {hour:game!.hour};},
    camera:(id:unknown)=>{
      const who=game!.characters().find(c=>c.id===String(id));
      if(!who)return {error:'NOBODY',message:`Morador "${String(id)}" não está neste mapa.`};
      choose(who.id);lookAt(who.x,who.y);
      return {person:who.id,x:who.x,y:who.y};
    },
    /* P138: ir a outro mapa do projeto pelo mesmo caminho de quem joga (é o `travelTo` do jogo).
       Serve à cena de teste de dois mapas: visitar o segundo e voltar deixa o simulado dele
       andando sozinho, como no jogo de verdade. */
    /* Abrir uma casa na tela (o `stops[].open` do descritor): a casa por dentro, com os móveis —
       o mesmo caminho de clicar na casa e "Entrar". Só no modo de teste; nada vira regra. */
    house:(a:unknown)=>{
      const o=(a&&typeof a==='object'?a:{id:String(a??''),inside:true}) as {id?:string;inside?:boolean};
      const id=String(o.id??''),inside=o.inside!==false;
      const here=[...game!.houseList().map(h=>h.id),...game!.shelterList().map(t=>t.id)];
      if(!here.includes(id))
        return {error:'NO_HOUSE',message:`Casa "${id}" não está neste mapa (casas e tendas: ${here.join(', ')||'nenhuma'}).`};
      let opened=false;
      try{opened=!!hud?.showHouse(id,inside);}
      catch(e){return {error:'OPEN_FAILED',message:e instanceof Error?e.message:String(e)};}
      if(!opened)return {error:'OPEN_FAILED',message:`A casa "${id}" não abriu.`};
      return {house:id,inside};
    },
    travel:(id:unknown)=>{
      const mapId=String(id),maps=[game!.project.scene,...game!.project.maps??[]].map(m=>m.id);
      if(!maps.includes(mapId))
        return {error:'NO_MAP',message:`Mapa "${mapId}" não existe nesta cena (mapas: ${maps.join(', ')}).`};
      try{game!.travelTo(mapId);}
      catch(e){return {error:'TRAVEL_FAILED',message:e instanceof Error?e.message:String(e)};}
      return {mapId:game!.mapId,people:game!.characters().length};
    },
  }:undefined;
  Object.assign(window,{freedomDev:devBridge});
  /* Modo de teste (fase 3): com ?teste=1 o tempo só anda por aqui — o replay usa isto para
     repetir a mesma partida e comparar o hash do estado a cada passo. */
  Object.assign(window,{freedomTest:testMode?{
    seeded:!!seededRandomSource,seed:pageParams.get('seed'),hash:testHash,
    step:async(ticks=1)=>{
      const n=Math.max(0,Math.min(5000,Math.floor(Number(ticks)||0)));
      const g=game;let done=0;
      while(done<n&&game===g){await step();done++;}
      return {ticks:done,hash:testHash()};
    },
  }:undefined});
  return [h('div',{className:'stage play-stage'},bar,viewport,h('p',{className:'muted'},'Usa os controles definidos em Sistemas; duas direções juntas andam na diagonal, Esc pausa. Toque e clique para andar: no botão Play.'),menu),h('div',{className:'panel debug'},h('h3',{},'Debug'),info,logList)];
}

