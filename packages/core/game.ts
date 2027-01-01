import {bottleDue,bottleStateSchema,nextLetter,noBottle,type BottleNews,type BottleState,type Dug,type Opened,type Prize} from './bottle.ts';
import {perf} from './perf.ts';
/** A playable session: player movement, interaction, regions and map links, shared by Studio and runtime. */
import {shelfOffers,weekOf} from './shelf.ts';
import {advance,available,evaluateProgress,everythingOpen,milestoneGoalsDone,milestoneStateSchema,newMilestones,onSale,originLabel,pendingProgressNews,queueProgressNews,seenProgressNews,unlockAvailable,type Goal,type MilestoneState,type MilestoneUnlock} from './milestones.ts';
import {ProgressionMetrics,type ProgressionMetricsState} from './progression-metrics.ts';
/** Structural views of the progression core's origin/def shapes, so the game only relies on the fields it presents. */
type OriginLike={source?:string;ref?:string;id?:string;of?:string;achievement?:string;discovery?:string};
type ProgressDefLike={id:string;name:string;icon?:string;image?:string;secret?:boolean};
import {cellsNear,felledSchema,happens,installStarterDrops,lies,pickCells,pickSpreadCells,yields,fullMoon} from './renewal.ts';
import {installStarterKit,seedGiftFor,grantItems} from './starter-kit.ts';
import type {Felled} from './renewal.ts';
import {accepts,buy,newStore,sellRoom,sellToday,storeSchema,transfer,exchange,remapItemCounts,itemDescription} from './storage.ts';
import type {Counts,Side,Stock,Store,ShopOffer} from './storage.ts';
import {actHouse,houseCatalog,readHouses,itemOf,newHouse,noHouses,HOUSE_PATH,buyHouseItem,dropHouse,houseOnSale} from './houses.ts';
import type {HouseAction,Houses,Rarity} from './houses.ts';
import {wasteSchema,noWaste,distance,isHomeBin,binKey,homeBinContent,installWaste,wasteCategory,contentYield,type Waste} from './waste.ts';
import {tideAtHour,waterDistances,installTideDrops} from './wet-sand.ts';
import {campProps,visitAsk,visitAsks,visitDue,visitOver,visitsSchema} from './visit.ts';
import type {Visitors,Visits} from './visit.ts';
import {areaCells,beside,baseOf,solidOf,buildSchema,recyclingSchema,doorOf,missingFor,withBuilds,BUILD_RATES,BUILD_SKILL} from './construction.ts';
import type {Build,Building,Recycling} from './construction.ts';
import {curveSamples} from './organic-border.ts';
import {hammerSprite} from './construction-art.ts';
import {Simulation,MOVE_LINGER_TICKS,roll} from './simulation.ts';
import {findChance} from './rules.ts';
import {TRADES,barNeed,levelOfTrade,paceOf,pour,tradeView,newTraining} from './training.ts';
import {trustOf} from './needs.ts';
import {pendingChoices,chooseAbility,chosenAbilities} from './abilities.ts';
import {activeSlot,residentEntity,defaultRoutine} from './residents.ts';
import {DailyLife,dailyStateSchema,type DailyState} from './daily.ts';
import {campChance} from './camping.ts';
import type {DailyWorld} from './daily.ts';
import type {Resident} from './residents.ts';
import type {Agent,SimSave,Sites} from './simulation.ts';
import type {SimEvent} from './simulation.ts';
import {enteredRegions,key,validPoint,validateProject} from './model.ts';
import type {Project,Scene,Point} from './model.ts';
import type {Rules} from './rules.ts';
import {collisionOf} from './collision.ts';
import {fogGrid,fogStateSchema,inFog} from './fog.ts';
import type {FogArea,FogState} from './fog.ts';
import type {Collision} from './collision.ts';
import {weatherAt,cloudyAt,weatherPeriodHours,isNight,puddleCell,heatwaveAt,heatSunHour,meteorShowerDay,HEAT_WORK} from './weather.ts';
import {CONTENT,UPSET,bedShift,stepMood} from './mood.ts';
import {dateOf} from './calendar.ts';
import type {GameDate} from './calendar.ts';
import {newStorm,stormTick} from './lightning.ts';
import type {StormState} from './lightning.ts';
import {newNature,natureStateSchema,natureDawn,natureRain,addPiece,hasNest,isHive,natureNames,wait,cellKey,HIVE_HANG,antTrails as planAntTrails,claimAntTrail} from './nature.ts';
import type {NatureState} from './nature.ts';
import type {Weather,Sky} from './weather.ts';
import {dryDaysBefore} from './ground.ts';
import {liveOverrides,patchOverrides,absHour,devMoney,devItems,type DevOverrides} from './dev-mode.ts';
import {windAt as sampleWind,windRulesOf} from './wind.ts';
import type {WindSample} from './wind.ts';
import {findPath} from './pathfinding.ts';
import {advanceHour,sunShadow,lampLevel,heldLampFault} from './lighting.ts';
import {ResidentFocus,type HoldReason} from './selection.ts';
/** Game time advanced by one simulation tick; the player ticks every TICK_MS. */
export const TICK_MS=300;
export type GameClock={hour:number;dayLengthMs:number;enabled:boolean};
import {canStand} from './movement.ts';
import {Orchard} from './orchard.ts';
import {affinity,tierOf,talk,levelOf as bondLevel,heartsOf,type Friendship} from './friendship.ts';
import {pickTalk,told,fillTalk,type TalkPick,type TalkContext} from './dialogues.ts';
import {pickScene,played,newLog,sceneLogSchema,type SceneLog} from './scenes.ts';
import {bondOf,bondKey,withBond,tasteOf,presentOf} from './social.ts';
import type {Bonds,BondId} from './social.ts';
import {purseProfile,pursesSchema,PURSE_SHARE,type PurseProfile} from './pockets.ts';
import {marketChoices,pickMarket,marketOpen,marketMood,marketOffer,marketToday,type Market} from './market.ts';
import type {OrchardSave} from './orchard.ts';
import {propBounds,propDrawBounds,footprintCells} from './tileset-pack.ts';
import type {PropDef} from './tileset-pack.ts';
import {placedSchema,stageOf,stageWaitTicks,withPlacements,validatePlacements} from './placements.ts';
import type {Placed} from './placements.ts';
import {activePage} from './pages.ts';
import {Random} from './random.ts';
import {BAG_SLOTS,areaAt,biting,hotspots,isWater,shores} from './fishing.ts';
import {withTagged,withTagRules,isTagged,taggedAt} from './tags.ts';
import {GATHER_KINDS,GATHER_MAX,GATHER_RADIUS,around} from './gather.ts';
import {Gatherings,gatheringsSchema,gatheringsSaveSchema} from './gatherings.ts';
import type {GatheringHost,GatheringPlan,GatheringsSave} from './gatherings.ts';
import {MAX_BATCH,TASK_SLOTS,residentTaskSlots,tasksSchema,breaksSchema} from './duties.ts';
import type {Task,Tasks,Breaks,TaskView} from './duties.ts';
import {LOW,PECKISH} from './needs.ts';
import {gain,levelOf,progressSaveSchema} from './progress.ts';
import {collectionSchema,discoverIn,itemGroup,itemType,natureCatalog,natureKey,natureType,type CollectionEntry,type CollectionState} from './collection.ts';
import {interactionsOf,mixId,mixItems,resolveMix} from './pot.ts';
import type {Progress} from './progress.ts';
import type {GatherKind} from './gather.ts';
import type {ParallelPage} from './parallel.ts';
import type {EventState,EventValue} from './events.ts';
import {think,newMind,ticksPerStep,behaviorNames} from './behavior.ts';
import {RunLog} from './run-log.ts';
import {ACTIVITY_PRIORITY,ActivityLabels,ambienceLabel,sightingLabel,type ActivityCandidate} from './activity-label.ts';
import {createWildlife} from './wildlife.ts';
import {farmChances,farmSaveSchema,farmSpecies,rollFarmIdentity} from './farm-animals.ts';
import type {FarmAnimal,FarmSpecies} from './farm-animals.ts';
import {firstStepsStateSchema,FIRST_STEPS,FIRST_STEP_PARTS,FIRST_STEP_HINTS,FIRST_STEP_NAMES,learnFirstStep,learnFirstStepPart,newFirstSteps,nextFirstStep,requestsIntroduced,discoveryHint,type DiscoveryHint,type FirstStep,type FirstStepPart,type FirstStepsState} from './first-steps.ts';
import type {Mind,Behavior} from './behavior.ts';
export type Direction='up'|'down'|'left'|'right';
const delta:Record<Direction,Point>={up:{x:0,y:-1},down:{x:0,y:1},left:{x:-1,y:0},right:{x:1,y:0}};
type SceneryProp=NonNullable<Scene['packProps']>[number];
export type GameEvent=SimEvent|{type:'prop.transition';animation:'fall';source:SceneryProp;direction:-1|1}|{type:'startle';entityId:string}|{type:'nature.sting';entityId:string}|{type:'nature.swarm';entityId:string;at:Point;/** True while the hive still hangs in its tree: the bees chase, then go home. False once the tree fell: they chase, then leave for good. */returns?:boolean}|{type:'nature.ants';at:Point}|{type:'nature.critter';at:Point}|{type:'region.entered';entityId:string;regionId:string;eventId?:string}|{type:'map.entered';mapId:string}
  |{type:'event.trigger';eventId:string;owner:string;trigger:'touch'|'auto'|'timer'}|{type:'gather.ended';entityId:string;reason:string}|{type:'level.up';level:number}
  /** A dish made for the first time. */
  |{type:'recipe.learned';entityId:string;recipe:string}
  /** A mix that was nearly a recipe: the thing it lacked, or the kind of station it needs. */
  |{type:'recipe.hint';entityId:string;item?:string;place?:string};
/** What events changed in a map: hidden or removed things, new ones, and where returning ones stood. */
export type MapChanges={off:string[];removed:string[];added:SceneSpec[];addedProps?:SceneryProp[];at:Record<string,Point>};
export type SceneSpec={kind:'character'|'object';id:string;name?:string;model?:string;type?:string;eventId?:string;x:number;y:number};
export type Timer={id:string;remaining:number;every?:number;eventId:string};
export type WorldChanges={/** Characters who stopped being controlled, or were taken over, and now live on another map. */moved:Record<string,string>;maps:Record<string,MapChanges>;behaviors:Record<string,Behavior>;frozen:string[];timers:Timer[];day:number;playerHidden:boolean};
const noChanges=():WorldChanges=>({moved:{},maps:{},behaviors:{},frozen:[],timers:[],day:1,playerHidden:false});
export type Interaction={kind:'event';eventId:string;owner:string}|{kind:'order';label:string}|{kind:'none';reason:string};
/** A recipe of the cooking fire (benches and kilns use other ids). */
const isDish=(i:{id:string})=>i.id.startsWith('receita');
/** How long a campfire glows after it goes out, in turns of the game. */
const EMBER_BEATS=200;
const PRESENT_EVERY=3;
export type Conversation={who:string;speaker:string;pick:TalkPick;values:Record<string,string|number|undefined>;text:string;choices:{id:string;text:string}[]};
/** A tent being packed into its owner's bag, or pitched out of it: the adapter animates it shrinking to (or growing from) the character. */
export type TentFx={kind:'pack'|'pitch';owner:string;build:string;pack:string;prop:string;at:Point;w:number;h:number};
export type GameSave={schemaVersion:1;/** Playtest progression instrumentation (P127); optional, absent in old saves. */metrics?:ProgressionMetricsState;bottle?:BottleState;gatherings?:GatheringsSave;milestones?:MilestoneState;firstSteps?:FirstStepsState;dailyState?:DailyState;pins?:{id:string;mapId:string;x:number;y:number;name?:string}[];progress?:Progress;collection?:CollectionState;tasks?:Tasks;breaks?:Breaks;away?:string[];/** Resident who started here, and whether their starting seed was handed over. */ starter?:string;starterGift?:boolean;visits?:Visits;/** Newcomers of a bought bottle invitation, waiting for the player to pick one. */ invite?:string[];fog?:FogState;houses?:Houses;recycling?:Recycling;waste?:Waste;bonds?:Bonds;friends?:Record<string,Friendship>;scenes?:SceneLog;known?:Record<string,string[]>;names?:Record<string,string>;/** Held-lantern faults already commented on, so one fault gets one line even after a reload. */ heldLampSaid?:string[];/** Coins each resident keeps for personal tastes. */ purses?:Record<string,number>;/** Day each piece of regrowing scenery was found missing. */ renewal?:Record<string,number>;felled?:Felled[];nature?:NatureState;storm?:StormState;orchard?:OrchardSave;farmAnimals?:FarmAnimal[];cleared?:Record<string,number[]>;clearedProps?:Record<string,number[]>;painted?:Record<string,Record<string,string>>;store?:Store;placements?:Placed[];builds?:Build[];mapId:string;player?:string;footOffset?:Point;sims:Record<string,unknown>;events?:EventState;clock?:GameClock;hour?:number;residents?:Record<string,Agent>;world?:WorldChanges};
/** Scenery that counts as a flower or mushroom. */
export class Game{
  /** Money, inventory and warehouse; only in projects with an economy. */
  store?:Store;
  private planted:Placed[]=[];
  /** Cells of each map where the ground cover was cut. */
  private cleared:Record<string,number[]>={};
  /** Scenery props the scythe cleared (decorative flowers), by map: cell index of each one. */
  private clearedProps:Record<string,number[]>={};
  /** Ground the player painted, by map and cell index: which brush. */
  private painted:Record<string,Record<string,string>>={};
  private storm:StormState=newStorm();
  private taken:Record<string,number>={};
  private nature:NatureState=newNature();
  private felled:Felled[]=[];
  private bonds:Bonds={};private friends:Record<string,Friendship>={};private sceneLog=newLog();private sceneClock=0;
  /** Items each character was already given as a present: that is how tastes are found out. */
  private gifted:Record<string,string[]>={};
  /** Money the player handed to each resident: theirs, for personal tastes, not the community's. */
  private purses:Record<string,number>={};
  /** Player-chosen names, by character id; the authored name stays the default. */
  private names:Record<string,string>={};
  /** Faults of a carried light already commented on (ids from heldLampFault). */
  private heldLampSaid=new Set<string>();
  private builds:Build[]=[];
  /** Characters of the cast who have not arrived on the island yet. */
  private away:string[]=[];
  /** The resident who was here at the start: brings the starting seed. */
  private starter?:string;private starterGift=false;
  private visits:Visits={next:2,joined:0};
  /** Newcomers of a bought bottle invitation, waiting for the player to pick one. */
  private invite?:string[];
  private fogState:FogState={};
  /** Areas that just opened and whose little scene has not played yet this session, and who had just arrived. */
  private fogPending:{id:string;guest:string}[]=[];
  /** What the player asked of each resident, first to last, and who was let off for a while. */
  private duties:Tasks={};private breaks:Breaks={};
  private gatherings?:Gatherings;
  private progress:Progress={xp:0,done:{}};
  /** What the community has found, for the collection book. */
  private collection:CollectionState={};
  private milestones:MilestoneState=newMilestones();private idleTicks=0;
  /** Distinct skies/seasons lived through, recomputed once per day (weather/seasons goals). */
  private skyCache?:{day:number;skies:Set<string>;seasons:Set<string>};
  /** Local playtest instrumentation (P127): observes only, never feeds gameplay. */
  private metrics=new ProgressionMetrics();private sessionStartActiveMs=0;
  /** False while the constructor seeds the collection: starting stock is not a discovery. */
  private metricsLive=false;private metricsMuted=0;
  private firstSteps:FirstStepsState=newFirstSteps();
  private marks:{id:string;mapId:string;x:number;y:number;name?:string}[]=[];
  private raised=new Set<string>();
  private recycling:Recycling={};
  /** Persisted bin levels, bags carried by residents and active trips to recycling. */
  private waste:Waste=noWaste();
  /** Whether the tide is low, for the beach finds of the exposed sand. */
  private tideLow:boolean|undefined;
  /** Modo DEV, session only: never written into the save. */
  private devOver:DevOverrides={};
  private devClockFrozen=false;
  get devOverrides():DevOverrides{return liveOverrides(this.devOver,this.day,this.hour);}
  get devFrozenClock(){return this.devClockFrozen;}
  /** A level reached between turns, told on the next one. */
  private pendingLevel=0;
  private houses=noHouses();
  /** When a resident just got a house: who it is, for the adapter's short scene. Cleared when taken. */
  private houseCutscene?:string;
  /** Tents packed or pitched since the adapter last asked. */
  private tentFx:TentFx[]=[];
  /** What each waiting site still lacks; refreshed every turn its builders are there. */
  private lacking=new Map<string,Counts>();private finished=false;
  readonly project:Project;readonly rules:Rules;private sims=new Map<string,Simulation>();private crossing=false;private wading=false;
  /** The controlled character (in a game without one, simply the first of the cast). */
  playerId:string;
  /** Where the player is inside its cell, measured from the centre. */
  private offset={x:0,y:0,cell:''};private minds=new Map<string,Mind>();
  mapId:string;facing:Direction='down';
  clock?:GameClock;
  /** Schedule time while no day/night clock exists. */
  private routineHour:number;
  /** Global NPCs: needs and inventory travel with them; `here` are the ones on the current map. */
  private carried:Record<string,Agent>={};private here=new Set<string>();private shown?:Scene;
  private slots=new Map<string,string>();private leaving=new Map<string,string>();
  /** The host points this at the event variables, so page conditions can see them. */
  variables:()=>ReadonlyMap<string,EventValue>=()=>new Map();
  private changes:WorldChanges=noChanges();
  private lastHour=0;
  private daily?:DailyLife;
  /** The one line shown for each resident, held steady between ticks. */
  private activityLabels=new ActivityLabels();private wildlife=createWildlife();
  private farm:FarmAnimal[]=[];
  private activityCache=new Map<string,{tick:number;list:ActivityCandidate[]}>();
  private orchard:Orchard;
  run!:RunLog;private runTick=0;
  private faces=new Map<string,Direction>();private touching?:{map:string;ids:Set<string>};private fired=new Set<string>();
  constructor(project:Project,rules:Rules,saved?:GameSave,random:()=>number=Math.random){
    this.project=structuredClone(project);this.run=new RunLog(project.id);
    const prepared=structuredClone(rules);
    installWaste(this.project,prepared);
    installTideDrops(this.project);installStarterDrops(this.project);installStarterKit(this.project);
    this.rules=withTagRules(prepared);
    this.houses=noHouses(this.houseCatalog.stock);
    // A house has its own stove: what a fire cooks can be cooked indoors.
    const rest=this.rules.objectTypes.find(t=>t.id===this.rules.needs?.rest.objectType);
    const dishes=[...new Map(this.rules.objectTypes.filter(t=>t.id!=='tag-casa-cozinha').flatMap(t=>t.interactions.filter(isDish)).map(i=>[i.id,i])).values()];
    if(rest&&(dishes.length||this.rules.pot?.stations['tag-casa-cozinha'])&&!this.rules.objectTypes.some(t=>t.id==='tag-casa-cozinha'))this.rules.objectTypes.push({...rest,id:'tag-casa-cozinha',label:'Casa',interactions:[...rest.interactions,...dishes]});
    this.orchard=new Orchard(this.project,saved?.orchard);
    validatePlacements(this.project,this.rules);
    if(this.project.economy)this.store=saved?.store?storeSchema.parse(structuredClone(saved.store)):newStore(this.project.economy);
    for(const counts of this.store?[this.store.inventory,this.store.warehouse]:[])remapItemCounts(counts,this.project.economy!.aliases??{});
    const first=project.scene.entities.find(e=>e.id==='player')??project.scene.entities[0];
    if(!first)throw Error('Coloque um personagem no mapa inicial para jogar.');
    this.playerId=first.id;
    this.mapId=project.scene.id;
    this.routineHour=(project.routine??defaultRoutine).startHour;
    const start=project.settings?.start;
    if(!saved&&start?.residents){
      const cast=new Set((project.characters??[]).map(c=>c.id));
      const pool=project.scene.entities.filter(e=>e.id!=='player'&&e.model&&cast.has(e.model)).map(e=>e.id);
      while(pool.length>start.residents){const [out]=pool.splice(Math.floor(random()*pool.length),1);this.away.push(out);}
      if(this.away.includes(this.playerId)&&pool[0])this.playerId=pool[0];
    }
    if(!saved){
      const cast=new Set((project.characters??[]).map(c=>c.id));
      const here=project.scene.entities.filter(e=>e.model&&cast.has(e.model)&&!this.away.includes(e.id));
      this.starter=(here.find(e=>e.id!==this.playerId)??here[0])?.id;
    }
    if(!saved&&start?.shelter){
      const {building,x,y}=start.shelter;
      if(!this.blueprint(building)?.shelter)throw Error('Abrigo inicial desconhecido: '+building);
      this.builds.push({id:'abrigo-inicial',building,mapId:this.mapId,x,y,progress:1,total:1,paid:true,done:true});
      // The starting tent belongs to the starting character: the first of the
      // cast who is already here (in a god game that may be the playerId).
      const cast=new Set((project.characters??[]).map(c=>c.id));
      const here=project.scene.entities.filter(e=>e.model&&cast.has(e.model)&&!this.away.includes(e.id));
      const owner=(here.find(e=>e.id!==this.playerId)??here[0])?.id;
      if(owner)this.houses.homes['abrigo-inicial']={...newHouse(),owner};
    }
    this.visits.next=project.settings?.visitors?.first??2;
    if(saved){
      this.away=[...saved.away??[]];
      this.starter=typeof saved.starter==='string'?saved.starter:undefined;
      this.starterGift=saved.starterGift===true;
      if(saved.visits)this.visits=visitsSchema.parse(saved.visits);if(saved.invite)this.invite=[...saved.invite];
      if(saved.fog)this.fogState=fogStateSchema.parse(saved.fog);
      this.heldLampSaid=new Set((saved.heldLampSaid??[]).filter(x=>typeof x==='string').slice(-64));
      this.duties=tasksSchema.parse(saved.tasks??{});this.breaks=breaksSchema.parse(saved.breaks??{});
      if(saved.progress)this.progress=progressSaveSchema.parse(saved.progress);
      if(saved.collection){this.collection=collectionSchema.parse(structuredClone(saved.collection));for(const f of Object.values(this.collection))f.seen??=true;}
      if(saved.milestones)this.milestones=milestoneStateSchema.parse(structuredClone(saved.milestones));
      // A save from before grants existed already lived past its milestones:
      // never hand their kits over retroactively.
      this.milestones.granted??=this.milestones.reached;
      if(saved.firstSteps)this.firstSteps=firstStepsStateSchema.parse(structuredClone(saved.firstSteps));
      this.marks=(saved.pins??[]).map(p=>({id:String(p.id),mapId:String(p.mapId),x:Math.trunc(p.x),y:Math.trunc(p.y),...(typeof p.name==='string'&&p.name.trim()?{name:p.name.trim().slice(0,32)}:{})}));
      if(typeof saved.hour==='number'&&saved.hour>=0&&saved.hour<24)this.routineHour=saved.hour;
      this.carried=structuredClone(saved.residents??{});
      for(const a of Object.values(this.carried))this.remapBag(a);
      this.changes={...noChanges(),...structuredClone(saved.world??{})};
      if(saved.schemaVersion!==1||!this.allMaps().some(m=>m.id===saved.mapId))throw Error('Save incompatível com este projeto.');
      this.mapId=saved.mapId;
      this.cleared=structuredClone(saved.cleared??{});
    this.clearedProps=structuredClone(saved.clearedProps??{});
      this.painted=structuredClone(saved.painted??{});this.taken={...saved.renewal};this.felled=felledSchema.parse(saved.felled??[]);
      if(saved.bottle)this.bottle=bottleStateSchema.parse(structuredClone(saved.bottle));
      if(saved.storm)this.storm={...saved.storm};
      if(saved.nature)this.nature=natureStateSchema.parse(saved.nature);
      this.bonds={...saved.bonds};this.friends=structuredClone(saved.friends??{});this.sceneLog=saved.scenes?sceneLogSchema.parse(saved.scenes):newLog();this.gifted=structuredClone(saved.known??{});this.names=structuredClone(saved.names??{});this.purses=pursesSchema.parse(saved.purses??{});
      this.planted=placedSchema.parse(saved.placements??[]);
      const ids=new Set<string>(),cells=new Set<string>();
      for(const p of this.planted){
        const map=this.allMaps().find(m=>m.id===p.mapId),cell=p.mapId+':'+key(p);
        const stage=stageOf(this.project.economy,p);
        if(!map||!validPoint(p,map.width,map.height)||!stage||(p.remaining!==undefined&&(!(stage.advanceOn||stage.autoAdvance||stage.advanceOnWeather)||p.remaining>(stageWaitTicks(stage,Math.round((saved.clock?.dayLengthMs??(this.project.routine??defaultRoutine).dayLengthMs)/TICK_MS))??0)))||ids.has(p.id)||cells.has(cell))throw Error('Item colocado inválido no save.');
        ids.add(p.id);cells.add(cell);
      }
      this.builds=buildSchema.array().max(10000).parse(saved.builds??[]);
      if(saved.houses)this.houses=readHouses(saved.houses,this.houseCatalog.items);
      if(saved.recycling)this.recycling=recyclingSchema.parse(saved.recycling);
      if(saved.waste)this.waste=wasteSchema.parse(structuredClone(saved.waste));
      for(const b of this.builds)if(!this.blueprint(b.building)||!this.allMaps().some(m=>m.id===b.mapId))throw Error('Obra inválida no save.');
      this.farm=farmSaveSchema.parse(structuredClone(saved.farmAnimals??[]));
      {const ids=new Set<string>();for(const a of this.farm){const map=this.allMaps().find(m=>m.id===a.mapId),sp=this.farmSpeciesOf(a.species);
        if(ids.has(a.id)||!map||!sp||!sp.variants.some(v=>v.id===a.variant)||
          !(a.x>=0&&a.y>=0&&a.x<map.width&&a.y<map.height)||!validPoint(a.home,map.width,map.height))throw Error('Animal de fazenda inválido no save: '+a.id);ids.add(a.id);}}
      if(saved.player&&this.definition(saved.player))this.playerId=saved.player;
      const c=saved.clock;
      if(c){
        if(!Number.isFinite(c.hour)||c.hour<0||c.hour>=24||!(c.dayLengthMs>=1000)||typeof c.enabled!=='boolean')throw Error('Relógio inválido no save.');
        this.clock={...c};
      }
      for(const [id,data] of Object.entries(saved.sims))this.sims.set(id,this.build(id,data));
    }
    if(!this.sims.has(this.mapId))this.sims.set(this.mapId,this.build(this.mapId));
    this.occupants();
    if(saved)this.reconcileTents();
    if(saved&&!this.starter){
      const cast=new Set((project.characters??[]).map(c=>c.id));
      const here=project.scene.entities.filter(e=>e.model&&cast.has(e.model)&&!this.away.includes(e.id));
      this.starter=(here.find(e=>e.id!==this.playerId)??here[0])?.id;
    }
    if(saved&&!this.starterGift){
      // Already talked to them in an older save: the seed is not owed late.
      const s=this.starter?this.sim.statesOf(this.starter):undefined;
      if(s&&(s.g_seen||s.k_talks||s.c_seen))this.starterGift=true;
    }
    if(!saved)this.grantMilestones(this.milestones.reached);
    this.seedCollection();this.seedFirstSteps();
    const off=saved?.footOffset;
    if(off&&Number.isFinite(off.x)&&Number.isFinite(off.y)&&off.x>=-.5&&off.x<.5&&off.y>=-.5&&off.y<.5){
      const p=this.position,foot={x:p.x+.5+off.x,y:p.y+.5+off.y},c=this.walls(this.map);
      if(canStand(c,foot,foot,[]))this.offset={...off,cell:this.mapId+':'+key(p)};
    }
    const gathering=this.project.settings?.gatherings;
    if(gathering&&this.project.daily)this.gatherings=new Gatherings(gatheringsSchema.parse(gathering),saved?.gatherings&&gatheringsSaveSchema.parse(saved.gatherings));
    if(this.project.daily){
      this.daily=new DailyLife(this.project.daily);
      if(saved?.dailyState)this.daily.restore(dailyStateSchema.parse(structuredClone(saved.dailyState)));
      if(!saved)for(const [pair,bond] of Object.entries(this.project.daily.bonds??{}))this.bonds[pair]=bond as BondId;
    }
    this.lastHour=this.hour;
    if(saved?.metrics!==undefined)this.metrics=new ProgressionMetrics(saved.metrics);
    this.sessionStartActiveMs=this.metrics.activeMs;
    this.metrics.begin(this.metricsStamp(),saved?[]:this.characters().map(c=>c.id),!!saved&&saved.metrics===undefined);
    if(!saved&&this.milestoneRules?.list[0])this.metrics.milestoneReached(1,this.milestoneRules.list[0].day??0,this.metricsStamp());
    this.metricsLive=true;
    this.run.record({day:this.day,hour:this.hour,tick:0,actor:'world',kind:saved?'run.loaded':'run.started',label:this.project.title,mapId:this.mapId,data:{player:this.playerId,residents:this.characters().map(c=>({id:c.id,name:c.name}))}});
    this.logActivities();
    this.orchard.sync(this.allMaps().map(m=>this.changed(m)));this.supplyFruit();if(!saved)this.renew(true);
  }
  /** Fog over parts of a map (settings.fog): each closed until enough newcomers join, then open for good. */
  fogClosed(mapId=this.mapId):FogArea[]{
    if(this.devOverrides.fogPreview)return [];
    return (this.project.settings?.fog??[]).filter(f=>(f.map??this.project.scene.id)===mapId&&!this.fogState.revealed?.includes(f.id)&&this.visits.joined<f.joined);
  }
  /** The cell is under closed fog on the map being watched. */
  foggy(x:number,y:number){const {width,height}=this.map;return this.fogClosed().some(f=>inFog(fogGrid(f,width,height),x,y));}
  /** Someone came near this fog for the first time: what they say about it, only once. */
  warnFog(fog:FogArea,who:string){
    if(this.fogState.warned?.includes(fog.id))return undefined;
    (this.fogState.warned??=[]).push(fog.id);return {who,text:fog.says?.[this.modelOf(who)?.id??'']?.warn??fog.warn};
  }
  fogWarned(fog:FogArea){return !!this.fogState.warned?.includes(fog.id);}
  /** Takes the next one-off "fog lifted" scene of this map; the save already remembers it happened.
   *  Someone who already lived here speaks, and not the one who spoke last time if there is another. */
  takeFogReveal():{fog:FogArea;who?:string;text:string}|undefined{
    const at=this.fogPending.findIndex(p=>{const f=this.project.settings?.fog?.find(x=>x.id===p.id);return f&&(f.map??this.project.scene.id)===this.mapId;});if(at<0)return undefined;
    const [{id,guest}]=this.fogPending.splice(at,1),fog=this.project.settings!.fog!.find(f=>f.id===id)!;
    const here=this.characters().filter(c=>c.id!==guest),spoke=this.fogState.spoke??[];
    const who=(here.find(c=>!spoke.includes(c.id))??here[0])?.id;
    if(who)this.fogState.spoke=[...spoke.filter(x=>x!==who),who];
    return {fog,who,text:who&&fog.says?.[this.modelOf(who)?.id??'']?.reveal||fog.reveal};
  }
  private fogCells(mapId:string,w:number,h:number){
    const out=new Map<number,Point>();
    for(const f of this.fogClosed(mapId)){const {cells}=fogGrid(f,w,h);for(let i=0;i<cells.length;i++)if(cells[i])out.set(i,{x:i%w,y:Math.floor(i/w)});}
    return [...out.values()];
  }
  /** The map with its closed fog as solid ground, over piers, bridges and collision exceptions too.
   *  Whoever the author left inside keeps the cell and may walk out. */
  private underFog(scene:Scene):Scene{
    const fog=this.fogCells(scene.id,scene.width,scene.height);if(!fog.length)return scene;
    const held=new Set(scene.entities.map(key)),closed=fog.filter(c=>!held.has(key(c))),keys=new Set(closed.map(key));
    return {...scene,blocked:[...scene.blocked.filter(b=>!keys.has(key(b))),...closed],...(scene.masks?{masks:scene.masks.filter(m=>!keys.has(key(m)))}:{})};
  }
  private solids=new Map<string,{key:string;walls:Collision}>();
  private sceneKeys=new WeakMap<Scene,{step:number;sign:string;key:string}>();
  private arrayIds=new WeakMap<object,number>();private arraySeq=0;
  /** Identity of a list: the same list shared by two scenes is the same map. */
  private arrayId(list:readonly unknown[]|undefined){
    if(!list)return 0;let n=this.arrayIds.get(list);if(n===undefined){n=++this.arraySeq;this.arrayIds.set(list,n);}return n;
  }
  /** Short signature of a list of small records, to know whether the wall may still stand. */
  private listKey(list:readonly Record<string,unknown>[]|undefined){
    if(!list?.length)return '0';
    let h=2166136261;
    for(const p of list){
      const s=String(p.id??'')+'|'+String(p.type??'')+'|'+String(p.pack??'')+'|'+String(p.prop??'')+'|'+String(p.tileset??'')+'|'+String(p.index??'')+'|'+String(p.mask??'')+'|'+String(p.x)+','+String(p.y)+'|'+String(p.dx??'')+','+String(p.dy??'')+';';
      for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}
    }
    return list.length+'.'+(h>>>0).toString(36);
  }
  /** Collision of a map as it stands. Kept by what the map is made of, not by the object carrying
   *  it: every change handed a new scene object here, which threw the cache away and rebuilt the
   *  collision of the whole map (tens of thousands of cells) for nothing. */
  private walls(map:Scene){
    const sign=this.fogClosed(map.id).map(f=>f.id).join('|'),step=this.tideStep();
    /* The signature is made once per scene object: the map is asked for collision many times a tick. */
    const memo=this.sceneKeys.get(map);
    let key=memo&&memo.step===step&&memo.sign===sign?memo.key:undefined;
    if(key===undefined){
      key=[step,sign,this.arrayId(map.tiles),this.arrayId(map.materials),this.arrayId(map.overlays),this.arrayId(map.details),this.arrayId(map.above),
        this.listKey(map.packProps as unknown as Record<string,unknown>[]),this.listKey(map.props as unknown as Record<string,unknown>[]),
        this.listKey(map.blocked as unknown as Record<string,unknown>[]),this.listKey(map.masks as unknown as Record<string,unknown>[]),
        this.listKey(map.objects as unknown as Record<string,unknown>[])].join('|');
      this.sceneKeys.set(map,{step,sign,key});
    }
    const hit=this.solids.get(map.id);
    if(hit?.key===key)return hit.walls;
    perf.wallBuilds++;
    const walls=collisionOf(this.project,sign?this.underFog(map):map,map.objects??[],{tide:this.tide});
    this.solids.set(map.id,{key,walls});
    return walls;
  }
  /** Tide step: the walls (a tidal passage) are rebuilt only when it changes. */
  private tideStep(){return Math.round(this.tide*10);}
  /** Hour of day that schedules follow. */
  get hour(){return this.clock?this.clock.hour:this.routineHour;}
  private residents():Resident[]{return this.project.residents??[];}
  private slotOf(r:Resident){return activeSlot(r,this.hour);}
  private gone(mapId:string){const c=this.changes.maps[mapId];return new Set(c?[...c.off,...c.removed]:[]);}
  private members(mapId:string){const gone=this.gone(mapId);return this.residents().filter(r=>!gone.has(r.id)).filter(r=>this.slotOf(r).mapId===mapId||(mapId===this.mapId&&this.leaving.has(r.id)));}
  /** Free cell for each resident of a map that is not placed yet. */
  private settle(map:Scene,residents:readonly Resident[],occupied:Set<string>){
    return residents.map(r=>{
      const slot=this.slotOf(r),to=slot.mapId===map.id?slot:map.links?.[0]??slot,at=this.landing(map,to,occupied);
      occupied.add(key(at));return residentEntity(r,slot,at);
    });
  }
  private playable=new Map<string,{sign:string;scene:Scene}>();
  /** O projeto já foi conferido uma vez (ver `build`). */
  private projectChecked=false;
  /** A map as it is now: what events changed, plus what its tagged art can be used for. */
  /** The simulation state as it is, read only and without a copy: the game asks for it many times
   *  every tick (who is here, what is ordered, what is resting), and a full copy per question
   *  was the most expensive thing it did. Whoever needs to keep or change it uses `sim.state()`. */
  private get stateView(){
    const s=this.sim;
    return {world:{tick:s.tickNow,entities:s.entities},agents:s.agentsView,orders:s.ordersView,cooldowns:s.cooldownsView};
  }
  private changed(map:Scene):Scene{
    const c=this.changes.maps[map.id],sign=JSON.stringify([this.away,this.visits.now??null,c??null,this.changes.moved,this.playerId,this.planted.filter(p=>p.mapId===map.id).map(p=>[p.id,p.item,p.stage,!!p.remaining]),this.cleared[map.id]?.length??0,this.clearedProps[map.id]?.length??0,this.painted[map.id]??null,this.builds.filter(b=>b.mapId===map.id).map(b=>[b.id,b.done,this.houses.homes[b.id]?.decor])]);
    let hit=this.playable.get(map.id);
    if(hit?.sign!==sign){perf.sceneBuilds++;hit={sign,scene:withTagged(this.project,withBuilds(withPlacements(this.uncovered(this.edited(map)),this.project.economy,this.planted),this.project.economy?.buildings??[],this.builds,this.houses,this.houseCatalog.items,this.waste.bins,this.project.settings?.waste?.capacity),new Set(c?.removed))};this.playable.set(map.id,hit);}
    return hit.scene;
  }
  private uncovered(map:Scene):Scene{
    const cut=this.cleared[map.id]??[],goneProps=this.clearedProps[map.id]??[],brushes=this.brushes(),paint=Object.entries(this.painted[map.id]??{});
    // Flowers the scythe cleared are taken out of the map as it is shown (and kept out by the save).
    const props=goneProps.length?map.packProps?map.packProps.filter(p=>!goneProps.includes(p.y*map.width+p.x)):undefined:undefined;
    if(!paint.length&&!goneProps.length&&(!cut.length||!map.overlays))return map;
    const overlays=map.overlays?[...map.overlays]:Array<string>(map.width*map.height).fill('');
    for(const i of cut)overlays[i]='';
    const curves=[...map.curves??[]];
    for(const [i,id] of paint){
      const brush=brushes.find(b=>b.id===id);if(!brush)continue;
      overlays[Number(i)]=brush.material;
      if(this.material(brush.material)?.deck)continue;
      // Painted by the player, rounded like the rest of the island.
      const x=Number(i)%map.width,y=Math.floor(Number(i)/map.width),at=curves.findIndex(c=>c.layer==='overlay'&&c.x===x&&c.y===y);
      if(at>=0)curves.splice(at,1);
      curves.push({x,y,smooth:1,layer:'overlay' as const});
    }
    return paint.length||props?{...map,overlays,curves,...(props?{packProps:props}:{})}:{...map,overlays};
  }
  /** A map of the project with what events changed applied. */
  private edited(map:Scene):Scene{
    const moved=this.changes.moved,touched=Object.keys(moved).length>0;
    const c=this.changes.maps[map.id];
    if(this.away.length)map={...map,entities:map.entities.filter(e=>!this.away.includes(e.id))};
    const camp=map.id===this.project.scene.id?this.camp():[];
    if(camp.length)map={...map,packProps:[...map.packProps??[],...camp]};
    if(!c&&!touched)return map;
    const gone=this.gone(map.id),added=c?.added??[];
    const here=map.entities.filter(e=>(moved[e.id]??map.id)===map.id);
    const arrived=Object.entries(moved).filter(([id,to])=>to===map.id&&!map.entities.some(e=>e.id===id)).map(([id])=>this.definition(id)).filter(e=>!!e);
    return {...map,
      packProps:[...map.packProps??[],...c?.addedProps??[]],
      entities:[...here,...arrived,...added.filter(a=>a.kind==='character').map(a=>({id:a.id,name:a.name??a.id,x:a.x,y:a.y,...(a.model?{model:a.model}:{}),...(a.eventId?{eventId:a.eventId}:{})}))].filter(e=>e.id===this.playerId||!gone.has(e.id)),
      objects:[...map.objects??[],...added.filter(a=>a.kind==='object').map(a=>({id:a.id,type:a.type!,x:a.x,y:a.y,...(a.eventId?{eventId:a.eventId}:{})}))].filter(o=>!gone.has(o.id))};
  }
  /** Tent and fire of whoever is visiting. */
  private camp(){
    const rules=this.project.settings?.visitors,spot=this.visitSpot;
    return rules&&spot?campProps(rules,spot):[];
  }
  /** The beach of the current visit, if there is one. */
  get visitSpot(){const v=this.visits.now;return v?this.project.settings?.visitors?.spots.find(s=>s.id===v.spot):undefined;}
  /** Who is camping by the beach, with what they ask for: an item or a mission. */
  get visitor(){
    const v=this.visits.now,spot=this.visitSpot,who=v&&this.definition(v.who);
    return v&&spot&&who?{id:v.who,name:this.names[v.who]??who.name??v.who,model:who.model,day:v.day,spot,
      ...(v.wish?{wish:v.wish}:{}),...(v.mission?{mission:v.mission}:{})}:undefined;
  }
  /** How far the mission asked by the visitor goes: what the balloon ring and the invitation use. */
  visitorMission(){
    const mission=this.visits.now?.mission;if(!mission)return;
    const have=this.measure(mission);
    return {label:mission.label,have:Math.min(have,mission.count),count:mission.count,done:have>=mission.count};
  }
  /** A boat comes when one is due; whoever was not won over sails away. */
  private visiting(){
    const rules=this.project.settings?.visitors;if(!rules)return;
    const state=this.visits,now=state.now;
    if(now){
      if(!visitOver(rules,now,this.day,this.hour))return;
      state.now=undefined;state.next=this.day+rules.again;this.rebuild();return;
    }
    const asks=visitAsks(rules);
    if(!asks||!this.away.length||!visitDue(rules,state,this.day,this.hour)||!state.promised&&!this.welcomes(rules))return;
    // Until the first newcomer joins, only the beaches of the first stretch of the island.
    const early=rules.spots.filter(s=>s.early),spots=state.joined||!early.length?rules.spots:early;
    const pick=(n:number,salt:string)=>{for(let i=0;i<n-1;i++)if(happens(this.project.id+':'+salt+':'+this.day+':'+i,Math.floor(100/(n-i))))return i;return n-1;};
    const promised=state.promised&&this.away.includes(state.promised)?state.promised:undefined;delete state.promised;
    state.now={who:promised??this.away[pick(this.away.length,'visita')],spot:spots[pick(spots.length,'praia')].id,day:this.day,...visitAsk(rules,pick(asks,'pedido'))};
    this.metrics.residentArrived(state.now.who,this.metricsStamp());
    this.run.record({day:this.day,hour:this.hour,tick:this.runTick,actor:'world',who:state.now.who,kind:'resident.arrived',mapId:this.mapId});
    this.rebuild();
  }
  private welcomes(rules:Visitors){
    const needs=rules.needs;if(!needs)return true;
    if(needs.emptyHouse&&!this.builds.some(b=>b.done&&this.blueprint(b.building)?.house&&!this.houses.homes[b.id]?.owner))return false;
    if(needs.food){
      const foods=new Set((this.project.economy?.items??[]).filter(i=>i.eat).map(i=>i.id));
      if(Object.entries(this.store?.warehouse??{}).reduce((n,[id,count])=>n+(foods.has(id)?count:0),0)<needs.food)return false;
    }
    return true;
  }
  /** Hands the visitor what they ask for, or shows the mission done: they stay. */
  welcomeVisitor(item?:string){
    const v=this.visits.now,spot=this.visitSpot;if(!v||!spot)throw Error('Ninguém está de visita.');
    const wish=v.wish;
    if(wish){
      const name=this.project.economy?.items.find(i=>i.id===wish.item)?.name??wish.item;
      const have=this.store?.inventory[item??'']??0;
      if(item!==wish.item||have<wish.count)throw Error('Quer '+wish.count+' '+name+'.');
      if(have===wish.count)delete this.store!.inventory[wish.item];else this.store!.inventory[wish.item]=have-wish.count;
    }else if(v.mission){
      const have=this.measure(v.mission);
      if(have<v.mission.count)throw Error(v.mission.label+': '+have+' de '+v.mission.count+'.');
    }
    this.changesOf(this.project.scene.id).at[v.who]={x:spot.camp.x,y:spot.camp.y};
    this.away=this.away.filter(id=>id!==v.who);
    this.metrics.residentJoined(v.who,this.metricsStamp());
    this.run.record({day:this.day,hour:this.hour,tick:this.runTick,actor:'world',who:v.who,kind:'resident.joined',mapId:this.mapId});
    this.visits={now:undefined,next:this.day+this.project.settings!.visitors!.again,joined:this.visits.joined+1};
    for(const fog of this.project.settings?.fog??[])if(this.visits.joined>=fog.joined&&!this.fogState.revealed?.includes(fog.id)){
      (this.fogState.revealed??=[]).push(fog.id);this.fogPending.push({id:fog.id,guest:v.who});
    }
    this.rebuild();
    // Off to the village, where the first camp is.
    const walk=this.project.settings?.start?.intro?.walk;
    if(walk&&this.mapId===this.project.scene.id)try{this.sim.order({kind:'move',agentId:v.who,x:walk.x,y:walk.y,priority:60});}catch{/* stays where it is */}
  }
  /** A saved map is brought up to date with who is there now. `fresh`: we are entering it. */
  private reconcile(mapId:string,saved:unknown,fresh:boolean){
    const changes=this.changes.maps[mapId];
    if(!this.residents().length&&!changes&&!Object.keys(this.changes.moved).length)return saved;
    const data=structuredClone(saved) as SimSave,world=data.world as {entities:{id:string;x:number;y:number}[]};
    const map=this.changed(this.allMaps().find(m=>m.id===mapId)!);
    const wanted=this.members(mapId),ids=new Set(this.residents().map(r=>r.id)),keep=new Set(wanted.map(r=>r.id));
    const local=new Set(map.entities.map(e=>e.id));
    const gone=new Set(world.entities.map(e=>e.id).filter(id=>id!==this.playerId&&(ids.has(id)?fresh||!keep.has(id):!local.has(id))));
    world.entities=world.entities.filter(e=>!gone.has(e.id));
    for(const id of gone)delete data.agents[id];
    data.orders=data.orders.filter(o=>!gone.has((o.assignee??o.input.agentId)!));
    const taken=new Set([...world.entities,...map.objects??[]].map(key));
    for(const e of map.entities)if(e.id!==this.playerId&&!ids.has(e.id)&&!world.entities.some(x=>x.id===e.id)){
      const at=this.landing(map,changes?.at[e.id]??e,taken);taken.add(key(at));world.entities.push({...e,...at});
    }
    for(const e of this.settle(map,wanted.filter(r=>!world.entities.some(e=>e.id===r.id)),taken))world.entities.push(e);
    for(const r of wanted)if(this.carried[r.id])data.agents[r.id]=structuredClone(this.carried[r.id]);
    return data;
  }
  /** Remembers who is on the current map and what they carry. */
  private stash(){for(const id of this.here){const a=this.sims.get(this.mapId)?.agentState(id);if(a)this.carried[id]=a;}}
  private occupants(){
    const present=new Set(this.sim.entities.map(e=>e.id));
    this.here=new Set(this.residents().filter(r=>present.has(r.id)).map(r=>r.id));this.shown=undefined;
    for(const r of this.residents())if(this.here.has(r.id)){const s=this.slotOf(r);this.slots.set(r.id,s.mapId+':'+s.hour);}
  }
  private rebuild(){
    this.stash();
    this.sims.set(this.mapId,this.build(this.mapId,this.sim.snapshot()));
    this.occupants();
  }
  /** Follows the schedules on the map being watched: arrivals walk in, departures walk out. */
  private routines(){
    if(!this.residents().length)return;
    const map=this.allMaps().find(m=>m.id===this.mapId)!;
    for(const r of this.residents()){
      const slot=this.slotOf(r),here=this.here.has(r.id),now=slot.mapId+':'+slot.hour,changed=this.slots.get(r.id)!==now;
      this.slots.set(r.id,now);
      const walkTo=(to:Point)=>{this.sim.place(r.id,this.actorCell(r.id));this.sim.order({kind:'move',agentId:r.id,x:to.x,y:to.y,priority:100});};
      if(slot.mapId===this.mapId){
        this.leaving.delete(r.id);
        if(!here){
          this.rebuild();
          // Comes in through the passage from where it was, then walks to its place.
          const door=map.links?.find(l=>!this.sim.entities.some(e=>e.id!==r.id&&key(e)===key(l)));
          if(door&&this.sim.place(r.id,door))walkTo(slot);
        }else if(changed)walkTo(slot);
      }else if(here){
        const door=map.links?.find(l=>l.toScene===slot.mapId)??map.links?.[0];
        if(door&&(changed||!this.leaving.has(r.id))){this.leaving.set(r.id,key(door));walkTo(door);}
        const me=this.sim.entities.find(e=>e.id===r.id)!;
        const walking=this.sim.ordersView.some(o=>(o.assignee??o.input.agentId)===r.id&&(o.status==='queued'||o.status==='active'));
        // Gone once at the passage, or if it cannot be reached.
        if(!door||key(me)===this.leaving.get(r.id)||!walking){this.leaving.delete(r.id);this.rebuild();}
      }
    }
  }
  private allMaps(){return [this.project.scene,...this.project.maps??[]];}
  /** The project as seen from one map; the player exists only on the map it is in. */
  private view(mapId:string,arrival?:Point):Project{
    const maps=this.allMaps(),/* Closed fog is solid ground for the simulation: no orders or paths lead inside. */scene=this.underFog(structuredClone(this.changed(maps.find(m=>m.id===mapId)!)));
    const player=this.definition(this.playerId)!;
    if(mapId!==this.mapId)scene.entities=scene.entities.filter(e=>e.id!==this.playerId);
    else if(!scene.entities.some(e=>e.id===this.playerId)){
      const at=arrival??scene.links?.[0]??player;
      scene.entities.push({...player,x:at.x,y:at.y});
    }else if(arrival)scene.entities=scene.entities.map(e=>e.id===this.playerId?{...e,x:arrival.x,y:arrival.y}:e);
    // Things events put here must still find a free cell.
    const c=this.changes.maps[mapId];
    if(c){const taken=new Set((scene.objects??[]).map(key));scene.entities=scene.entities.map(e=>{const at=this.landing(scene,c.at[e.id]??e,taken);taken.add(key(at));return {...e,...at};});}
    const occupied=new Set([...scene.entities,...scene.objects??[]].map(key));
    scene.entities.push(...this.settle(scene,this.members(mapId),occupied));
    return {...this.project,residents:undefined,scene,maps:maps.filter(m=>m.id!==mapId)};
  }
  private remapBag(a:Agent){
    const aliases=this.project.economy?.aliases??{};
    remapItemCounts(a.inventory,aliases);if(a.locked)remapItemCounts(a.locked,aliases);
  }
  private build(mapId:string,saved?:unknown,arrival?:Point){const view=this.view(mapId,arrival),homes=this.addHomes(mapId,view),data=saved===undefined?undefined:this.reconcile(mapId,saved,false);
    /* O projeto é conferido uma vez, na primeira montagem, e não a cada remontagem do mapa:
       a conferência inteira custava mais de um segundo e travava a virada do dia. */
    if(!this.projectChecked){validateProject(view);this.projectChecked=true;}
    const sim=new Simulation(view,this.rules,data,this.stock(mapId),this.sites(mapId),{validated:true});
    sim.homes=homes;
    const open=()=>view.scene.weatherExposed!==false&&this.weather!=='clear';
    const rained=(i:Parameters<NonNullable<Simulation['halt']>>[0])=>i.kind==='interact'&&i.interaction.startsWith('receita')&&!i.objectId.startsWith('casa-')&&open();
    sim.gate=i=>{
      if(i.kind==='fish'){
        const dx=i.waterX-i.x,dy=i.waterY-i.y,far=Math.abs(dx)+Math.abs(dy),step={x:i.x+Math.sign(dx),y:i.y+Math.sign(dy)};
        if(dx&&dy||!far||far>3||!isWater(view.scene,step))throw Error('Chegue mais perto da água para pescar.');
        return i;
      }
      if(!rained(i)||i.kind!=='interact')return i;
      const home=i.agentId?sim.homes[i.agentId]:undefined;
      if(home&&view.scene.objects?.some(o=>o.id===home&&o.type==='tag-casa-cozinha'))return {...i,objectId:home};
      throw Error('Chove: a fogueira está apagada. Só dá para cozinhar dentro de uma casa.');
    };
    sim.halt=i=>rained(i)?'a chuva apagou a fogueira':undefined;
    const talents=this.project.settings?.training?.talents??{};
    sim.talents=Object.fromEntries(view.scene.entities.flatMap(e=>{const t=talents[e.model??e.id]??talents[e.id];return t?[[e.id,t]]:[];}));
    sim.hotspot=cell=>this.fishingSpots(mapId).some(p=>p.x===cell.x&&p.y===cell.y);
    const escapes=this.rules.fishingSpots?.escapes,slippery=new Set(escapes?(this.project.economy?.items??[]).filter(i=>i.rarity&&escapes.includes(i.rarity)).map(i=>i.id):[]);
    sim.slippery=item=>slippery.has(item);
    const rarity=new Map((this.project.economy?.items??[]).map(i=>[i.id,i.rarity]));
    sim.rarityOf=item=>rarity.get(item);
    sim.shoal=cell=>{const s=this.shoalsAt(mapId);return s?.spots.some(p=>p.x===cell.x&&p.y===cell.y)?s.rare:undefined;};
    sim.waters=cell=>{const water=view.scene.materials?.[cell.y*view.scene.width+cell.x],sky=this.project.settings?.sky?.weather;
      return {water,hour:this.hour,area:areaAt(this.rules.waters,mapId,cell,water),month:this.date?.month,...(sky?{weather:this.weather}:{})};};
    sim.fruit=(id,commit)=>this.harvestFruit(mapId,id,commit);
    sim.foods=Object.fromEntries((this.project.economy?.items??[]).filter(i=>i.eat).map(i=>[i.id,i.eat!]));sim.worth=this.worth;sim.made=recipe=>!this.rules.pot||!!this.progress.done['prato:'+recipe];if(!this.observer)sim.manual.add(this.playerId);
    const coin=this.project.economy?.currencies[0]?.id;
    if(coin)sim.wallet={coins:()=>this.store?.money[coin]??0,pay:n=>{if(this.store)this.store.money[coin]-=n;}};
    if(saved===undefined)for(const r of this.members(mapId))if(this.carried[r.id])sim.setAgent(r.id,this.carried[r.id]);
    if(saved!==undefined&&Object.keys(this.project.economy?.aliases??{}).length)for(const [id,a] of Object.entries(sim.agentsView)){
      this.remapBag(a);sim.setAgent(id,a);
    }
    return sim;}
  /** A finished house with a resident is where that resident rests: a spot on the step in front of its door. */
  private addHomes(mapId:string,view:Project):Record<string,string>{
    const homes:Record<string,string>={},type=this.rules.needs?.rest.objectType;if(!type)return homes;
    // Shelters first, houses last: with both, home is the house.
    for(const b of [...this.builds].sort((x,y)=>Number(!!this.blueprint(x.building)?.house)-Number(!!this.blueprint(y.building)?.house))){
      const owner=this.houses.homes[b.id]?.owner;
      const def=this.blueprint(b.building);
      if(b.mapId!==mapId||!b.done||!owner||!def||!(def.house||def.shelter))continue;
      const door=def.house?{x:b.x+HOUSE_PATH[0].x,y:b.y+HOUSE_PATH[0].y}:doorOf(this.areaOf(b));
      const id='casa-'+b.id;(view.scene.objects??=[]).push({id,type:def.house&&this.rules.objectTypes.some(t=>t.id==='tag-casa-cozinha')?'tag-casa-cozinha':type,...door});homes[owner]=id;
    }
    return homes;
  }
  /** Sends a resident into its own house to rest. */
  goHome(id:string){const home=this.sim.homes[id],n=this.rules.needs;if(!home||!n)throw Error('Este morador não tem casa.');this.suspend(id);this.sim.order({kind:'interact',agentId:id,objectId:home,interaction:n.rest.interaction,priority:100});}
  get sim(){return this.sims.get(this.mapId)!;}
  likesOf(id:string){return this.modelOf(id)?.profile;}
  /** Tastes the player has found out, by item. */
  tastesKnown(id:string){return (this.gifted[id]??[]).map(item=>{const taste=presentOf(this.likesOf(id),this.project.daily?.gifts,item);return {item,taste:taste==='junk'||taste==='dull'?'disliked' as const:taste};});}
  /** Only one present a day each. */
  giftedToday(id:string){return this.sim.statesOf(id)?.g_day===String(this.changes.day);}
  /** The player sat down for a chat. */
  /** Returns the starting resident's seed line the first time, for the adapter to show. */
  talked(id:string):string|undefined{this.recordPlayerAction('talk',this.residentName(id),{target:id});this.seeImportantTalk(id);
    const greet=this.greeting(id);if(greet)this.sim.setState(id,'g_seen',greet);this.cheerUp(id);this.sim.setState(id,'f_day',String(this.changes.day));this.sim.day=this.changes.day;this.sim.earnTrust(id,'talk',5);
    const s=this.sim.statesOf(id),day=String(this.changes.day);
    if(s&&s.k_day!==day){const talks=Number(s.k_talks??0)+1;this.sim.setState(id,'k_day',day);this.sim.setState(id,'k_talks',String(talks));}
    return this.takeStarterGift(id);}
  /** The starting resident brought seeds for the garden: handed over once,
   *  after the first talk, and which seed depends on who they are. */
  private takeStarterGift(id:string):string|undefined{
    if(this.starterGift||id!==this.starter||!this.store||!this.project.economy)return undefined;
    const gift=seedGiftFor(this.project,this.modelOf(id)?.id??id);
    this.starterGift=true;
    if(!gift)return undefined;
    grantItems(this.store,{inventory:this.project.economy.inventory.slots,warehouse:this.project.economy.warehouse.slots},gift);
    const parts=Object.entries(gift).filter(([,n])=>n>0).map(([item,n])=>`[icon=${item}] ${n} × ${this.itemName(item)}`);
    return parts.length?`Trouxe ${parts.join(', ')} pra gente começar a horta.`:undefined;
  }
  /** Talking to the sad one helps; talking to the other may get them to try again. */
  private cheerUp(id:string){
    if(this.sim.statesOf(id)?.s_sad)this.sim.setState(id,'s_sad','');
    for(const r of this.characters()){const s=this.sim.statesOf(r.id);if(s?.s_sad&&s.s_with===id){
      const key=this.pairKey(r.id,id),f=this.friends[key];if(f)this.friends[key]={...f,fight:this.changes.day-1};
      this.sim.setState(r.id,'s_sad','');delete this.sceneLog.kinds.peace;delete this.sceneLog.pairs[key];}}
  }
  /** Today's conversation with choices, one a day each; nothing when only small talk is left. */
  conversation(id:string):Conversation|undefined{
    const trees=this.project.daily?.talks,s=this.sim.statesOf(id),day=this.changes.day;
    if(!trees||!s||s.c_day===String(day))return;
    const pick=pickTalk(trees,this.talkContext(id),s.c_seen??'');if(!pick)return;
    const request=this.request(id),tree=pick.tree,item=tree.kind==='teach'?tree.item:request?.item;
    const values={eu:this.residentName(id),outro:pick.other&&this.residentName(pick.other),item:item&&this.itemName(item),n:request?.count,motivo:this.moodReason(id)};
    const answers=tree.answers.map((a,index)=>({id:String(index),text:fillTalk(a.text,values),effect:a.effect}))
      .filter(a=>a.effect!=='deliver'||!!request&&request.have>=request.count);
    return {who:id,speaker:values.eu,pick,values,text:fillTalk(tree.ask,values),choices:answers.map(a=>({id:a.id,text:a.text}))};
  }
  /** What the answer changes, and what comes back. `items` asks which one to take along. */
  answerTalk(talk:Conversation,choice:string):{lines:string[];items?:{id:string;text:string}[];ask?:string}{
    const id=talk.who,{tree,other}=talk.pick,answer=tree.answers[Number(choice)];
    this.sim.setState(id,'c_day',String(this.changes.day));
    this.sim.setState(id,'c_seen',told(this.sim.statesOf(id)?.c_seen??'',talk.pick,this.changes.day));
    if(tree.stage==='first')this.sim.setState(id,'c_met','1');
    if(!answer)return {lines:[]};
    const lines=[answer.reply].flat().map(l=>fillTalk(l,talk.values));
    switch(answer.effect){
      case 'like':if(other){this.warm(id,other,5);}break;
      case 'dislike':if(other){this.cool(id,other,3);}break;
      case 'mediate':if(other){const key=this.pairKey(id,other),f=this.friends[key];if(f)this.friends[key]={...f,fight:this.changes.day-1};}break;
      case 'side':if(other){this.cool(id,other,3);this.sim.feel(id,'cheer',50);}break;
      case 'cheer':this.sim.feel(id,'cheer',50);break;
      case 'deliver':this.deliverRequest(id);break;
      case 'refuse':this.refuseRequest(id);break;
      case 'pick':{
        const tools=new Set(Object.values(this.rules.tools??{}));
        const items=Object.entries(this.store?.inventory??{}).filter(([item,n])=>n>0&&!tools.has(item)).map(([item])=>({id:item,text:'[icon='+item+'] '+this.itemName(item)}));
        return items.length?{lines:[],items,ask:fillTalk(tree.pick??'?',talk.values)}:{lines:['Sua mochila está vazia. Fica para outra hora.']};
      }
    }
    return {lines};
  }
  /** Takes one of the player's things to the other one. True when it was welcome. */
  runErrand(talk:Conversation,item:string){
    const other=talk.pick.other,have=this.store?.inventory[item]??0;if(!other||!have)return false;
    if(have===1)delete this.store!.inventory[item];else this.store!.inventory[item]=have-1;
    const taste=presentOf(this.likesOf(other),this.project.daily?.gifts,item),welcome=taste!=='junk'&&taste!=='disliked';
    if(welcome){
      this.warm(talk.who,other,8);this.sim.feel(other,'cheer',50);this.sim.soothe(other);
      // A present from a friend ends the quarrel.
      const key=this.pairKey(talk.who,other),f=this.friends[key];if(f)this.friends[key]={...f,fight:undefined};
      for(const x of [talk.who,other])if(this.sim.statesOf(x)?.s_sad)this.sim.setState(x,'s_sad','');
    }else this.cool(talk.who,other,3);
    this.daily?.express(other,welcome?'❤️':'💢');
    return welcome;
  }
  private residentName(id:string){return this.characters().find(c=>c.id===id)?.name??id;}
  private itemName(item:string){return this.project.economy?.items.find(i=>i.id===item)?.name??item;}
  /** In its own words, what weighs on the mood today. */
  private moodReason(id:string){
    const says=this.project.daily?.routines[this.modelOf(id)?.id??id]?.mood?.says;
    for(const cause of (this.sim.statesOf(id)?.m_on??'').split(',')){const line=says?.[cause as keyof typeof says];if(line)return line;}
  }
  private talkContext(id:string):TalkContext{
    const model=(x:string)=>this.modelOf(x)?.id??x,day=this.changes.day,others=this.characters().map(c=>c.id).filter(x=>x!==id&&this.sim.statesOf(x));
    const record=(x:string)=>this.friends[this.pairKey(id,x)];
    const shown=new Set(this.characters().flatMap(c=>(this.sim.statesOf(c.id)?.c_seen??'').split(',').map(x=>x.split(':')[0])));
    const untaught=(this.project.daily?.talks??[]).flatMap(t=>t.kind==='teach'&&t.item&&!shown.has(t.id)&&((this.store?.inventory[t.item]??0)+(this.store?.warehouse[t.item]??0))>0?[t.item]:[]);
    const st=this.sim.statesOf(id);
    return {who:model(id),day,hour:this.hour,met:!!st?.c_met||Number(st?.k_talks??0)>1||!!st?.c_seen,untaught,request:!!this.request(id),reason:!!this.moodReason(id),
      fight:others.find(x=>(record(x)?.fight??-9)>=day-1),
      friends:others.filter(x=>['amigo','melhor-amigo'].includes(this.bond(model(id),model(x)).id)),
      known:others.filter(x=>!!record(x))};
  }
  /** Friendship lost over something said. */
  private cool(a:string,b:string,points:number){
    this.warm(a,b,0);const key=this.pairKey(a,b),f=this.friends[key];
    this.friends[key]={...f,points:Math.max(-100,f.points-points)};this.warm(a,b,0);
  }
  /** When this one sleeps, and what time it is. */
  nightOf(id:string){const r=this.project.daily?.routines[this.modelOf(id)?.id??id];return r&&{wake:r.wake,sleep:r.sleep,late:r.lateBy??0,now:this.hour};}
  /** How this one is with people: a "?" until the player has seen it. */
  waysKnown(id:string){
    const p=this.likesOf(id),s=this.sim.statesOf(id),talks=Number(s?.k_talks??0),out:string[]=[];
    if(p?.sociable)out.push(talks?p.sociable>=4?'Sociável':p.sociable<=2?'Reservado':'Meio-termo com gente':'?');
    if(p?.temper)out.push(talks>=3||s?.k_upset?p.temper>=4?'Pavio curto':p.temper<=2?'Calmo':'Paciência na média':'?');
    const best=this.project.daily?.routines[this.modelOf(id)?.id??id]?.quirks?.best;
    if(best)out.push('Rende mais: '+(s?.k_best?{morning:'de manhã',afternoon:'à tarde',night:'à noite'}[best]:'?'));
    return out;
  }
  /** What a resident is asking for right now. */
  request(id:string){
    if(this.firstStepsOn&&!requestsIntroduced(this.firstSteps))return;
    const text=this.sim.statesOf(id)?.r;if(!text||!this.store)return;
    const [item,count,money,prize,prizes]=text.split('|'),have=(this.store.inventory[item]??0)+(this.store.warehouse[item]??0);
    return {item,count:Number(count),money:Number(money),prize:prize||undefined,prizeCount:Number(prizes),have};
  }
  deliverRequest(id:string){
    const r=this.request(id);if(!r)throw Error('Não há pedido.');if(r.have<r.count)throw Error('Ainda falta: '+r.have+' de '+r.count+'.');
    let left=r.count;
    for(const bag of [this.store!.inventory,this.store!.warehouse]){const n=Math.min(left,bag[r.item]??0);if(!n)continue;left-=n;if((bag[r.item]-=n)<=0)delete bag[r.item];}
    const coin=this.project.economy!.currencies[0]?.id;
    if(r.money&&coin)this.store!.money[coin]=(this.store!.money[coin]??0)+r.money;
    if(r.prize){const bag=this.store!.inventory,full=!bag[r.prize]&&Object.keys(bag).length>=this.inventorySlots(),into=full?this.store!.warehouse:bag;into[r.prize]=(into[r.prize]??0)+r.prizeCount;}
    this.sim.setState(id,'r','');this.recordPlayerAction('request.deliver',this.residentName(id),{target:id,item:r.item,count:r.count,prize:r.prize});this.sim.bonusTrust(id,10);this.sim.feel(id,'cheer',100);this.daily?.express(id,'❤️ Era isso mesmo!');
  }
  /** No harm done; this one only asks again three days from now. */
  refuseRequest(id:string){if(!this.request(id))return;this.recordPlayerAction('request.refuse',this.residentName(id),{target:id});this.sim.setState(id,'r','');this.sim.setState(id,'r_next',String(this.changes.day+3));}
  /** A content resident sometimes has something for the player: one a day on the island, each one every few days. */
  private offerPresent(w:DailyWorld){
    const lists=this.project.daily?.presents;if(!lists||!this.store||w.hour<8)return;
    const all=w.actors.map(a=>({a,s:this.sim.statesOf(a.id)??{}}));
    if(all.some(x=>x.s.p_made===String(w.day)||x.s.p))return;
    const open=all.filter(x=>(this.sim.condition(x.a.id)?.mood??0)>=CONTENT/1000&&w.day-Number(x.s.p_day??-PRESENT_EVERY)>=PRESENT_EVERY&&!this.daily!.view(x.a.id)?.asleep&&(lists[x.a.who]??lists.todos));
    if(!open.length)return;
    const who=open[w.day%open.length],list=lists[who.a.who]??lists.todos,gift=list[(w.day+Number(who.s.p_turn??0))%list.length];
    this.sim.setState(who.a.id,'p',gift.item+'|'+gift.count);this.sim.setState(who.a.id,'p_made',String(w.day));
    this.daily!.express(who.a.id,'🎁 Tenho uma coisa pra você!');
  }
  /** A resident whose trust reached a new heart hands over its own present, once for each heart. */
  private heartGift(w:DailyWorld){
    const lists=this.project.daily?.heartGifts;if(!lists||!this.store)return;
    for(const a of w.actors){
      const list=lists[a.who];if(!list?.length||this.daily!.view(a.id)?.asleep)continue;
      const s=this.sim.statesOf(a.id)??{};if(s.p)continue;
      const hearts=this.trustHearts(a.id),given=Number(s.h_g??0);
      const next=list.filter(g=>g.heart>given&&g.heart<=hearts).sort((x,y)=>x.heart-y.heart)[0];if(!next)continue;
      this.sim.setState(a.id,'p',next.item+'|'+(next.count??1));this.sim.setState(a.id,'p_heart',String(next.heart));
      this.daily!.express(a.id,'🎁');
    }
  }
  /** Hearts of trust between the player and a resident, from 0 to 5. */
  trustHearts(id:string){return Math.round((this.sim.condition(id)?.trust??0)*5);}
  /** Hands over what is waiting; returns what the resident says with it. */
  takePresent(id:string):{speaker:string;line:string}|undefined{
    const s=this.sim.statesOf(id);if(!s?.p||!this.store)return;
    const [item,n]=s.p.split('|'),count=Number(n),bag=this.store.inventory,full=!bag[item]&&Object.keys(bag).length>=this.inventorySlots(),into=full?this.store.warehouse:bag;
    into[item]=(into[item]??0)+count;
    // The present of a new heart is remembered apart from the everyday one.
    const heart=s.p_heart;this.sim.setState(id,'p','');
    if(heart){this.sim.setState(id,'h_g',heart);this.sim.setState(id,'p_heart','');}
    else{this.sim.setState(id,'p_day',String(this.changes.day));this.sim.setState(id,'p_turn',String(Number(s.p_turn??0)+1));}
    const model=this.modelOf(id)?.id??id,gave='[icon='+item+'] '+count+' × '+this.itemName(item);
    const heartLine=heart?this.project.daily?.heartSays?.[model]:undefined;
    const all=this.project.daily?.presentSays,says=all?.[model]??all?.todos??['Tenho uma coisa pra te dar: {item}.'];
    const line=(heartLine??says[Number(s.p_turn??0)%says.length]).replace('{item}',gave);
    return {speaker:this.residentName(id),line:line+(full?' Guardei no Armazém.':'')};
  }
  /** One new request a day on the island, three open at most. */
  private ask(w:DailyWorld){
    const lists=this.project.daily?.requests;if(!lists||!this.store||w.hour<8||this.firstStepsOn&&!requestsIntroduced(this.firstSteps))return;
    const all=w.actors.map(a=>({a,s:this.sim.statesOf(a.id)??{},list:lists[a.who]??[]}));
    if(all.some(x=>x.s.r_made===String(w.day))||all.filter(x=>x.s.r).length>=3)return;
    const open=all.filter(x=>x.list.length&&!x.s.r&&Number(x.s.r_next??0)<=w.day&&!this.daily!.view(x.a.id)?.asleep);if(!open.length)return;
    const who=open[w.day%open.length],turn=Number(who.s.r_turn??0),q=who.list[turn%who.list.length];
    // The treat is one of the two on offer, known before the player says yes.
    const prize=q.reward&&(!q.money||(turn+w.day)%2)?q.reward:undefined;
    this.sim.setState(who.a.id,'r',[q.item,q.count,prize?0:q.money??0,prize?.item??'',prize?.count??0].join('|'));
    this.sim.setState(who.a.id,'r_made',String(w.day));this.sim.setState(who.a.id,'r_turn',String(turn+1));
    const name=this.project.economy?.items.find(i=>i.id===q.item)?.name??q.item;
    this.daily!.express(who.a.id,('❗ Me arruma '+q.count+' de '+name+'?').slice(0,60));
  }
  bond(from:string,to:string){return bondOf(this.bonds[bondKey(from,to)]);}
  setBond(from:string,to:string,id:BondId){this.bonds=withBond(this.bonds,from,to,id);}
  private pairKey(a:string,b:string){const x=this.modelOf(a)?.id??a,y=this.modelOf(b)?.id??b;return x<y?x+'|'+y:y+'|'+x;}
  /** Points between two residents, -100 to 100. */
  friendship(a:string,b:string){return this.friends[this.pairKey(a,b)]?.points??0;}
  heartsBetween(a:string,b:string){return heartsOf(this.friendship(a,b));}
  /** Two residents had a talk. True when it ended in a fight. */
  chatted(a:string,b:string,roll=Math.random(),event=false){
    const key=this.pairKey(a,b),[x,y]=key.split('|'),p=this.likesOf(a),q=this.likesOf(b),day=this.changes.day;
    const cross=[a,b].some(id=>(this.sim.condition(id)?.mood??1)<.4)?1.5:1,fuse=Math.max(p?.temper??1,q?.temper??1)>=4?1.3:1;
    const {next,fight}=talk(this.friends[key],day,tierOf(affinity(p?.interests,q?.interests)),cross*fuse,roll,event);
    this.friends[key]=next;
    for(const id of [a,b])if(this.sim.statesOf(id))this.sim.setState(id,'f_day',String(day));
    if(fight)for(const id of [a,b])this.sim.feel(id,'upset',150);
    const now=this.bond(x,y).id;
    // Bonds given by hand (mentor, family...) are left alone.
    if(['conhecido','colega','amigo','melhor-amigo','desafeto'].includes(now)){
      const taken=Object.entries(this.bonds).some(([k,v])=>{const [from,to]=k.split('>');return v==='melhor-amigo'&&(from===x||from===y)&&!(from===x&&to===y||from===y&&to===x);});
      const level=bondLevel(next.points,!taken);if(level!==now)this.setBond(x,y,level);
    }
    return fight;
  }
  /** Friendship won by something done together. */
  private warm(a:string,b:string,points:number){
    const key=this.pairKey(a,b),[x,y]=key.split('|'),f=this.friends[key]??{points:0};
    this.friends[key]={...f,points:Math.min(100,f.points+points)};
    const now=this.bond(x,y).id;
    if(['conhecido','colega','amigo','melhor-amigo','desafeto'].includes(now)){
      const taken=Object.entries(this.bonds).some(([k,v])=>{const [from,to]=k.split('>');return v==='melhor-amigo'&&(from===x||from===y)&&!(from===x&&to===y||from===y&&to===x);});
      const level=bondLevel(this.friends[key].points,!taken);if(level!==now)this.setBond(x,y,level);
    }
  }
  /** Turned down when making peace, for up to two days. */
  isSad(id:string){const s=this.sim.statesOf(id)?.s_sad;return s!==undefined&&this.changes.day-Number(s)<2;}
  /** At most a few times a game hour: does anything happen between two of them? */
  private scenes(w:DailyWorld,roll=Math.random()){
    const rules=this.project.daily?.scenes,daily=this.daily!;if(!rules||w.weather!=='clear'||!this.rules.needs)return;
    const actor=new Map(w.actors.map(a=>[a.id,a])),people=w.actors.filter(a=>a.free&&!a.ordered&&daily.idle(a.id)&&this.sim.statesOf(a.id)&&!this.gatherings?.attending(a.id,this.now())).map(a=>a.id);
    const model=(id:string)=>this.modelOf(id)?.id??id,level=(a:string,b:string)=>this.bond(model(a),model(b)).id;
    const friend=(a:string,b:string)=>['amigo','melhor-amigo'].includes(level(a,b)),mate=(a:string,b:string)=>friend(a,b)||level(a,b)==='colega';
    const condition=(id:string)=>this.sim.condition(id),upset=(id:string)=>(condition(id)?.mood??1)<.4;
    const fought=(a:string,b:string)=>this.friends[this.pairKey(a,b)]?.fight;
    const common=(a:string,b:string)=>{const p=this.likesOf(a)?.interests,q=this.likesOf(b)?.interests;return !!p&&!!q&&Object.keys(p).some(k=>p[k]>0&&(q[k]??0)>0);};
    const liked=(a:string,b:string)=>Object.keys(this.sim.agentsView[a]?.inventory??{}).find(i=>['favorite','liked'].includes(tasteOf(this.likesOf(b),i)));
    const scene=pickScene(rules,this.sceneLog,{day:w.day,hour:w.hour,people,pair:(a,b)=>this.pairKey(a,b),fits:(kind,a,b)=>{
      if(Math.abs(actor.get(a)!.cell.x-actor.get(b)!.cell.x)+Math.abs(actor.get(a)!.cell.y-actor.get(b)!.cell.y)>30)return false;
      if(kind==='peace')return fought(a,b)===w.day-1&&!this.isSad(a);
      if(fought(a,b)===w.day||level(a,b)==='desafeto')return false;
      switch(kind){
        case 'food':return friend(a,b)&&!!this.sim.spareFood(a)&&(condition(b)?.food??1)<.35;
        case 'gather':return mate(a,b);
        case 'sit':return mate(a,b)&&common(a,b);
        case 'show':return mate(a,b)&&!!liked(a,b);
        case 'comfort':return friend(a,b)&&!upset(a)&&(upset(b)||this.isSad(b));
        case 'teach':return !!this.sim.talents[a]&&this.sim.talents[a]!==this.sim.talents[b];
        case 'story':return daily.atFire(a)&&daily.atFire(b);
        default:return false;
      }
    }},roll);
    if(!scene)return;
    const {a,b}=scene,{kind,points,label,signs,then,items}=scene.scene,day=w.day;
    daily.play(a,b,{label,signs,then,done:()=>{
      played(this.sceneLog,day,kind,this.pairKey(a,b));
      if(kind==='peace'){
        // Not every hand held out is taken.
        if(Math.random()<.6){this.warm(a,b,points);daily.express(b,'❤️');}
        else{this.sim.setState(a,'s_sad',String(day));this.sim.setState(a,'s_with',b);daily.express(b,'💢');daily.express(a,'💔');}
        return;
      }
      if(kind==='food'){const item=this.sim.spareFood(a);if(!item||!this.sim.pass(a,b,item))return;}
      if(kind==='gather'&&items?.length&&this.store){const item=items[Math.floor(Math.random()*items.length)],n=1+Math.floor(Math.random()*3);this.store.inventory[item]=(this.store.inventory[item]??0)+n;}
      if(kind==='comfort'){this.sim.setState(b,'s_sad','');this.sim.soothe(b);}
      if(kind==='sit'||kind==='story')for(const id of [a,b])this.sim.feel(id,'cheer',50);
      this.warm(a,b,points);
    }});
  }
  /** Days without a talk for someone who has no friend yet; 0 for everyone else. */
  private aloneFor(id:string,states:Record<string,string>,around:number){
    if(around<2)return 0;
    if(states.f_day===undefined){this.sim.setState(id,'f_day',String(this.changes.day));return 0;}
    const me=this.modelOf(id)?.id??id;
    if(Object.entries(this.bonds).some(([k,v])=>k.startsWith(me+'>')&&(v==='amigo'||v==='melhor-amigo')))return 0;
    return this.changes.day-Number(states.f_day);
  }
  /** Feeds or presents a character with something from the player's inventory. */
  give(id:string,item:string){
    const have=this.store?.inventory[item]??0;if(!have)throw Error('Você não tem esse item.');
    if(Object.values(this.rules.tools??{}).includes(item))throw Error('Ferramentas vão pela Mochila.');
    this.sim.give(id,item,this.project.economy?.items.find(i=>i.id===item)?.eat);
    if(have===1)delete this.store!.inventory[item];else this.store!.inventory[item]=have-1;this.recordPlayerAction('give',this.itemName(item),{target:id,item});
  }
  sellItem(from:Side,item:string,count:number){
    if(!this.project.economy)throw Error('Este projeto não tem inventário.');
    const last=this.kept(item);
    if(last!==undefined&&count>=last)throw Error('Esta é a sua última: não dá para vender.');
    this.store=sellToday(this.store!,this.stocked(),from,item,count,this.changes.day,this.characters().length);
    // Progression tally: units sold, for sales goals/discoveries (milestones.ts).
    this.milestones.tally.sales=(this.milestones.tally.sales??0)+count;
    this.recordPlayerAction('sell',this.itemName(item),{from,item,count});this.learnPart('sold');
  }
  /** How many of a kept group the player owns, anywhere; nothing for items that may all be sold. */
  private kept(item:string):number|undefined{
    const items=this.project.economy?.items,group=items?.find(i=>i.id===item)?.keep;if(!group||!this.store)return;
    const same=new Set(items!.filter(i=>i.keep===group).map(i=>i.id));
    const bags=new Map<string,Record<string,number>>(Object.entries(this.carried).map(([id,a])=>[id,a.inventory??{}]));
    for(const sim of this.sims.values())for(const [id,a] of Object.entries(sim.agentsView))bags.set(id,a.inventory??{});
    return [this.store.inventory,this.store.warehouse,...bags.values()].reduce((n,c)=>n+Object.entries(c).reduce((m,[id,q])=>m+(same.has(id)?q:0),0),0);
  }
  /** What the shop screen shows about selling an item today. */
  shopRoom(item:string):{left:number;till?:number;daily?:number;last?:boolean}{
    if(!this.store||!this.project.economy)return {left:0};
    const room=sellRoom(this.store,this.project.economy,item,this.changes.day,this.characters().length),owned=this.kept(item);
    if(owned===undefined)return room;
    return {...room,left:Math.max(0,Math.min(room.left,owned-1)),last:owned<=1};
  }
  private stock(mapId?:string):Stock|undefined{
    const e=this.project.economy;if(!e)return undefined;
    return {count:item=>this.store!.warehouse[item]??0,accepts:item=>accepts(this.store!.warehouse,this.warehouseSlots(),item),
      add:(item,delta)=>{const w=this.store!.warehouse,n=(w[item]??0)+delta;if(n>0)w[item]=n;else delete w[item];},
      spots:()=>this.builds.filter(x=>x.done&&x.mapId===(mapId??this.mapId)&&this.blueprint(x.building)?.opens==='warehouse').map(b=>this.areaOf(b))};
  }
  /** Player action: moves items between inventory and warehouse. */
  buyItem(currency:string,offer:ShopOffer,to:Side){
    if(!this.project.economy)throw Error('Este jogo não tem economia.');
    if(!unlockAvailable(this.milestoneRules,this.milestones,'offer',offer.item,this.milestoneRules?.offers?.[offer.item])||!onSale(this.milestoneRules,this.milestones,offer.item,this.saleMoment()))throw Error('Esta oferta ainda não está disponível.');
    this.store=buy(this.store!,this.stocked(),currency,offer,to);
    // Progression tally: bought while the offer's own window (season/night/rain/hours) was active.
    if(this.milestoneRules?.when?.[offer.item])this.milestones.tally.windowBuys=(this.milestones.tally.windowBuys??0)+1;
    this.recordPlayerAction('buy',undefined,{currency,offer:offer as unknown as Record<string,unknown>,to});
  }
  transferItems(from:Side,moves:Counts){
    if(!this.project.economy)throw Error('Este projeto não tem inventário.');
    this.store=transfer(this.store!,this.stocked(),from,moves);this.learnStep('N03');
  }
  /** A character eats one item from its own bag; its orders wait meanwhile. */
  eat(id:string,item:string){
    const def=this.project.economy?.items.find(i=>i.id===item);
    if(!def?.eat)throw Error('Isso não é comida.');
    this.actorCell(id);this.sim.eat(id,item,def.eat);this.learnStep('N07');
  }
  lockItem(id:string,item:string,on:boolean){this.sim.lock(id,item,on?this.sim.agent(id)?.inventory[item]??0:0);}
  /** Food handed over is kept for the player; a `gift` is the character's to eat. */
  exchangeItems(id:string,from:'bag'|'inventory',moves:Counts,gift=false){
    const economy=this.project.economy,agent=this.sim.agentsView[id];
    if(!economy||!agent)throw Error('Este personagem não tem mochila.');
    if(gift&&from==='inventory'&&this.rules.needs&&this.giftedToday(id)){this.daily?.express(id,'🥰 Guarda pra amanhã!');throw Error('Já ganhou um presente hoje.');}
    const next=exchange(agent.inventory,this.store!.inventory,{bag:BAG_SLOTS,inventory:this.inventorySlots()},from,moves);
    for(const [item,n] of Object.entries(moves)){
      const kept=agent.locked?.[item]??0,food=!!economy.items.find(i=>i.id===item)?.eat;
      this.sim.changeItem(id,item,from==='bag'?-n:n);
      if(food&&(from==='inventory'&&!gift)&&!this.rules.freeBagFood)this.sim.lock(id,item,kept+n);
      else if(from==='bag')this.sim.lock(id,item,kept);
    }
    this.store={...this.store!,inventory:next.inventory};this.learnStep('N03');
    if(gift&&from==='inventory'){
      const item=Object.keys(moves)[0],taste=presentOf(this.likesOf(id),this.project.daily?.gifts,item);
      if(this.rules.needs){this.sim.day=this.changes.day;this.sim.give(id,item,undefined,taste);this.sim.setState(id,'g_day',String(this.changes.day));this.sim.setState(id,'s_sad','');
        if(taste==='junk'||taste==='disliked')this.daily?.express(id,'💢 Pra que você me deu isso?');else if(taste==='dull')this.daily?.express(id,'❓');}
      if(!this.gifted[id]?.includes(item))(this.gifted[id]??=[]).push(item);
      if(taste==='favorite'||taste==='liked'){const recipe=this.sharesRecipe(id);if(recipe)this.daily?.express(id,'📖 Gostei tanto que vou te ensinar: '+recipe.label+'!');}
    }
  }
  /** Coins of their own that a resident keeps; a present from the player, not the community's money. */
  purseOf(id:string){return this.purses[id]??0;}
  /** A resident's way with money: chosen in the project, or settled by the character. */
  purseProfileOf(id:string):PurseProfile{return purseProfile(this.modelOf(id)?.id??id,this.likesOf(id)?.purse);}
  /** Coins the player hands to a resident, theirs to spend on personal tastes. Counts as the day's present. */
  giveMoney(id:string,amount:number){
    const coin=this.project.economy?.currencies[0]?.id;
    if(!coin||!this.store)throw Error('Este projeto não tem dinheiro.');
    if(!this.sim.agentsView[id])throw Error('Este personagem não está por aqui.');
    if(!Number.isInteger(amount)||amount<1)throw Error('Quantia inválida.');
    const have=this.store.money[coin]??0;if(have<amount)throw Error('Você não tem tudo isso.');
    if(this.rules.needs&&this.giftedToday(id)){this.daily?.express(id,'🥰 Guarda pra amanhã!');throw Error('Já ganhou um presente hoje.');}
    this.store.money[coin]=have-amount;this.purses[id]=(this.purses[id]??0)+amount;
    if(this.rules.needs){this.sim.day=this.changes.day;this.sim.earnTrust(id,'gift',5);this.sim.feel(id,'cheer',120);this.sim.setState(id,'g_day',String(this.changes.day));}
    this.recordPlayerAction('gift.money',this.residentName(id),{target:id,amount});
  }
  /** On a new day each resident gets a small allowance of their own, up to the cap. It never comes out of the player's money. */
  private allowances(){
    const rule=this.project.settings?.allowance;if(!rule||!this.store)return;
    for(const c of this.characters()){
      if(c.id===this.playerId)continue;
      const have=this.purses[c.id]??0;
      if(have<rule.cap)this.purses[c.id]=Math.min(rule.cap,have+rule.daily);
    }
  }
  /** Finished markets on this map, with their shelf. */
  private marketSites(){return this.builds.filter(b=>b.done&&b.mapId===this.mapId&&this.blueprint(b.building)?.market)
    .map(b=>({site:b.id,build:b,def:this.blueprint(b.building)!,market:this.blueprint(b.building)!.market!}));}
  private marketOf(site:string){const b=this.builds.find(x=>x.id===site&&x.done),market=b&&this.blueprint(b.building)?.market;
    return b&&market?{build:b,def:this.blueprint(b.building)!,market}:undefined;}
  private marketCurrency(market:Market){return market.currency??this.project.economy?.currencies[0]?.id;}
  /** Today's assortment and prices at one market: rotating goods come and
   * go, prices wander with season, rarity and inflation (market.ts). */
  private marketOffers(site:string,market:Market){
    const cal=this.project.settings?.calendar,rarity=new Map((this.project.economy?.items??[]).map(i=>[i.id,i.rarity]));
    return marketOffer(market,{day:this.changes.day,season:this.seasonOf(this.changes.day),
      seed:this.project.id+':'+site,yearDays:cal?cal.months.length*cal.daysPerMonth:84,
      rarity:item=>rarity.get(item)});
  }
  /** The market screen: shelf, prices, and what stocking one more would take. */
  marketView(site:string){
    const found=this.marketOf(site),store=this.store;if(!found||!store)return undefined;
    const shelf=store.market?.[site]??{},currency=this.marketCurrency(found.market);
    const offers=new Map(this.marketOffers(site,found.market).map(o=>[o.product.item,o]));
    return {name:found.def.name,currency,coins:currency?store.money[currency]??0:0,open:marketOpen(found.market,this.hour),
      products:found.market.products.map(pr=>{const o=offers.get(pr.item);
        return {item:pr.item,price:o?.price??pr.price,basePrice:pr.price,cost:o?.cost,available:o?.available??true,use:pr.use,
        capacity:pr.capacity??99,stock:shelf[pr.item]??0,
        have:(store.inventory[pr.item]??0)+(store.warehouse[pr.item]??0)};})};
  }
  /** Stocks the shelf: from the inventory and warehouse first, then bought
   * wholesale with the community's money at the product's `cost`. All or
   * nothing; residents' purses are never touched here. */
  stockMarket(site:string,item:string,count:number){
    const found=this.marketOf(site),store=this.store,pr=found?.market.products.find(x=>x.item===item);
    if(!found||!store||!pr)throw Error('Isto não se vende aqui.');
    if(!Number.isInteger(count)||count<1)throw Error('Quantidade inválida: '+item);
    const shelf=(store.market??={})[site]??={},room=(pr.capacity??99)-(shelf[item]??0);
    if(count>room)throw Error(room>0?'A prateleira só cabe mais '+room+'.':'A prateleira está cheia.');
    const have=(store.inventory[item]??0)+(store.warehouse[item]??0),own=Math.min(count,have),bought=count-own;
    const offer=this.marketOffers(site,found.market).find(o=>o.product.item===item);
    const currency=this.marketCurrency(found.market),spent=bought*(offer?.cost??0);
    if(bought&&!offer?.available)throw Error('Hoje não tem '+this.itemName(item)+' no atacado. Volta outro dia.');
    if(bought&&offer?.cost===undefined)throw Error('Faltam '+(bought)+' de '+this.itemName(item)+'.');
    if(spent&&(!currency||(store.money[currency]??0)<spent))throw Error('Faltam moedas para abastecer.');
    let left=own;
    for(const side of ['inventory','warehouse'] as const){const n=Math.min(left,store[side][item]??0);
      if(n){if(store[side][item]===n)delete store[side][item];else store[side][item]-=n;left-=n;}}
    if(spent&&currency)store.money[currency]-=spent;
    (store.market[site]??={})[item]=(shelf[item]??0)+count;
    this.recordPlayerAction('market.stock',this.itemName(item),{site,item,count,bought,spent});
    return {own,bought,spent};
  }
  /** Takes shelf stock back to the warehouse (or the inventory). */
  unstockMarket(site:string,item:string,count:number){
    const found=this.marketOf(site),store=this.store;
    if(!found||!store||!found.market.products.some(x=>x.item===item))throw Error('Isto não se vende aqui.');
    const shelf=store.market?.[site]??{};
    if(!Number.isInteger(count)||count<1||count>(shelf[item]??0))throw Error('Quantidade inválida: '+item);
    const side=accepts(store.warehouse,this.warehouseSlots(),item)?store.warehouse
      :accepts(store.inventory,this.inventorySlots(),item)?store.inventory:undefined;
    if(!side)throw Error('O Armazém está cheio.');
    if(shelf[item]===count)delete shelf[item];else shelf[item]-=count;
    side[item]=(side[item]??0)+count;
    this.recordPlayerAction('market.unstock',this.itemName(item),{site,item,count});
  }
  /** Where a resident may stroll to shop today, if anywhere: an open market
   * on this map, on a day this one feels like it. Empty shelves and empty
   * purses still get the stroll; buying is decided on arrival. */
  private marketSpot(id:string){
    const sites=this.marketSites().filter(s=>marketOpen(s.market,this.hour));
    if(!sites.length)return undefined;
    const roll=new Random(this.changes.day*1000003+id.length,'market:'+id).nextUint32()/4294967296;
    if(roll>.75)return undefined;
    const s=sites[Math.floor(roll*100)%sites.length],area=this.areaOf(s.build),door=doorOf(area);
    const cells=[door,{x:door.x-1,y:door.y},{x:door.x+1,y:door.y},{x:area.x-1,y:area.y+area.h-1},{x:area.x+area.w,y:area.y+area.h-1}];
    const cell=cells.find(c=>c.x>=0&&c.y>=0&&c.x<this.map.width&&c.y<this.map.height&&!this.map.blocked.some(p=>p.x===c.x&&p.y===c.y));
    return cell?{site:s.site,cell,label:'Passeando no '+s.def.name.toLowerCase()}:undefined;
  }
  /** A stocked, open market anywhere on this map lifts everyone a little. */
  private marketStocked(){return this.marketSites().some(s=>marketOpen(s.market,this.hour)
    &&this.marketOffers(s.site,s.market).some(o=>o.available&&(this.store?.market?.[s.site]?.[o.product.item]??0)>0));}
  /** Arrival at the market: one purchase at most, rechecked here so a shelf
   * emptied by someone else on the way is a social stroll, never a charge.
   * The purse pays the community till; the two never mix the other way. */
  buyAtMarket(id:string,site:string):{bought:boolean;item?:string;price?:number;reason?:string}{
    const found=this.marketOf(site),store=this.store,agent=this.sim.agentsView[id];
    if(!found||!store||!agent)return {bought:false,reason:'sem-mercado'};
    this.sim.setState(id,'mkt_day',String(this.changes.day));
    const shelf=store.market?.[site]??{},purse=this.purseOf(id);
    const taste=(item:string)=>({favorite:2,liked:1,neutral:0,disliked:-1})[tasteOf(this.likesOf(id),item)];
    const hungry=1-(this.sim.condition(id)?.food??1);
    const bagRoom=(item:string)=>(agent.inventory[item]??0)>0
      ||Object.values(agent.inventory).filter(n=>n>0).length<BAG_SLOTS+this.sim.mods(id).bag;
    const today=marketToday(found.market,this.marketOffers(site,found.market));
    const choices=marketChoices(today,shelf,purse,
      {taste,hungry,share:PURSE_SHARE[this.purseProfileOf(id)],bagRoom});
    const roll=new Random(this.changes.day*9176+Math.round(this.hour*4),'buy:'+id+':'+site).nextUint32()/4294967296;
    const pr=pickMarket(choices,roll);
    if(!pr){
      const reason=!Object.values(shelf).some(n=>n>0)?'prateleira-vazia'
        :!today.products.some(x=>(shelf[x.item]??0)>0&&x.price<=purse)?'sem-dinheiro':'sem-espaco-ou-gosto';
      this.run.record({day:this.day,hour:this.hour,tick:this.runTick,actor:'resident',who:id,kind:'resident.market',
        label:found.def.name,mapId:this.mapId,data:{site,bought:false,reason,purse}});
      return {bought:false,reason};
    }
    const currency=this.marketCurrency(found.market);
    this.purses[id]=purse-pr.price;
    if(currency)store.money[currency]=(store.money[currency]??0)+pr.price;
    if(shelf[pr.item]===1)delete shelf[pr.item];else shelf[pr.item]--;
    const def=this.project.economy?.items.find(i=>i.id===pr.item);
    if((pr.use==='eat'||pr.use==='drink')&&def?.eat&&!this.sim.eating(id)){
      this.sim.changeItem(id,pr.item,1);this.sim.eat(id,pr.item,def.eat);
    }else this.sim.changeItem(id,pr.item,1);
    this.found('item:'+pr.item);
    if(this.rules.needs)this.sim.feel(id,'cheer',80);
    this.daily?.express(id,'🛍️ '+this.itemName(pr.item)+'!');
    this.run.record({day:this.day,hour:this.hour,tick:this.runTick,actor:'resident',who:id,kind:'resident.market',
      label:this.itemName(pr.item),mapId:this.mapId,data:{site,bought:true,item:pr.item,price:pr.price,use:pr.use,purse:this.purses[id]}});
    return {bought:true,item:pr.item,price:pr.price};
  }
  /** The player's own tools in the inventory worn enough to mend: past half of their life. */
  playerWorn():string[]{
    const rule=this.rules.wear,bag=this.store?.inventory;if(!rule||!bag)return [];
    const wear=this.sim.wearCounts(this.playerId);
    return [...new Set(Object.values(this.rules.tools??{}))].filter(t=>(bag[t]??0)>0&&(wear[t]??0)*2>=rule.uses);
  }
  /** Mends every worn tool of the player's inventory at once, paid from the inventory first and then the warehouse. */
  repairPlayerTools():string[]{
    const rule=this.rules.wear,store=this.store;if(!rule||!store)throw Error('Não há o que consertar.');
    const worn=this.playerWorn();if(!worn.length)throw Error('Nada para consertar.');
    const item=rule.repair.item,count=worn.length*rule.repair.count,have=(store.inventory[item]??0)+(store.warehouse[item]??0);
    if(have<count)throw Error('Falta '+(this.project.economy?.items.find(i=>i.id===item)?.name??item)+'.');
    const coins=(rule.repair.coins??0)*worn.length,coin=this.project.economy?.currencies[0]?.id;
    if(coins&&coin&&(store.money[coin]??0)<coins)throw Error(`Faltam ${coins-(store.money[coin]??0)} moedas.`);
    const own=Math.min(count,store.inventory[item]??0);
    if(own){if(store.inventory[item]===own)delete store.inventory[item];else store.inventory[item]-=own;}
    if(count-own){if(store.warehouse[item]===count-own)delete store.warehouse[item];else store.warehouse[item]-=count-own;}
    if(coins&&coin)store.money[coin]-=coins;
    this.sim.mendTools(this.playerId,worn);
    this.recordPlayerAction('repair',undefined,{tools:worn,item,count});
    return worn;
  }
  /** The current map, including the global NPCs standing on it. */
  get map():Scene{
    const raw=this.allMaps().find(m=>m.id===this.mapId)!;
    if(!this.here.size&&!this.changes.maps[raw.id]&&!Object.keys(this.changes.moved).length)return this.changed(raw);
    const map=this.changed(raw);
    if(!this.here.size)return map;
    if(this.shown?.id!==map.id)this.shown={...map,entities:[...map.entities,...this.residents().filter(r=>this.here.has(r.id)).map(r=>{
      const slot=this.slotOf(r);return residentEntity(r,slot,slot.mapId===map.id?slot:map.links?.[0]??slot);
    })]};
    return this.shown;
  }
  /** Tiles per second: the instance wins over its model. */
  speedOf(id:string):number|undefined{const e=this.instance(id);return e?.speed??this.modelOf(id)?.speed;}
  modelOf(id:string){const model=this.instance(id)?.model;return this.project.characters?.find(c=>c.id===model);}
  private instance(id:string):Scene['entities'][number]|undefined{return id===this.playerId?this.definition(id):this.map.entities.find(e=>e.id===id);}
  /** A character as written in the project, on whichever map it starts. */
  private definition(id:string):Scene['entities'][number]|undefined{return this.allMaps().flatMap(m=>m.entities).find(e=>e.id===id);}
  /** Takes over another character of this map. The one left behind stays where it is. */
  control(id:string){
    if(this.observer)throw Error('Este jogo não tem personagem fixo: clique em quem quiser.');
    if(id===this.playerId)return;
    this.actorCell(id);
    if(this.residents().some(r=>r.id===id))throw Error('Um NPC global, que segue agenda, não pode ser controlado: '+id);
    if(!this.definition(id))throw Error('Só dá para controlar personagens colocados no projeto: '+id);
    const before=this.playerId;
    // Both now belong to the map they are on, wherever they started.
    this.changes.moved[before]=this.mapId;this.changes.moved[id]=this.mapId;
    delete this.changesOf().at[before];delete this.changesOf().at[id];
    this.playerId=id;this.focus.closeCard();this.releaseHold();this.offset.cell='';this.facing=this.faces.get(this.mapId+':'+id)??'down';this.faces.delete(this.mapId+':'+id);
    this.sim.manual.delete(before);this.sim.manual.add(id);this.sim.place(id,this.actorCell(id));
    this.remap();
  }
  /** A game without a controlled character: send someone walking to a cell. */
  /** Whether a character could stand on this cell. */
  /** How much of its recovery a placed piece still has ahead: 1 just used, 0 ready. */
  recovery(placement:string){
    const id='tag-p-'+placement,left=this.sim.recovering(id);if(!left)return 0;
    const type=this.rules.objectTypes.find(t=>t.id===this.map.objects?.find(o=>o.id===id)?.type);
    return Math.min(1,left/Math.max(left,...(type?.interactions.map(i=>i.cooldown)??[])));
  }
  /** Feet in the shallow sea at this cell. */
  inShallows(at:Point){return this.walls(this.map).wading(at.x,at.y);}
  canWalk(at:Point){const map=this.map;return validPoint(at,map.width,map.height)&&this.walls(map).passable(at);}
  direct(id:string,to:Point){
    this.actorCell(id);this.sim.place(id,this.actorCell(id));
    this.sim.order({kind:'move',agentId:id,x:to.x,y:to.y,priority:100,linger:MOVE_LINGER_TICKS});
  }
  private spotsOf?:{key:string;spots:Point[]};
  /** Where the fish are today on a map. */
  fishingSpots(mapId=this.mapId):Point[]{
    const count=this.rules.fishingSpots?.count;if(!count)return [];
    const key=mapId+':'+this.day;
    if(this.spotsOf?.key!==key){const map=this.allMaps().find(m=>m.id===mapId);this.spotsOf={key,spots:map?hotspots(map,this.day,count):[]};}
    return this.spotsOf.spots;
  }
  private shoalsOf?:{key:string;spots:Point[];rare:Set<string>};
  /** The rare shoals of the moment. Drawn from the day and the hour alone, so they are the same after loading a save. */
  shoals(mapId=this.mapId):Point[]{return this.shoalsAt(mapId)?.spots??[];}
  private shoalsAt(mapId:string){
    const spots=this.rules.fishingSpots,rules=spots?.shoals;if(!spots||!rules)return;
    const sky=this.project.settings?.sky?.weather,weather=sky?this.weather:undefined,hour=this.hour;
    const now={month:this.date?.month,...(weather?{weather}:{})},part=Math.floor(hour/rules.hours);
    // A quarter of an hour is fine enough for the hours a fish keeps.
    const key=[mapId,this.day,Math.floor(hour*4),weather].join(':');
    if(this.shoalsOf?.key!==key){
      const map=this.allMaps().find(m=>m.id===mapId),seed=this.project.id+':cardume:'+mapId+':'+this.day+':'+part;
      const rare=new Set((this.project.economy?.items??[]).filter(i=>i.rarity&&rules.rarities.includes(i.rarity)).map(i=>i.id));
      const good=!map?[]:this.fishingSpots(mapId).filter(p=>{
        const water=map.materials?.[p.y*map.width+p.x];
        return biting(spots.species,water,hour,{area:areaAt(this.rules.waters,mapId,p,water),...now})!.some(s=>rare.has(s.item));
      });
      const random=new Random(this.day*7919+part,seed),count=random.nextUint32()%100>=(rules.chance??100)?0:rules.min+random.nextUint32()%(rules.max-rules.min+1);
      this.shoalsOf={key,rare,spots:pickCells(seed,good.map((_,i)=>i),Math.min(count,good.length)).map(i=>good[i])};
    }
    return this.shoalsOf;
  }
  /** Sends a character to the shore closest to a water cell, to fish there. */
  fish(id:string,cell:Point){
    // A click beside the marker means the marker.
    cell=this.fishingSpots().find(p=>Math.abs(p.x-cell.x)<=1&&Math.abs(p.y-cell.y)<=1)??cell;
    this.shoreFor(id,cell);
    this.addTask(id,{kind:'fish',action:'pescar',at:{x:cell.x,y:cell.y},area:{x:cell.x,y:cell.y,w:1,h:1},total:1});
  }
  private shoreFor(id:string,cell:Point){
    const map=this.map;if(!isWater(map,cell))throw Error('Ali não tem água.');
    const me=this.actorCell(id),collision=this.walls(map);
    const taken=new Set(this.sim.entities.filter(e=>e.id!==id).map(key));
    const spot=shores(map,cell,me,p=>collision.passable(p)&&!taken.has(key(p)),p=>collision.deck(p.x,p.y))
      .find(s=>findPath(me,p=>p.x===s.stand.x&&p.y===s.stand.y,map.width,map.height,new Set(),(a,b)=>collision.canStep(a,b))!==null);
    if(!spot)throw Error('Não há margem alcançável para pescar ali.');
    return spot;
  }
  get position():Point{const e=this.sim.entities.find(x=>x.id===this.playerId)!;return {x:e.x,y:e.y};}
  /** The player renames a resident; empty restores the authored default name. */
  rename(id:string,name:string){
    const clean=name.trim().slice(0,24);
    if(clean)this.names[id]=clean;else delete this.names[id];this.recordPlayerAction('rename',clean||undefined,{target:id});
  }
  /** Domestic farm animals (docs/ANIMALS.md): not residents, no dialogue/orders. */
  farmSpeciesOf(id:string):FarmSpecies|undefined{return farmSpecies(this.project.settings?.farmAnimals).find(s=>s.id===id);}
  farmAnimals(mapId=this.mapId){return this.farm.filter(a=>a.mapId===mapId).map(a=>({...a,home:{...a.home},target:a.target?{...a.target}:undefined,speciesDef:this.farmSpeciesOf(a.species)!}));}
  /** Creates one animal; approved acquisition rules call this. Identity rolls once. */
  addFarmAnimal(speciesId:string,at:Point,mapId=this.mapId,random:()=>number=Math.random):FarmAnimal{
    const species=this.farmSpeciesOf(speciesId),map=this.allMaps().find(m=>m.id===mapId);
    if(!species)throw Error('Espécie de fazenda desconhecida: '+speciesId);
    if(!map||!validPoint(at,map.width,map.height))throw Error('Lugar inválido para o animal.');
    if(!this.farmCanStand(species,mapId,at.x+.5,at.y+.5))throw Error('O animal não cabe nesse lugar.');
    let n=this.farm.length+1,id='farm-'+speciesId+'-'+n;
    while(this.farm.some(a=>a.id===id))id='farm-'+speciesId+'-'+(++n);
    const cfg=this.project.settings?.farmAnimals;
    const animal:FarmAnimal={id,mapId,species:speciesId,x:at.x+.5,y:at.y+.5,home:{...at},facing:'down',action:'idle',wait:0,
      ...rollFarmIdentity(species,random,farmChances(cfg)),seed:Math.floor(random()*2147483647),configVersion:cfg?.version??1,
      ...(species.product?{readyDay:this.day+species.product.everyDays}:{})};
    this.farm.push(animal);return structuredClone(animal);
  }
  removeFarmAnimal(id:string){const before=this.farm.length;this.farm=this.farm.filter(a=>a.id!==id);return this.farm.length<before;}
  /** A free spot near the player for a new farm animal (the rare-colour purchase). */
  private animalSpot(def:FarmSpecies){
    const here=this.position;
    for(let r=1;r<=8;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
      if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
      const at={x:here.x+dx,y:here.y+dy};
      if(at.x<0||at.y<0||at.x>=this.map.width||at.y>=this.map.height)continue;
      if(this.farmCanStand(def,this.mapId,at.x+.5,at.y+.5))return at;
    }
    return undefined;
  }
  /** Collects configured product; rarity never changes amount/interval. */
  collectFarmAnimal(id:string):{item:string;count:number}|undefined{
    const animal=this.farm.find(a=>a.id===id),product=animal&&this.farmSpeciesOf(animal.species)?.product;
    if(!animal||!product||animal.readyDay===undefined||this.day<animal.readyDay)return undefined;
    if(!this.store)throw Error('Este jogo não tem inventário.');
    if(!this.project.economy?.items.some(i=>i.id===product.item))throw Error('Produto do animal ausente do catálogo: '+product.item);
    const side=accepts(this.store.inventory,this.inventorySlots(),product.item)?this.store.inventory
      :accepts(this.store.warehouse,this.warehouseSlots(),product.item)?this.store.warehouse:undefined;
    if(!side)throw Error('Inventário e armazém cheios.');
    side[product.item]=(side[product.item]??0)+product.count;
    animal.readyDay=this.day+product.everyDays;
    return {item:product.item,count:product.count};
  }
  private farmGateCells(mapId:string){
    const items=new Map((this.project.economy?.items??[]).map(i=>[i.id,i]));
    return new Set(this.planted.filter(p=>p.mapId===mapId&&items.get(p.item)?.piece?.shape==='gate').map(key));
  }
  private farmCanStand(species:FarmSpecies,mapId:string,x:number,y:number,selfId?:string){
    const raw=this.allMaps().find(m=>m.id===mapId);if(!raw)return false;
    const map=this.changed(raw),cell={x:Math.floor(x),y:Math.floor(y)};
    if(!validPoint(cell,map.width,map.height)||this.farmGateCells(mapId).has(key(cell)))return false;
    const walls=this.walls(map),material=map.materials?.[cell.y*map.width+cell.x]??'';
    const water=material.endsWith(':agua')||material.endsWith(':rio');
    if(water&&!species.swims)return false;
    if(!water&&!walls.passable(cell))return false;
    if(species.radius>.34)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]] as const){
      const near={x:cell.x+dx,y:cell.y+dy};
      if(this.farmGateCells(mapId).has(key(near)))return false;
      if(validPoint(near,map.width,map.height)&&!walls.passable(near)&&!(species.swims&&/:(agua|rio)$/.test(map.materials?.[near.y*map.width+near.x]??'')))return false;
    }
    if(this.farm.some(a=>a.id!==selfId&&a.mapId===mapId&&Math.hypot(a.x-x,a.y-y)<species.radius+.25))return false;
    if(mapId===this.mapId&&this.sim.entities.some(e=>Math.hypot(e.x+.5-x,e.y+.8-y)<species.radius+.3))return false;
    return true;
  }
  private farmTick(){
    const night=this.hour>=22||this.hour<5;
    for(const animal of this.farm){
      const species=this.farmSpeciesOf(animal.species);if(!species)continue;
      if(night&&animal.action!=='walk'){animal.action='rest';animal.target=undefined;continue;}
      if(animal.wait>0){animal.wait--;continue;}
      if(animal.action!=='walk'||!animal.target){
        const roll=((animal.seed^Math.imul(Math.floor(animal.x*10)+1,2654435761)^Math.imul(Math.floor(animal.y*10)+1,40503)^Math.imul(this.day,97))>>>0)/4294967296;
        if(roll<.45){animal.action=roll<.18?'rest':'act';animal.wait=8+Math.floor(roll*40);continue;}
        let placed=false;
        for(let tries=0;tries<12&&!placed;tries++){
          const a=((animal.seed+tries*7919+this.runTick*104729)>>>0)/4294967296*Math.PI*2;
          const dist=1+(((animal.seed>>3)+tries*31+this.runTick)%100)/100*Math.max(1,species.range-1);
          const tx=animal.home.x+.5+Math.cos(a)*dist,ty=animal.home.y+.5+Math.sin(a)*dist;
          if(this.farmCanStand(species,animal.mapId,tx,ty,animal.id)){animal.target={x:tx,y:ty};animal.action='walk';placed=true;}
        }
        if(!placed){animal.action='idle';animal.wait=10;}
        continue;
      }
      const dx=animal.target.x-animal.x,dy=animal.target.y-animal.y,dist=Math.hypot(dx,dy),step=species.speed*(TICK_MS/1000);
      animal.facing=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
      if(dist<=step){animal.x=animal.target.x;animal.y=animal.target.y;animal.target=undefined;animal.action='act';animal.wait=6;continue;}
      const nx=animal.x+dx/dist*step,ny=animal.y+dy/dist*step;
      if(!this.farmCanStand(species,animal.mapId,nx,ny,animal.id)){animal.target=undefined;animal.action='idle';animal.wait=8;continue;}
      animal.x=nx;animal.y=ny;
    }
  }

  /** The carried light this character is holding up right now, if any: an item
   *  with `heldLight` in the bag, lamps lit (the same lampLevel fade as the
   *  lamp posts), awake and outdoors. A work tool or a meal has the hands
   *  first; the lantern comes back when the task ends and it is still night.
   *  Presentation (pulse, fault blink) is the adapter's, from core/lighting. */
  heldLightOf(id:string,model:string|undefined,inside:string|undefined,busyHands:boolean){
    const items=(this.project.economy?.items??[]).filter(i=>i.heldLight);
    if(!items.length||inside||busyHands||this.sim.asleep.has(id))return undefined;
    if(this.daily?.view(id)?.asleep)return undefined;
    const fade=lampLevel(this.hour,this.project.settings?.sky);
    if(fade<=.05)return undefined;
    const bag=this.sim.agent(id)?.inventory??{};
    const item=items.find(i=>(bag[i.id]??0)>0);if(!item?.heldLight)return undefined;
    const fault=heldLampFault(id,this.changes.day,this.hour,this.project.settings?.sky,
      this.clock?.dayLengthMs??(this.project.routine??defaultRoutine).dayLengthMs);
    return {item:item.id,icon:item.icon,image:item.image,radius:item.heldLight.radius,
      color:item.heldLight.color??'#ffd28b',fade,fault:fault?.id,
      say:item.heldLight.faultSays?.[model??id]??item.heldLight.faultSay};
  }
  characters(){
    const values=this.pageValues();
    const all=new Map([...this.allMaps().flatMap(m=>m.entities),...this.map.entities].map(e=>[e.id,e] as const)),player=this.position;
    return this.sim.entities.map(e=>{
      const a=this.sim.activity(e.id),def=all.get(e.id),b=this.behaviorOf(e.id,def,values);
      // Who only watches turns to the player when close.
      const dx=player.x-e.x,dy=player.y-e.y,watching=!this.observer&&(e.id===this.attending||b?.type==='look'&&Math.max(Math.abs(dx),Math.abs(dy))<=(b.radius??3))&&(dx||dy);
      const doing=this.sim.workingOn(e.id),kitchen=doing&&doing.objectId===this.sim.homes[e.id]&&doing.interaction.startsWith('receita')?doing.objectId.slice(5):undefined;
      const spot=this.sim.restingAt(e.id),inside=spot&&spot===this.sim.homes[e.id]?spot.slice(5):kitchen;
      const day=this.daily?.view(e.id),balloon=this.balloonOf(e.id,def,a.progress,a.label);
      const condition=this.sim.condition(e.id),active=a.state==='working';
      const actionMotion:import('./characters.ts').Motion|undefined=this.sim.asleep.has(e.id)||balloon?.kind==='sleep'?'sleep':this.sim.eating(e.id)?'eat':active&&a.label==='Pescando'?'fish':active&&(a.visual?.motion==='strike'||a.site)?'work':active&&!a.product&&!a.visual?.motion?'collect':spot||a.label==='Descansando'?'sit':condition?.tired||this.isSad(e.id)||(condition?.mood??1)<.25?'tired':undefined;
      const heldLight=this.heldLightOf(e.id,def?.model,inside??day?.inside,
        !!this.sim.eating(e.id)||!!a.product||!!a.site||!!(a.visual&&!kitchen));
      return {actionMotion,balloon,heldLight,inside:inside??day?.inside,id:e.id,name:this.names[e.id]??def?.name??e.id,x:e.x,y:e.y,label:this.activityOf(e.id),progress:a.progress,needs:a.needs,site:a.site,product:a.product,eating:this.sim.eating(e.id),workVisual:kitchen?undefined:a.visual,workTarget:kitchen?undefined:a.target,hidden:e.id===this.playerId&&this.changes.playerHidden,
        stepMs:this.sim.running(e.id)?Math.max(TICK_MS,Math.round(ticksPerStep(this.speedOf(e.id))*300/this.sim.boost(e.id))):day||b&&b.type!=='fixed'&&b.type!=='look'?Math.round(ticksPerStep(this.speedOf(e.id))*300/this.sim.boost(e.id)):undefined,
        look:a.needs?'down' as Direction:watching?(Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down')) as Direction:this.faces.get(this.mapId+':'+e.id)};
    });
  }
  /** Player position in tiles (cell units, top-left based), including the part of a step already walked. */
  get precise():Point{
    const p=this.position,inside=this.offset.cell===this.mapId+':'+key(p);
    return {x:p.x+(inside?this.offset.x:0),y:p.y+(inside?this.offset.y:0)};
  }
  /** Free movement in any direction (vx, vy from -1 to 1) for `seconds`; the grid cell follows the centre. */
  walk(vx:number,vy:number,seconds:number,run=false):{moved:boolean;events:GameEvent[]}{
    const length=Math.hypot(vx,vy),events:GameEvent[]=[];
    if(this.observer||!length||!(seconds>0))return {moved:false,events};
    vx/=length;vy/=length;
    this.facing=Math.abs(vx)>Math.abs(vy)+.01?(vx<0?'left':'right'):Math.abs(vy)>Math.abs(vx)+.01?(vy<0?'up':'down'):
      this.facing===(vx<0?'left':'right')||this.facing===(vy<0?'up':'down')?this.facing:(vx<0?'left':'right');
    const collision=this.walls(this.map);
    const others=this.sim.entities.filter(e=>e.id!==this.playerId);
    // Steering cancels whatever the character was told to do.
    if(this.sim.ordersView.some(o=>(o.assignee??o.input.agentId)===this.playerId&&(o.status==='queued'||o.status==='active')))this.sim.place(this.playerId,this.position);
    const at=this.precise,start=this.position;
    let distance=(this.speedOf(this.playerId)??5.5)*(run?1.8:1)*Math.min(seconds,.1)*(collision.slow(start.x,start.y)?.5:1),moved=false;
    let center={x:at.x+.5,y:at.y+.5};
    const map=this.mapId;
    const tryTo=(to:Point):boolean=>{
      if(!canStand(collision,center,to,others))return false;
      const from=this.position,cell={x:Math.floor(to.x),y:Math.floor(to.y)};
      if(key(cell)!==key(from)){
        if(!collision.canCross(from,cell)||!this.sim.place(this.playerId,cell,to))return false;
        events.push(...this.arrivals(from,cell));
        const link=this.map.links?.find(l=>key(l)===key(cell));
        if(link&&!this.crossing){events.push(...this.travel(link.toScene,{x:link.toX,y:link.toY}));return true;}
      }
      center=to;this.offset={x:to.x-cell.x-.5,y:to.y-cell.y-.5,cell:this.mapId+':'+key(cell)};
      return true;
    };
    while(distance>1e-6&&this.mapId===map){
      const step=Math.min(.2,distance);distance-=step;
      let any=false;
      if(vx&&tryTo({x:center.x+vx*step,y:center.y}))any=true;
      if(vy&&this.mapId===map&&tryTo({x:center.x,y:center.y+vy*step}))any=true;
      // Slip around a corner when walking straight into its edge (narrow doors).
      if(!any&&(!vx||!vy)){
        const axis=vx?'y':'x',off=center[axis]-Math.floor(center[axis])-.5;
        const aligned={...center,[axis]:center[axis]-Math.sign(off)*Math.min(Math.abs(off),step)};
        const ahead={x:aligned.x+vx*(.5),y:aligned.y+vy*(.5)};
        if(Math.abs(off)>.01&&collision.passable({x:Math.floor(ahead.x),y:Math.floor(ahead.y)})&&tryTo(aligned))any=true;
      }
      if(!any)break;
      moved=true;
    }
    return {moved,events};
  }
  /** How each character with a behaviour moves on this tick. */
  private behave(){
    const state=this.stateView,map=this.map,collision=this.walls(map);
    const player=this.position,busy=new Set(state.orders.filter(o=>o.status==='queued'||o.status==='active').map(o=>o.assignee??o.input.agentId));
    const cells=new Map(state.world.entities.map(e=>[e.id,{x:e.x,y:e.y}]));
    const values=this.pageValues();
    for(const [id,me] of cells){
      const e=map.entities.find(x=>x.id===id);
      const behavior=e&&this.behaviorOf(id,e,values);
      const state=this.sim.condition(id);if(state?.starving||state?.exhausted)continue;
      if(e&&this.livesByRoutine(id,e))continue;
      if(id===this.playerId&&!this.observer||id===this.attending||!e||!behavior||busy.has(id)||this.changes.frozen.includes('*')||this.changes.frozen.includes(id))continue;
      const mindKey=map.id+':'+id,mind=this.minds.get(mindKey)??newMind();this.minds.set(mindKey,mind);
      const occupied=new Set([...cells].filter(([other])=>other!==id).map(([,p])=>key(p)));
      for(const o of map.objects??[])if(!isTagged(o))occupied.add(key(o));
      for(const l of map.links??[])occupied.add(key(l));
      const to=think(mindKey,behavior,mind,{me,home:{x:e.x,y:e.y},player,collision,occupied,width:map.width,height:map.height},this.speedOf(id));
      if(to&&this.sim.place(id,to)){cells.set(id,to);this.faces.delete(mindKey);}
    }
  }
  /** A behavior set by an event wins over the daily routine. */
  private livesByRoutine(id:string,e:{model?:string}){return !!this.daily?.has(e.model??id)&&!this.changes.behaviors[this.mapId+':'+id];}
  private spotCache=new WeakMap<Scene,Map<string,Point[]>>();
  /** Cells of a routine place on the current map. */
  private placeSpots(name:string,map:Scene):Point[]{
    const place=this.project.daily?.places[name];if(!place)return [];
    const out:Point[]=[],w=map.width;
    if(place.art){const re=new RegExp(place.art);for(const p of map.packProps??[])if(re.test(p.pack+':'+p.prop))out.push({x:p.x,y:p.y});}
    if(place.objectType)for(const o of map.objects??[])if(o.type===place.objectType)out.push({x:o.x,y:o.y});
    if(place.planted)for(const p of this.planted)if(p.mapId===map.id&&/^(horta|cultivo)/.test(this.project.economy?.items.find(i=>i.id===p.item)?.placement?.stages[p.stage]?.objectType??''))out.push({x:p.x,y:p.y});
    if(place.building)for(const b of this.builds)if(b.mapId===map.id&&b.done&&b.building===place.building)out.push({x:b.x,y:b.y+(this.blueprint(b.building)?.h??1)});
    // Ground places are wide: a sample every few tiles is plenty.
    if(place.ground)map.materials?.forEach((t,i)=>{if(i%3===0&&Math.floor(i/w)%3===0&&t.includes(place.ground!))out.push({x:i%w,y:Math.floor(i/w)});});
    if(place.shore)map.materials?.forEach((t,i)=>{const p={x:i%w,y:Math.floor(i/w)};if(p.x%3||p.y%3||isWater(map,p))return;
      if([[0,1],[1,0],[-1,0],[0,-1],[0,2],[2,0],[-2,0],[0,-2]].some(([dx,dy])=>validPoint({x:p.x+dx,y:p.y+dy},w,map.height)&&isWater(map,{x:p.x+dx,y:p.y+dy})))out.push(p);});
    return out;
  }
  /** The best bed in someone's house or tent, if it has any. */
  private bedIn(building:string):{comfort?:number}{
    const b=this.builds.find(b=>b.id===building),shelter=b&&this.blueprint(b.building)?.shelter;if(shelter)return {comfort:shelter.comfort??0};
    const items=this.houseCatalog.items,beds=(this.houses.homes[building]?.furniture??[]).flatMap(i=>{const c=itemOf(i.item,items)?.comfort;return c===undefined?[]:[c];});
    return beds.length?{comfort:Math.max(...beds)}:{};
  }
  /** The mood a resident's own home gives: a piece of their taste (favorite +50, liked +25) or a well-decorated room (8+ pieces, +25), capped at +50. */
  private homeDecor(id:string):number{
    const home=Object.values(this.houses.homes).find(h=>h.owner===id);if(!home)return 0;
    const likes=this.likesOf(id),gifts=this.project.daily?.gifts;
    let taste=0;
    for(const s of home.furniture){const t=presentOf(likes,gifts,s.item);if(t==='favorite'){taste=50;break;}if(t==='liked')taste=Math.max(taste,25);}
    return Math.min(50,taste+(home.furniture.length>=8?25:0));
  }
  private liveDaily(){
    if(!this.daily)return;
    const map=this.map,collision=this.walls(map),state=this.sim.state();
    const open=state.orders.filter(o=>o.status==='queued'||o.status==='active');
    const cells=new Map(state.world.entities.map(e=>[e.id,{x:e.x,y:e.y}]));
    const occupied=new Set([...cells.values()].map(key));
    for(const o of map.objects??[])if(!isTagged(o))occupied.add(key(o));
    for(const l of map.links??[])occupied.add(key(l));
    const actors=[...cells].flatMap(([id,cell])=>{
      const e=map.entities.find(x=>x.id===id);if(!e||!this.livesByRoutine(id,e))return [];
      const mine=open.filter(o=>(o.assignee??o.input.agentId)===id),c=this.sim.condition(id);
      const home=this.sim.homes[id];
      // A pitched camp tent is never the anchor: home stays the house (or the standing shelter).
      const homeBuild=this.builds.find(b=>'casa-'+b.id===home&&!b.id.startsWith('acampamento-'))
        ??[...this.builds].filter(b=>b.mapId===map.id&&b.done&&!b.id.startsWith('acampamento-')&&this.houses.homes[b.id]?.owner===id&&(this.blueprint(b.building)?.house||this.blueprint(b.building)?.shelter))
          .sort((x,y)=>Number(!!this.blueprint(x.building)?.house)-Number(!!this.blueprint(y.building)?.house)).at(-1);
      const spot=homeBuild?this.blueprint(homeBuild.building)?.house?{x:homeBuild.x+HOUSE_PATH[0].x,y:homeBuild.y+HOUSE_PATH[0].y}:doorOf(this.areaOf(homeBuild)):undefined;
      const tent=this.tentDef(),chance=tent&&(this.sim.agent(id)?.inventory[this.tentItem(tent)]??0)>0?campChance(this.likesOf(id)):0;
      return [{id,who:e.model??id,cell,speed:this.speedOf(id),boost:this.sim.boost(id),ordered:mine.some(o=>!o.auto)||!!this.duties[id]?.length,
        free:!mine.length&&!this.duties[id]?.length&&!c?.starving&&!c?.exhausted&&id!==this.attending&&!this.changes.frozen.includes('*')&&!this.changes.frozen.includes(id),
        ...(homeBuild&&spot?{home:{cell:{x:spot.x,y:spot.y},building:homeBuild.id,...this.bedIn(homeBuild.id)}}:{}),
        ...(chance?{camp:chance}:{}),
        base:spot?{x:spot.x,y:spot.y}
          :(map.objects??[]).filter(o=>o.type==='campfire')
              .sort((x,y)=>Math.max(Math.abs(x.x-cell.x),Math.abs(x.y-cell.y))-Math.max(Math.abs(y.x-cell.x),Math.abs(y.y-cell.y)))[0]
          ??cell}];
    });
    let spots=this.spotCache.get(map);if(!spots)this.spotCache.set(map,spots=new Map());
    const need=this.rules.needs;
    const world:DailyWorld={hour:this.hour,day:this.changes.day,weather:this.weather,heat:this.heatwave,moon:this.fullMoon&&this.dark(this.hour),
      dayLengthMs:this.clock?.dayLengthMs??(this.project.routine??defaultRoutine).dayLengthMs,map,collision,occupied,actors,
      spots:name=>{let list=spots.get(name);if(!list)spots.set(name,list=this.placeSpots(name,map));return [...list];},
      bond:(a,b)=>this.bond(a,b).id,
      move:(id,to)=>{const from=cells.get(id)!;if(!this.sim.place(id,to))return false;occupied.delete(key(from));occupied.add(key(to));cells.get(id)!.x=to.x;cells.get(id)!.y=to.y;this.faces.delete(this.mapId+':'+id);return true;},
      face:(id,dir)=>{this.faces.set(this.mapId+':'+id,dir);},
      sleeping:id=>{this.sim.asleep.add(id);if(need&&this.sim.agent(id)){const rule=this.rules.attributes.find(r=>r.id===need.energy)!;this.sim.changeAttribute(id,need.energy,Math.ceil(rule.max/600)+1,true);}},
      ...(need?{beds:()=>{const beds=need.rest.beds??{[need.rest.objectType]:0};return (map.objects??[]).flatMap(o=>o.type in beds&&!o.id.startsWith('casa-')?[{cell:{x:o.x,y:o.y},comfort:beds[o.type]}]:[]);},
        rested:(id:string,comfort:number)=>{const s=this.sim.agent(id);if(s){this.sim.day=this.changes.day;this.sim.setState(id,'m_bed',String(bedShift(comfort)));this.sim.earnTrust(id,'sleep',comfort>0?15:comfort>-100?10:0);}},
        sleepless:(id:string)=>{if((this.sim.agent(id)?.attributes.upset??0)<300)this.sim.feel(id,'upset',2);}}:{}),
      cold:(id,cold)=>{if(cold&&need)this.sim.cold.add(id);},
      feeling:id=>{const m=this.moods.get(id);return m===undefined?undefined:m>=CONTENT?'content':m<UPSET?'upset':undefined;},
      woke:(id,cost)=>{if(cost==='upset')this.sim.feel(id,'upset',120);},
      cheer:id=>this.sim.feel(id,'cheer',60),
      hungry:id=>(this.sim.condition(id)?.food??1)<.25,
      person:id=>this.likesOf(id),
      stock:item=>(this.store?.inventory[item]??0)+(this.store?.warehouse[item]??0),
      available:item=>{const total=(this.store?.inventory[item]??0)+(this.store?.warehouse[item]??0);
        let kept=0;for(const who of Object.keys(this.duties))kept+=this.reserved(who)[item]??0;
        return Math.max(0,total-kept);},
      produce:(id,work)=>{
        if(!this.store||!this.project.economy?.items.some(i=>i.id===work.item))return false;
        if(work.stockBelow!==undefined&&(this.store.inventory[work.item]??0)+(this.store.warehouse[work.item]??0)>=work.stockBelow)return false;
        if(work.uses){let kept=0;for(const who of Object.keys(this.duties))kept+=this.reserved(who)[work.uses.item]??0;
          if((this.store.inventory[work.uses.item]??0)+(this.store.warehouse[work.uses.item]??0)-kept<work.uses.count)return false;}
        const side=accepts(this.store.warehouse,this.warehouseSlots(),work.item)?this.store.warehouse:accepts(this.store.inventory,this.inventorySlots(),work.item)?this.store.inventory:undefined;
        if(!side)return false;
        if(work.uses){let left=work.uses.count;for(const bag of [this.store.warehouse,this.store.inventory]){const n=Math.min(left,bag[work.uses.item]??0);if(n){bag[work.uses.item]-=n;if(!bag[work.uses.item])delete bag[work.uses.item];left-=n;}}}
        side[work.item]=(side[work.item]??0)+work.count;
        const cell=cells.get(id);this.run.record({day:this.day,hour:this.hour,tick:this.runTick,actor:'resident',who:id,kind:'resident.produce',label:this.itemName(work.item),mapId:this.mapId,x:cell?.x,y:cell?.y,data:{item:work.item,count:work.count,...(work.uses?{uses:work.uses}:{})}});
        return true;},
      // A routine meal eats real food from the bag; rest is the bench, the bed
      // and sleep. Nothing recovers out of thin air.
      care:(id,kind)=>{if(kind==='meal')this.sim.eatSpare(id);},
      chatted:(a,b)=>this.chatted(a,b),sore:(a,b)=>this.friends[this.pairKey(a,b)]?.fight===this.changes.day,
      market:id=>this.marketSpot(id),bought:(id,site)=>{this.buyAtMarket(id,site);},
      campSpot:id=>this.campSpot(id),pitchCamp:(id,at)=>this.pitchCamp(id,at),
      unpitchCamp:id=>this.unpitchCamp(id),campTent:id=>this.campTentOf(id)};
    this.sim.day=this.changes.day;this.sim.asleep.clear();this.sim.cold.clear();
    // Who is free and has a gathering to be at leaves the routine for it.
    // Set free by the player counts as free here, even with tasks waiting.
    const going=actors.filter(a=>{const c=this.sim.condition(a.id);return this.gatherings?.attending(a.id,this.now())&&!this.atWork(a.id)&&!open.some(o=>(o.assignee??o.input.agentId)===a.id)
      &&!c?.starving&&!c?.exhausted&&a.id!==this.attending&&!this.changes.frozen.includes('*')&&!this.changes.frozen.includes(a.id);});
    for(const a of going)this.daily.aside(a.id);
    this.gardenCare(actors);
    this.daily.tick(going.length?{...world,actors:actors.filter(a=>!going.includes(a))}:world);
    this.gatherings?.gather({map,collision,occupied,actors:going,move:world.move,face:world.face});
    if(need)this.feelings(world,open);
    if(need&&++this.sceneClock%40===0)this.scenes(world);
    for(const a of actors){if(this.daily.view(a.id)?.slow)this.sim.sleepy.add(a.id);else this.sim.sleepy.delete(a.id);}
  }
  /** Cuidador da horta: when free, tends the planted area near base on its own.
   * The ability the player chose is the permission. It never interrupts an
   * order, a task, a critical need or the night, and it only touches crops
   * inside the routine radius that are ripe or waiting for water. */
  private gardenCare(actors:{id:string;cell:Point;free:boolean;ordered:boolean;base?:Point;home?:{cell:Point}}[]){
    if(this.weather!=='clear')return;
    const range=this.project.daily?.routineRange??48,open=this.sim.ordersView.filter(o=>o.status==='active'||o.status==='queued');
    for(const a of actors){
      if(!a.free||a.ordered||this.sim.mods(a.id).gardenCare<=0)continue;
      if(open.some(o=>(o.assignee??o.input.agentId)===a.id))continue;
      const anchor=a.home?.cell??a.base??a.cell;
      const crop=this.planted.filter(p=>p.mapId===this.mapId&&p.remaining===undefined
        &&Math.max(Math.abs(p.x-anchor.x),Math.abs(p.y-anchor.y))<=range
        &&!open.some(o=>o.input.kind==='interact'&&o.input.objectId===p.id))
        .map(p=>({p,stage:stageOf(this.project.economy,p)}))
        .filter(({p,stage})=>stage&&(stage.removeOn==='colher'||stage.advanceOn==='regar')
          &&this.project.economy?.items.find(i=>i.id===p.item)?.category==='seed')
        .sort((x,y)=>Math.abs(x.p.x-a.cell.x)+Math.abs(x.p.y-a.cell.y)-(Math.abs(y.p.x-a.cell.x)+Math.abs(y.p.y-a.cell.y)))[0];
      if(!crop)continue;
      const action=crop.stage!.removeOn==='colher'?'colher':'regar';
      try{this.sim.order({kind:'interact',agentId:a.id,objectId:crop.p.id,interaction:action,priority:40},undefined,true);}catch{/* not now */}
    }
  }
  /** Rubbish left on the ground near a resident sours their mood: one piece already shows. */
  private litterMood(at:Point){
    const near=(this.map.packProps??[]).filter(p=>p.id.startsWith('trash-')&&Math.max(Math.abs(p.x-at.x),Math.abs(p.y-at.y))<=4).length;
    return -Math.min(75,near*25);
  }
  /** A paved path (caminho) from the door of the resident's own house lifts the mood: +25 once it runs a few cells. */
  private pathMood(id:string){
    const home=Object.entries(this.houses.homes).find(([,h])=>h.owner===id);
    const b=home?this.builds.find(x=>x.id===home[0]&&x.done&&x.mapId===this.mapId):undefined;
    if(!b)return 0;
    const door=this.blueprint(b.building)?.house?{x:b.x+HOUSE_PATH[0].x,y:b.y+HOUSE_PATH[0].y}:doorOf(this.areaOf(b));
    return this.pavedFrom(door)>=6?25:0;
  }
  /** Cells of paved path connected to a cell (4 neighbours, capped): a single slab is not a path. */
  private pavedFrom(at:Point,limit=24){
    if(!this.onPath(at))return 0;
    const map=this.map,seen=new Set<string>([key(at)]),todo=[at];let n=0;
    while(todo.length&&n<limit){
      const p=todo.pop()!;n++;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]] as const){
        const q={x:p.x+dx,y:p.y+dy};
        if(q.x<0||q.y<0||q.x>=map.width||q.y>=map.height||seen.has(key(q))||!this.onPath(q))continue;
        seen.add(key(q));todo.push(q);
      }
    }
    return n;
  }
  /** A statue of the square cheers whoever walks near it: +25 each, up to +50. */
  private statueMood(at:Point){
    const near=(this.map.packProps??[]).filter(p=>p.pack==='utilidades'&&p.prop==='estatua-praca'&&Math.max(Math.abs(p.x-at.x),Math.abs(p.y-at.y))<=4).length;
    return Math.min(50,near*25);
  }
  /** Each one's mood after this turn: causes come and go, and it shows when it changes. */
  private feelings(w:DailyWorld,open:readonly {status:string;progress:number;assignee?:string;input:{agentId?:string}}[]){
    const daily=this.daily!,exposed=w.map.weatherExposed!==false;
    for(const a of w.actors){
      const states=this.sim.statesOf(a.id),rules=this.project.daily?.routines[a.who];if(!states||!rules)continue;
      const asleep=!!daily.view(a.id)?.asleep,working=open.some(o=>o.status==='active'&&o.progress>0&&(o.assignee??o.input.agentId)===a.id);
      this.sim.noteDay(a.id,working);
      const time=w.hour>=5&&w.hour<12?'morning':w.hour>=12&&w.hour<18?'afternoon':'night',own=rules.quirks;
      this.sim.hourPace.set(a.id,own?.best===time?1:own?.worst===time?-1:0);
      if(working&&own?.best===time&&states.k_best!=='1')this.sim.setState(a.id,'k_best','1');
      const sheltered=daily.sheltered(a.id,a,w),next={...states};
      const mood=stepMood(next,{day:w.day,hour:w.hour,asleep,free:a.free,
        talent:working&&!!this.sim.talents[a.id]&&this.sim.doing.get(a.id)===this.sim.talents[a.id],
        wet:working&&exposed&&w.weather!=='clear',storm:w.weather==='storm',sheltered,byFire:daily.atFire(a.id),rain:rules.mood?.rain??-50,
        heatSun:exposed&&this.sim.heatExposed.has(a.id)&&!sheltered,
        heat:rules.mood?.heat??(this.likesOf(a.id)?.climate==='calor'?50:this.likesOf(a.id)?.climate==='frio'?-75:-25),alone:this.aloneFor(a.id,next,w.actors.length),sad:this.isSad(a.id),decor:this.homeDecor(a.id),market:marketMood(this.marketStocked(),states.mkt_day===String(w.day)),statue:this.statueMood(a.cell),litter:this.litterMood(a.cell),path:this.pathMood(a.id)});
      for(const [k,v] of Object.entries(next))if(states[k]!==v)this.sim.setState(a.id,k,v);
      this.sim.moodShift.set(a.id,{shift:mood.shift,causes:mood.causes});
      const value=this.sim.moodNow(a.id),before=this.moods.get(a.id),says=rules.mood?.says??{};
      this.moods.set(a.id,value);
      const word=(icon:string,key:keyof typeof says)=>daily.express(a.id,says[key]?icon+' '+says[key]:icon);
      // Why, before how: the player gets to link one with the other.
      for(const e of mood.events){
        if(e.cause==='rain')word(e.kind==='end'?'☀️':'🌧️',e.kind==='warn'?'rainSoon':e.kind==='end'?'rainEnd':'rain');
        else if(e.cause==='heat'&&e.kind==='start')word('☀️','heat');
        else if(e.cause==='overwork')word(e.kind==='end'?'😌':'🔨',e.kind==='warn'?'overworkSoon':e.kind==='end'?'overworkEnd':'overwork');
        else if(e.kind==='start'&&e.cause==='lonely')daily.express(a.id,'😢');
        else if(e.kind==='start'&&e.cause==='bed'&&mood.shift<0)word('🛏️','bed');
        else if(e.kind==='start'&&(e.cause==='talent'||e.cause==='fire')&&says[e.cause])word(e.cause==='fire'?'🔥':'⭐',e.cause);
      }
      if(before===undefined||asleep)continue;
      if(value>=CONTENT&&before<CONTENT){
        daily.express(a.id,says.content?'❤️ '+says.content:'❤️',rules.quirks?.first);
        const now=w.day*24+w.hour,whistle=rules.mood?.whistle;
        if(now-Number(states.m_whistled??-99)>=2){this.sim.setState(a.id,'m_whistled',String(now));this.moodCues.push({id:a.id,...(whistle?{whistle}:{})});}
      }else if(value<UPSET&&before>=UPSET){word('💢','upset');this.sim.setState(a.id,'k_upset','1');}
    }
    this.sim.doing.clear();
    this.heartGift(w);this.ask(w);this.offerPresent(w);
  }
  private moods=new Map<string,number>();private moodCues:{id:string;whistle?:string}[]=[];
  /** Who just became content, for the sound of it. Each is given once. */
  takeMoodCues(){return this.moodCues.splice(0);}
  private now(){return {day:this.changes.day,hour:this.hour};}
  private gatheringPeople(){return this.characters().filter(c=>!c.hidden&&(this.observer||c.id!==this.playerId)).map(c=>c.id);}
  /** Busy with something the player asked for and did not set aside. */
  private atWork(id:string){return !!this.duties[id]?.length&&!this.breaks[id]||this.sim.ordersView.some(o=>(o.status==='queued'||o.status==='active')&&!o.auto&&(o.assignee??o.input.agentId)===id);}
  private gatheringHost():GatheringHost{
    const model=(id:string)=>this.map.entities.find(e=>e.id===id)?.model??id;
    return {...this.now(),people:()=>this.gatheringPeople(),
      traits:id=>this.likesOf(id)?.traits??[],mood:id=>this.rules.needs?this.sim.moodNow(id)/1000:1,
      friends:(a,b)=>['amigo','melhor-amigo','familia','paixonite','namorado','casado'].includes(this.bond(model(a),model(b)).id),
      working:id=>this.atWork(id),cheer:(id,n)=>this.sim.feel(id,'cheer',n),upset:(id,n)=>this.sim.feel(id,'upset',n),
      mingle:(a,b)=>this.chatted(a,b,Math.random(),true)};
  }
  /** The scheduled gatherings as the screens show them; undefined in a game without them. */
  gatheringView(){
    const g=this.gatherings;if(!g)return;
    const next=g.next,host=next&&this.gatheringHost();
    return {rules:g.rules,...this.now(),firstDay:g.firstDay(this.changes.day),people:this.gatheringPeople(),
      ...(next&&host?{next:{...next,phase:g.phase(host)!,working:g.coming().filter(id=>this.atWork(id))}}:{})};
  }
  planGathering(plan:Omit<GatheringPlan,'mapId'>){
    const g=this.gatherings;if(!g)throw Error('Este jogo não tem eventos.');
    const type=g.rules.places.find(p=>p.id===plan.place)?.objectType;
    if(!this.map.objects?.some(o=>o.x===plan.x&&o.y===plan.y&&o.type===type))throw Error('Não há onde fazer o evento aqui.');
    return g.plan(this.gatheringHost(),{...plan,mapId:g.next?.mapId??this.mapId});
  }
  cancelGathering(){this.gatherings?.cancel();}
  /** Sets aside the tasks of everyone coming; they wait until the player says to go on. */
  releaseForGathering(){for(const id of this.gatherings?.coming()??[])this.release(id);}
  /** Balloon over a character: its daily life, or the word it has before a job. */
  private balloonOf(id:string,e:{model?:string}|undefined,progress:number,label:string){
    // At a gathering, or just invited to one: that comes first.
    const gathered=this.gatherings?.balloon(id);if(gathered)return gathered;
    if(this.gatherings?.attending(id,this.now()))return undefined;
    const view=this.daily?.view(id);
    const asks=this.project.daily?.routines[e?.model??id]?.asks;
    if(asks&&progress>0&&progress<.35){
      const o=this.sim.ordersView.find(o=>o.status==='active'&&(o.assignee??o.input.agentId)===id);
      if(o?.input.kind==='interact'&&o.input.interaction===asks.interaction)return {kind:'dots' as const,seq:-o.seq};
    }
    return view?.balloon;
  }
  private arrivals(before:Point,after:Point):GameEvent[]{
    return enteredRegions(this.map.regions??[],before,after).map(r=>({type:'region.entered' as const,entityId:this.playerId,regionId:r.id,eventId:r.eventId}));
  }
  /** One grid step from player input. Returns what happened because of it. */
  move(direction:Direction):GameEvent[]{
    this.facing=direction;this.offset.cell='';
    const from=this.position,d=delta[direction],to={x:from.x+d.x,y:from.y+d.y};
    const collision=this.walls(this.map);
    if(!collision.canStep(from,to))return [];
    // Slow ground costs a second key press.
    if(collision.slow(from.x,from.y)&&(this.wading=!this.wading))return [];
    if(!this.sim.place(this.playerId,to))return [];
    const events=this.arrivals(from,to);
    const link=this.map.links?.find(l=>key(l)===key(to));
    if(link&&!this.crossing)events.push(...this.travel(link.toScene,{x:link.toX,y:link.toY}));
    return events;
  }
  /** Nearest free cell to the requested arrival, so a link never drops the player into a wall. */
  private landing(map:Scene,at:Point,occupied:ReadonlySet<string>):Point{
    const collision=this.walls(map),seen=new Set<string>(),queue=[at];
    while(queue.length){
      const p=queue.shift()!;
      if(p.x<0||p.y<0||p.x>=map.width||p.y>=map.height||seen.has(key(p)))continue;
      seen.add(key(p));
      if(collision.passable(p)&&!occupied.has(key(p)))return p;
      queue.push(...Object.values(delta).map(d=>({x:p.x+d.x,y:p.y+d.y})));
    }
    throw Error('Não há lugar livre no mapa de destino.');
  }
  /** Navigate by event to a map, using its return link or nearest free cell. */
  travelTo(mapId:string,at?:Point):GameEvent[]{
    const target=this.allMaps().find(m=>m.id===mapId);
    if(!target||mapId===this.mapId)throw Error('Mapa de destino inválido: '+mapId);
    const pos=this.position,link=target.links?.find(l=>l.toScene===this.mapId);
    return this.travel(mapId,at??link??{x:Math.min(pos.x,target.width-1),y:Math.min(pos.y,target.height-1)});
  }
  private travel(mapId:string,at:Point):GameEvent[]{
    this.stash();this.leaving.clear();
    const agent=this.sim.agent(this.playerId)!,from=this.mapId;
    const target=this.allMaps().find(m=>m.id===mapId)!,old=this.sims.get(mapId)?.snapshot();
    const world=old?.world as {entities:{id:string;x:number;y:number}[]}|undefined;
    const global=new Set(this.residents().map(r=>r.id)),others=(world?.entities??target.entities).filter(e=>e.id!==this.playerId&&!global.has(e.id));
    const arrival=this.landing(target,at,new Set(others.map(key)));
    this.mapId=mapId;
    let next:Simulation;
    try{
      next=this.build(mapId,undefined,arrival);
      if(old&&world){
        const me=next.state().world.entities.find(e=>e.id===this.playerId)!;
        world.entities=[...others,{...me}];
        // Residents are placed again from the clock on entry.
        next=this.build(mapId,this.reconcile(mapId,old,true),arrival);
      }
    }catch(e){this.mapId=from;throw e;}
    next.setAgent(this.playerId,agent);
    this.sims.set(mapId,next);
    // The player leaves the previous map, which keeps its own progress.
    if(from!==mapId)this.dropPlayer(from);
    this.occupants();
    return [{type:'map.entered',mapId}];
  }
  private dropPlayer(mapId:string){
    const sim=this.sims.get(mapId);if(!sim)return;
    const save=sim.snapshot(),world=save.world as {entities:{id:string}[]};
    world.entities=world.entities.filter(e=>e.id!==this.playerId);
    delete save.agents[this.playerId];
    save.orders=save.orders.filter(o=>(o.assignee??o.input.agentId)!==this.playerId);
    this.sims.set(mapId,this.build(mapId,save));
  }
  /** Click/tap to walk: cells to visit, plus the side to face when the target is something to use. */
  route(cell:Point):{path:Point[];face?:Direction}|null{
    const map=this.map,collision=this.walls(map),me=this.position;
    const others=this.sim.entities.filter(e=>e.id!==this.playerId),occupied=new Set(others.map(key));
    const target=occupied.has(key(cell))||!!map.objects?.some(o=>key(o)===key(cell));
    const beside=(p:Point)=>Math.abs(p.x-cell.x)+Math.abs(p.y-cell.y)===1;
    const path=findPath(me,target?beside:p=>key(p)===key(cell),map.width,map.height,occupied,(a,b)=>collision.canStep(a,b),true);
    if(!path)return null;
    if(!target)return {path};
    const end=path.at(-1)??me;
    const face=(Object.keys(delta) as Direction[]).find(d=>end.x+delta[d].x===cell.x&&end.y+delta[d].y===cell.y);
    return {path,face};
  }
  /** What the player is facing, or anything else next to them. */
  interact():Interaction{
    const me=this.position,f=delta[this.facing];
    const around=[f,...Object.values(delta).filter(d=>d!==f),{x:-1,y:-1},{x:1,y:-1},{x:-1,y:1},{x:1,y:1}].map(d=>({x:me.x+d.x,y:me.y+d.y}));
    const state=this.stateView;
    const values=this.pageValues();
    for(const cell of around){
      const other=state.world.entities.find(e=>e.id!==this.playerId&&key(e)===key(cell));
      if(other){
        const def=this.map.entities.find(e=>e.id===other.id),page=def&&activePage(def,values);
        if(page?.eventId&&page.trigger==='interact')return {kind:'event',eventId:page.eventId,owner:other.id};
      }
      const object=this.map.objects?.find(o=>key(o)===key(cell));
      if(!object)continue;
      const page=activePage(object,values);
      if(page?.eventId&&page.trigger==='interact')return {kind:'event',eventId:page.eventId,owner:object.id};
      // An object with pages is scripted; only the others offer their type's action.
      if(object.pages?.length)continue;
      const action=this.rules.objectTypes.find(t=>t.id===object.type)?.interactions[0];
      if(!action)continue;
      if(state.cooldowns[object.id])return {kind:'none',reason:'Ainda não está pronto.'};
      this.sim.order({kind:'interact',agentId:this.playerId,objectId:object.id,interaction:action.id,priority:100});
      return {kind:'order',label:action.label};
    }
    return {kind:'none',reason:'Nada para interagir aqui.'};
  }
  /** Selection, following and the brief holds: screen state, never saved.
   * Picking a resident opens their card and the camera follows them,
   * without stopping their routine; only a talk, the order mode or a
   * clicked important alert holds them. */
  readonly focus=new ResidentFocus();
  /** Milliseconds of simulation time, the clock alert holds expire on. */
  private focusMs=0;
  /** No steered character: the game is watched and directed, not walked. */
  /** Days gone by since the game started. */
  get day(){return this.changes.day;}
  /** Today on the project's calendar, if it has one. */
  get date():GameDate|undefined{const c=this.project.settings?.calendar;return c&&dateOf(c,this.day);}
  /** Season id of a given day, for the seasonal weather hook; undefined without a calendar or seasons. */
  private seasonOf(day:number){const c=this.project.settings?.calendar;return c?dateOf(c,day).season?.id:undefined;}
  /** It is dark and everyone who keeps hours is in bed: nothing is lost by hurrying the clock. */
  get nightSkippable():boolean{
    if(!this.daily||!this.dark(this.hour))return false;
    const map=this.map,people=this.sim.entities.filter(e=>{const def=map.entities.find(x=>x.id===e.id);return !!def&&this.livesByRoutine(e.id,def);});
    return people.length>0&&people.every(e=>{const v=this.daily!.view(e.id);return v?.asleep||v?.awake;});
  }
  get weather():Weather{
    const over=this.devOverrides.sky;
    if(over)return over==='cloudy'?'clear':over;
    const rules=this.project.settings?.sky?.weather,sky=rules?weatherAt(this.project.id,this.day,this.hour,rules,this.seasonOf(this.day)):'clear';
    // The rain bell turns a clear day into a rainy one.
    return sky==='clear'&&this.store?.rainDay===this.changes.day&&this.day>=(rules?.from??1)?'rain':sky;
  }
  /** Whole days in a row with no rain, ending yesterday: the dry spell that cracks bare ground (Fase E, visual only). */
  dryDays():number{
    const rules=this.project.settings?.sky?.weather;if(!rules)return 0;
    return dryDaysBefore({seed:this.project.id,day:this.day,rules,season:this.seasonOf(this.day)});
  }
  /** Overcast and dry: the sky greys and a thin mist hangs over the view. */
  get cloudy():boolean{
    const over=this.devOverrides.sky;
    if(over)return over==='cloudy';
    const rules=this.project.settings?.sky?.weather;
    return !!rules&&this.weather==='clear'&&cloudyAt(this.project.id,this.day,this.hour,rules,this.seasonOf(this.day));
  }
  /** One moment of wind, cell by cell: the many particles and props of the same corner share a lookup. */
  private windCache?:{key:string;cells:Map<string,WindSample>};
  /** The shared wind at a place for the current game hour (docs/WIND.md): direction, strength and gusts
   *  from the project's wind rules over the sky in force. Undefined when the game has not opted in.
   *  Presentation only, and on the simulation clock: the same hour and place always give the same wind,
   *  so pausing stops it and a loaded save feels the same breeze. */
  windAt(x:number,y:number):WindSample|undefined{
    const rules=this.project.settings?.sky?.weather,wind=windRulesOf(this.project);
    if(!wind||!rules)return undefined;
    // The wind changes slowly: every particle and prop of the same cell in the same moment shares one lookup.
    const key=this.day+':'+this.hour.toFixed(3)+':'+JSON.stringify(this.devOverrides),cell=Math.round(x)+','+Math.round(y);
    if(this.windCache?.key!==key)this.windCache={key,cells:new Map()};
    const hit=this.windCache.cells.get(cell);if(hit)return hit;
    if(this.windCache.cells.size>2048)this.windCache.cells.clear();
    // A rainy-bell day is already raining: it blows like rain, not like the clear sky behind it.
    // Any other sky comes from the weather draw, eased in and out by the field itself.
    const season=this.seasonOf(this.day),drawn=weatherAt(this.project.id,this.day,this.hour,rules,season);
    const over=this.devOverrides;
    const sample=sampleWind({seed:this.project.id,rules:wind,weather:rules,season,absHour:this.day*24+this.hour,x,y,...(over.sky?{sky:over.sky}:this.weather!==drawn?{sky:this.weather}:{})});
    const scaled=over.wind===undefined?sample:{...sample,x:sample.x*over.wind,y:sample.y*over.wind,speed:sample.speed*over.wind,gust:sample.gust*over.wind};
    this.windCache.cells.set(cell,scaled);
    return scaled;
  }
  /** Heat wave today: a clear-sky layer over the summer season. Rain cancels it. */
  get heatwave():boolean{
    const over=this.devOverrides.heat;
    if(over!==undefined)return over;
    const cal=this.project.settings?.calendar,rules=this.project.settings?.sky?.weather;
    if(!cal?.seasons?.length||!rules||rules.heat===false||this.weather!=='clear'||this.cloudy)return false;
    const date=this.date,season=date?.season?.id;if(!date||!season)return false;
    const seasons=[...cal.seasons].sort((a,b)=>a.from-b.from),at=seasons.findIndex(x=>x.id===season);
    const start=seasons[at].from,next=seasons[(at+1)%seasons.length].from;
    const months=(next-start+cal.months.length)%cal.months.length||cal.months.length;
    const monthIndex=(date.month-start+cal.months.length)%cal.months.length;
    return heatwaveAt(this.project.id,date.year,season,monthIndex*cal.daysPerMonth+date.day-1,months*cal.daysPerMonth,cal.daysPerMonth,rules.heat);
  }
  /** Logical shade, cheap: a tall prop or finished building within 3 cells towards the sun,
      on the side the drawn shadow falls from. No ray tracing, no per-frame grid. */
  private inShade(at:Point):boolean{
    const dx=sunShadow(this.hour,this.project.settings?.sky).dx,map=this.map;
    const toward=dx<-.15?1:dx>.15?-1:0;
    const tall=(x:number,y:number)=>x>=0&&y>=0&&x<map.width&&y<map.height&&((map.packProps??[]).some(pr=>{
      if(Math.abs(pr.x-x)>1||pr.y!==y)return false;
      const def=this.project.packs?.find(q=>q.id===pr.pack)?.props.find(d=>d.id===pr.prop);
      return !!def&&!def.ground&&(def.h>=2||/arvore|árvore|casa|tree|house/.test(def.category??def.id));})
      ||this.builds.some(b=>b.done&&b.mapId===this.mapId&&x>=b.x&&x<b.x+(this.blueprint(b.building)?.w??0)&&y>=b.y&&y<b.y+(this.blueprint(b.building)?.h??0)));
    for(let d=1;d<=3;d++)for(const dy of[-1,0,1]){
      if(toward&&tall(at.x+toward*d,at.y+dy))return true;
      if(!toward&&tall(at.x+d,at.y+dy)||!toward&&tall(at.x-d,at.y+dy))return true;
    }
    return false;
  }
  /** Who is under the heat-wave sun right now; shade, roof, inside and water all count as relief. */
  private refreshHeat(){
    const on=this.heatwave&&heatSunHour(this.hour,this.project.settings?.sky?.weather?.heat)&&this.map.weatherExposed!==false;
    this.sim.heat=this.heatwave;this.sim.heatHour=this.hour;this.sim.heatExposed.clear();this.sim.tide=this.tide;
    if(!on)return;
    for(const e of this.sim.entities){
      if(this.daily?.view(e.id)?.inside||this.inShallows(e)||isWater(this.map,e)||this.inShade(e))continue;
      this.sim.heatExposed.add(e.id);
    }
  }
  /** True within the last hour before bad weather, and while it lasts. */
  get stormComing():boolean{
    const rules=this.project.settings?.sky?.weather;if(!rules)return false;
    if(this.weather!=='clear')return true;
    const hour=Math.floor(this.hour)+1;
    const day=this.day+(hour>=24?1:0);return weatherAt(this.project.id,day,hour%24,rules,this.seasonOf(day))!=='clear';
  }
  /** A bolt is due: whoever shows the game says where it is looking. */
  get strikeDue(){return this.storm.wait===0&&this.map.weatherExposed!==false;}
  /** Fells a tree near a place: the closest one for the very first bolt, any one around later. */
  strike(near:Point):{source:SceneryProp;at:Point;direction:-1|1;/** Who was close enough to get a fright. */ scared:string[]}|undefined{
    const rules=this.project.settings?.lightning;if(!rules||!this.strikeDue)return;
    const map=this.map,names=natureNames(this.project.settings?.nature),busy=new Set(this.sim.ordersView.flatMap(o=>o.input.kind==='interact'?[o.input.objectId]:[]));
    const trees=(map.packProps??[]).filter(p=>rules.props.includes(p.pack+':'+p.prop)&&
      // A tree holding a hive is spared: the hive would be left hanging in the air.
      !(this.changesOf().addedProps??[]).some(h=>isHive(names,h.prop)&&h.x===p.x&&h.y===p.y)&&!busy.has('tag-p-'+p.id)&&Math.abs(p.x-near.x)<=14&&Math.abs(p.y-near.y)<=9)
      .sort((a,b)=>Math.hypot(a.x-near.x,a.y-near.y)-Math.hypot(b.x-near.x,b.y-near.y));
    const start=this.storm.count===1?0:(this.storm.period*7919)%Math.max(1,trees.length);
    for(let i=0;i<trees.length;i++){
      const source=trees[(start+i)%trees.length],id='tag-p-'+source.id;
      const action=this.actionsAt(id).find(a=>a.removes&&a.replacement?.animation);
      const object=map.objects?.find(x=>x.id===id),stump=action?.replacement;
      if(!object||!stump)continue;
      const c=this.changesOf();c.addedProps??=[];
      let added='struck-'+this.day+'-'+this.storm.count;while(c.addedProps.some(p=>p.id===added))added+='-x';
      const [burntPack,burntProp]=rules.stump?.split(':')??[stump.pack,stump.prop];
      if(rules.mark){const [pack,prop]=rules.mark.split(':');c.addedProps.push({id:added+'-mark',pack,prop,x:object.x,y:object.y});}
      c.addedProps.push({id:added,pack:burntPack,prop:burntProp,x:object.x,y:object.y});
      const kind=source.pack+':'+source.prop,renewal=this.project.settings?.renewal;
      if(!renewal?.forest&&renewal?.trees?.some(t=>t.props.includes(kind)))this.felled.push({map:this.mapId,x:object.x,y:object.y,prop:kind,day:this.changes.day,stump:added});
      c.removed.push(id);
      this.planted=this.planted.filter(p=>p.mapId!==this.mapId||'tag-p-'+p.id!==id);
      delete this.storm.wait;
      this.remap();
      const scared=this.sim.entities.filter(e=>this.sim.agent(e.id)&&Math.max(Math.abs(e.x-object.x),Math.abs(e.y-object.y))<=6).map(e=>e.id);
      return {source:{...source},at:{x:object.x,y:object.y},direction:near.x>object.x?-1:1,scared};
    }
  }
  get observer(){return this.project.settings?.control==='none';}
  /** Who is held still right now, looking at the player; null while the
   * picked resident simply carries on with their routine. */
  get attending():string|null{return this.focus.held(this.focusMs)||null;}
  /** Clicking a resident: their card opens and they keep their routine.
   * Only an important alert holds them, briefly, looking at the player. */
  select(id:string,important=false){
    this.actorCell(id);
    if(id===this.playerId&&!this.observer){this.focus.closeCard();this.syncHold();return;}
    this.focus.select(id,{important,now:this.focusMs});
    this.learnStep('N01');
    if(this.attending===id)this.face(id,this.observer?'down':'player');
    this.syncHold();
  }
  /** Hold a resident still for a reason: an open talk or the order mode
   * aimed at them. Released by closing that talk or order. */
  holdFor(id:string,reason:HoldReason){
    this.actorCell(id);
    if(id===this.playerId&&!this.observer)return;
    this.focus.hold(id,reason,this.focusMs);
    this.face(id,this.observer?'down':'player');
    this.syncHold();
  }
  /** Closing the card: selection and following end, and a brief alert
   * hold with them. A talk or order hold ends with that talk or order. */
  closeCard(){this.focus.closeCard();this.syncHold();}
  /** Let go of a hold; with a reason, only that reason lets go. */
  releaseHold(reason?:HoldReason){this.focus.release(reason);this.syncHold();}
  private syncHold(){this.sim.held.clear();const held=this.attending;if(held)this.sim.held.add(held);}
  /** One important talk, by its event and the condition that raised it: the same
   * talk seen again stays seen, a different important talk still alerts. */
  private talkMark(page:{eventId?:string;condition?:unknown}){
    const text=page.eventId+'|'+JSON.stringify(page.condition??null);let hash=0;
    for(let i=0;i<text.length;i++)hash=(hash*31+text.charCodeAt(i))>>>0;
    return page.eventId+':'+hash.toString(36);
  }
  /** Talking clears the red dot of that talk only. Requests and sadness keep
   * their own alert until they are dealt with, so nothing new is hidden. */
  private seeImportantTalk(id:string){
    const def=this.map.entities.find(e=>e.id===id),page=def&&activePage(def,this.pageValues());
    if(!page?.important||!page.eventId||page.trigger!=='interact')return;
    const seen=(this.sim.statesOf(id)?.t_seen??'').split(',').filter(Boolean),mark=this.talkMark(page);
    if(!seen.includes(mark))this.sim.setState(id,'t_seen',[...seen,mark].slice(-20).join(','));
  }
  /** The arrival greeting still waiting: a resident never talked to, with one authored. */
  private greeting(id:string):string|undefined{
    const eventId=this.project.settings?.start?.greeting?.[this.modelOf(id)?.id??id],s=this.sim.statesOf(id);
    return eventId&&s&&s.g_seen!==eventId&&!s.k_talks&&!s.c_seen?eventId:undefined;}
  /** The dialogue a character offers when asked from a distance. */
  talkTo(id:string):{eventId:string;owner:string;important?:boolean}|undefined{
    const greet=this.greeting(id);if(greet)return {eventId:greet,owner:id,important:true};
    const def=this.map.entities.find(e=>e.id===id),page=def&&activePage(def,this.pageValues());
    if(!page?.eventId||page.trigger!=='interact')return undefined;
    const seen=(this.sim.statesOf(id)?.t_seen??'').split(',').includes(this.talkMark(page));
    return {eventId:page.eventId,owner:id,...(page.important&&!seen?{important:true}:{})};
  }
  /** Up at night for want of somewhere to sleep. */
  sleepless(id:string){return !!this.daily?.view(id)?.awake;}
  /** Everything that could honestly be said about what a character is doing
   * right now, each with its priority (docs/ACTIVITY_LABEL.md). New systems
   * offer a candidate here instead of fighting over the one shown line. */
  activityCandidates(id:string):ActivityCandidate[]{
    const P=ACTIVITY_PRIORITY,out:ActivityCandidate[]=[];
    const me=this.sim.entities.find(e=>e.id===id);
    const sim=this.sim.activity(id),day=this.daily?.view(id);
    if(sim.label){
      const urgent=/Pedindo comida|Exausto/.test(sim.label),errand=/ferramenta|ingredientes|Mochila cheia|Sem caminho/.test(sim.label);
      out.push({id:'sim:'+sim.label,label:sim.label==='indo'?'Indo a algum lugar':sim.label,
        priority:urgent?P.urgent:errand?P.errand:P.order});
    }
    const gathering=this.gatherings?.next;
    if(gathering&&this.gatherings!.attending(id,this.now())){
      const name=this.gatherings!.rules.places.find(p=>p.id===gathering.place)?.kinds.find(k=>k.id===gathering.kind)?.name;
      if(name)out.push({id:'gathering:'+gathering.kind,label:name,priority:P.social});
    }
    if(day?.label){
      // Talking and scenes name the other one when they are right there;
      // a pair that fell out today reads as falling out, not chatting.
      const other=me&&this.sim.entities.find(e=>e.id!==id&&Math.abs(e.x-me.x)+Math.abs(e.y-me.y)<=2);
      const otherName=other?(this.names[other.id]??this.map.entities.find(e=>e.id===other.id)?.name??other.id):undefined;
      const sore=other&&this.friends[this.pairKey(id,other.id)]?.fight===this.changes.day;
      const social=/Conversando|Indo conversar|Esperando para conversar/.test(day.label);
      out.push({id:'daily:'+day.label,label:sore&&otherName?'De mal com '+otherName
        :social&&otherName&&day.label==='Conversando'?'Conversando com '+otherName:day.label,
        priority:day.awake?P.urgent:social||sore?P.social:P.routine});
    }
    if(this.waste.bags[id])out.push({id:'waste',label:this.waste.routes[id]?'Levando o saco à reciclagem':'Com um saco de lixo cheio',priority:P.errand});
    // Sighting and ambience only speak when nothing stronger is going on:
    // they replace 'Anda ao acaso', never the routine or an order.
    if(me&&!out.some(c=>c.priority>=ACTIVITY_PRIORITY.errand)){
      // A small animal close by, from the same deterministic wildlife the
      // screen draws: a butterfly or a bird they can actually see.
      const kinds=this.project.settings?.wildlife;
      if(kinds?.length){
        const critters=this.wildlife.list(kinds,{map:this.map,view:{x:me.x-4,y:me.y-4,w:9,h:9},
          time:this.runTick*TICK_MS/1000,dark:this.dark(this.hour),raining:this.weather!=='clear',
          actors:this.sim.entities});
        const near=critters.filter(c=>Math.hypot(c.x-me.x-.5,c.y-me.y-.5)<=3.5)
          .sort((a,b)=>Math.hypot(a.x-me.x,b.y-me.y)-Math.hypot(b.x-me.x,b.y-me.y))[0];
        const kind=near&&kinds.find(k=>k.id===near.kind);
        if(kind)out.push({id:'sighting:'+kind.id,label:sightingLabel(kind),priority:P.sighting});
      }
      // The place itself: sea, flowers, shade, fire, rain, stars.
      const map=this.map,props=(map.packProps??[]).filter(q=>Math.max(Math.abs(q.x-me.x),Math.abs(q.y-me.y))<=2);
      const has=(words:string[])=>props.some(q=>words.some(w=>q.prop.includes(w)));
      let nearWater=false;
      for(let y=me.y-2;y<=me.y+2&&!nearWater;y++)for(let x=me.x-2;x<=me.x+2;x++)
        if(x>=0&&y>=0&&x<map.width&&y<map.height&&isWater(map,{x,y})){nearWater=true;break;}
      const ambience=ambienceLabel(id,this.runTick,{hour:this.hour,weather:this.weather,dark:this.dark(this.hour),
        nearWater,nearFlowers:has(['flor','flower']),nearTree:has(['arvore','tree','pinheiro','palmeira']),
        nearFire:has(['fogueira','campfire'])||(map.objects??[]).some(o=>o.type==='campfire'&&Math.max(Math.abs(o.x-me.x),Math.abs(o.y-me.y))<=2),
        heat:this.heatwave});
      if(ambience)out.push({id:'ambience:'+ambience,label:ambience,priority:P.ambience});
    }
    const b=this.behaviorOf(id,this.map.entities.find(e=>e.id===id),this.pageValues());
    out.push({id:'idle:'+(b?.type??'fixed'),label:behaviorNames[b?.type??'fixed'],priority:P.idle});
    return out;
  }
  /** Short description of what a character is doing: the strongest candidate,
   * held steady for a few seconds so it does not flicker (activity-label.ts). */
  activityOf(id:string):string{
    let cached=this.activityCache.get(id);
    if(cached?.tick!==this.runTick)this.activityCache.set(id,cached={tick:this.runTick,list:this.activityCandidates(id)});
    return this.activityLabels.label(id,cached.list,this.runTick);
  }
  /** Structured log of this play session, for AI/gameplay review (docs/RUN_LOG.md). */
  runLog(){return this.run;}
  private metricsStamp(){return this.metrics.stamp(this.day,this.hour);}
  /** Compact local playtest metrics (P127, docs/RUN_LOG.md): active time, time to each
   *  milestone, calendar-only waiting, gaps between relevant discoveries/unlocks, time
   *  without a new objective, resident arrivals and experience per activity. Read-only. */
  progressionMetrics(){
    const names=Object.fromEntries((this.milestoneRules?.list??[]).map((m,i)=>[String(i+1),m.name]));
    return {...this.metrics.summary(this.metricsStamp(),names),
      sessionActiveMs:this.metrics.activeMs-this.sessionStartActiveMs,
      experience:this.experience()??null};
  }
  recordPlayerAction(kind:string,label?:string,data?:Record<string,unknown>){
    const p=this.position;
    this.run.record({day:this.day,hour:this.hour,tick:this.runTick,actor:'player',who:this.playerId,kind:'player.'+kind,...(label?{label}:{}),mapId:this.mapId,x:p.x,y:p.y,...(data?{data}:{})});
  }
  private logActivities(){
    for(const c of this.characters()){
      if(c.id===this.playerId&&!this.observer)continue;
      this.run.activity({day:this.day,hour:this.hour,tick:this.runTick,actor:'resident',who:c.id,name:c.name,label:c.label||this.activityOf(c.id),mapId:this.mapId,x:c.x,y:c.y});
    }
  }
  tick():GameEvent[]{
    this.metrics.advanceTick(TICK_MS);
    this.orchard.tick();this.orchard.sync([this.map]);this.supplyFruit();
    this.visiting();this.idle();this.focusMs+=TICK_MS;this.syncHold();this.farmTick();
    const before=this.position;this.refreshHeat();const events:GameEvent[]=[...this.sim.tick()];
    this.advancePlacements(events);
    this.orchard.sync([this.map]);
    if(this.finished){this.finished=false;this.remap();}
    this.takeUsed(events);
    this.recycle(events);
    this.liveNature(events);
    this.beat++;
    this.taskTick(events);
    this.discover(events);this.collectFinds(events);this.firstStepsTick(events);
    this.achieve(events);
    this.taste(events);this.learn(events);
    /* DEV frozen clock: residents keep living, only the hour stands still. */
    if(!this.devClockFrozen){
      if(this.clock?.enabled)this.clock.hour=advanceHour(this.clock.hour,TICK_MS,this.clock.dayLengthMs);
      else if(!this.clock)this.routineHour=advanceHour(this.routineHour,TICK_MS,(this.project.routine??defaultRoutine).dayLengthMs);
    }
    const hour=this.hour;
    if(hour<this.lastHour){this.changes.day++;this.renew();this.allowances();}
    const rules=this.project.settings?.lightning,sky=this.project.settings?.sky?.weather;
    if(rules&&sky)stormTick(this.storm,this.weather==='storm',this.day*Math.ceil(24/weatherPeriodHours(sky))+Math.floor(hour/weatherPeriodHours(sky)),this.project.id,rules.chance);
    if(this.dark(hour)!==this.dark(this.lastHour))this.nightfall(this.dark(hour));
    this.tidefall();
    this.lastHour=hour;
    for(const t of [...this.changes.timers]){
      if((t.remaining-=TICK_MS)>0)continue;
      events.push({type:'event.trigger',eventId:t.eventId,owner:'timer-'+t.id,trigger:'timer'});
      if(t.every)t.remaining=t.every;else this.stopTimer(t.id);
    }
    for(const e of events)if(e.type==='order.done'&&this.daily){
      const o=this.sim.ordersView.find(o=>o.seq===e.seq),id=o?.assignee??o?.input.agentId;
      if(o&&!o.auto&&id&&o.input.kind!=='move')this.daily.finished(id,this.map.entities.find(x=>x.id===id)?.model??id);
    }
    if(this.bottle.map&&this.builtOver(this.bottle.map))this.unearth();
    this.routines();
    if(this.gatherings)for(const id of this.gatherings.tick(this.gatheringHost()))this.daily?.aside(id);
    this.behave();
    this.liveDaily();
    this.heldLampTalk();
    this.wasteTick(events);
    const after=this.position;
    if(key(before)!==key(after)){
      const link=this.map.links?.find(l=>key(l)===key(after));
      if(link)events.push(...this.travel(link.toScene,{x:link.toX,y:link.toY}));
    }
    this.runTick++;
    for(const e of events)this.run.record({day:this.day,hour:this.hour,tick:this.runTick,actor:'world',kind:'game.'+e.type,mapId:this.mapId,data:e as unknown as Record<string,unknown>});
    this.logActivities();
    return events;
  }
  /** One line per held-lantern fault, from whoever is holding it, in a head
   *  balloon. Never over another balloon or a gathering, and it stops no
   *  order: if the moment is busy the line waits while the fault lasts. */
  private heldLampTalk(){
    if(!this.daily)return;
    for(const c of this.characters()){
      const held=c.heldLight;
      if(!held?.fault||!held.say||this.heldLampSaid.has(held.fault))continue;
      if(c.balloon||this.gatherings?.attending(c.id,this.now()))continue;
      this.heldLampSaid.add(held.fault);
      if(this.heldLampSaid.size>64)this.heldLampSaid=new Set([...this.heldLampSaid].slice(-64));
      this.daily.express(c.id,held.say);
    }
  }
  private dark(hour:number){return isNight(hour,this.project.settings?.sky);}
  get fullMoon(){return this.devOverrides.moon??fullMoon(this.changes.day);}
  /** Tide by the game clock (0 low at midday, 1 high at night): the sea draws back and returns slowly. */
  get tide(){return this.devOverrides.tide??tideAtHour(this.hour);}
  /** DEV rainbow override; undefined lets the after-rain draw decide. */
  get devRainbow(){return this.devOverrides.rainbow;}
  /** A rare clear night of falling stars (chuva de estrelas); only once the island has enough residents. */
  get meteorShower(){
    const over=this.devOverrides.meteors;
    if(over!==undefined)return over&&this.dark(this.hour);
    const rules=this.project.settings?.sky?.weather?.meteors;
    if(rules===false||this.weather!=='clear'||this.cloudy)return false;
    const residents=this.characters().filter(c=>c.id!==this.playerId).length;
    return meteorShowerDay(this.project.id,this.day,residents,rules)&&this.dark(this.hour);
  }
  /** Night pieces appear when it gets dark and the ones left are washed away at dawn.
   * Everything else that was dropped stays in the save until someone takes it. */
  private nightfall(night:boolean){
    if(!night)this.bottleDawn();
    const rules=this.project.settings?.renewal?.night;if(!rules)return;
    let changed=false;
    for(const raw of this.allMaps()){
      if(!night){
        const crabbed=new Set(rules.filter(r=>r.crab).map(r=>r.prop));
        if(raw.id===this.mapId)for(const p of this.changes.maps[raw.id]?.addedProps??[])if(p.id.startsWith('night-')&&crabbed.has(p.pack+':'+p.prop))this.buried.push({x:p.x,y:p.y,ref:p.pack+':'+p.prop});
        const c=this.changes.maps[raw.id],left=c?.addedProps?.filter(p=>!p.id.startsWith('night-'));
        if(c?.addedProps&&left!.length!==c.addedProps.length){c.addedProps=left;c.removed=c.removed.filter(id=>!id.startsWith('tag-p-night-'));changed=true;}
        continue;
      }
      const map=this.changed(raw),width=map.width,used=new Set<number>(),index=(p:Point)=>p.y*width+p.x;
      for(const p of [...map.packProps??[],...map.objects??[],...map.entities,...this.planted.filter(p=>p.mapId===raw.id),...(raw.id===this.mapId?this.sim.entities:[])])used.add(index(p));
      for(const b of this.builds)if(b.mapId===raw.id)for(const cell of areaCells(this.areaOf(b)))used.add(index(cell));
      for(const cell of Object.keys(this.painted[raw.id]??{}))used.add(Number(cell));
      const walls=this.walls(map);
      for(const [n,rule] of rules.entries()){
        const [pack,prop]=rule.prop.split(':'),bright=this.fullMoon?rule.fullMoon??1:1;
        const lying=(map.packProps??[]).filter(p=>p.pack===pack&&p.prop===prop).length,count=Math.min(rule.perNight*bright,rule.max*bright-lying);
        if(count<=0)continue;
        const free:number[]=[];for(let i=0;i<width*map.height;i++)if(lies(rule.on,map.materials?.[i])&&!map.overlays?.[i]&&!used.has(i)&&walls.mask(i%width,Math.floor(i/width))===0)free.push(i);
        // Coins and shells are only left where the fog has opened, so they can be reached.
        const fogs=rule.money?this.fogClosed(raw.id).map(f=>fogGrid(f,width,map.height)):[];
        const open=fogs.length?free.filter(i=>!fogs.some(f=>inFog(f,i%width,Math.floor(i/width)))):free;
        const seed=this.project.id+':'+raw.id+':night:'+this.changes.day+':'+n,cells=pickCells(seed,open,count);if(!cells.length)continue;
        const into=this.changes.maps[raw.id]??={off:[],removed:[],added:[],at:{}};
        cells.forEach((i,k)=>{used.add(i);(into.addedProps??=[]).push({id:'night-'+this.changes.day+'-'+n+'-'+k,pack,prop,x:i%width,y:Math.floor(i/width)});});
        changed=true;
      }
    }
    if(changed)this.remap();
  }
  /** Low-tide beach finds: salt, shells and corals appear on the exposed wet sand (close to the
   *  water) and are washed away when the tide rises. Same idea as the night pieces, for the day. */
  private tidefall(){
    const rules=this.project.settings?.renewal?.tide;if(!rules)return;
    const low=this.tide<=.05;if(this.tideLow===low)return;this.tideLow=low;
    const c=this.changesOf(this.mapId);
    if(!low){
      const left=c.addedProps?.filter(p=>!p.id.startsWith('tide-'));
      if(c.addedProps&&left&&left.length!==c.addedProps.length){c.addedProps=left;c.removed=c.removed.filter(id=>!id.startsWith('tag-p-tide-'));this.remap();}
      return;
    }
    const map=this.map,width=map.width,used=new Set<number>(),index=(p:Point)=>p.y*width+p.x;
    for(const p of [...map.packProps??[],...map.objects??[],...map.entities,...this.planted.filter(p=>p.mapId===this.mapId),...this.sim.entities])used.add(index(p));
    for(const b of this.builds)if(b.mapId===this.mapId)for(const cell of areaCells(this.areaOf(b)))used.add(index(cell));
    for(const cell of Object.keys(this.painted[this.mapId]??{}))used.add(Number(cell));
    const walls=this.walls(map),grid=map.materials??[],blocked=new Set((this.project.packs??[]).flatMap(p=>p.materials.filter(m=>m.blocked).map(m=>p.id+':'+m.id)));
    const {sea}=waterDistances(grid,width,map.height,ref=>blocked.has(ref)?'sea':undefined);
    let changed=false;
    for(const [n,rule] of rules.entries()){
      const [pack,prop]=rule.prop.split(':');
      const lying=(map.packProps??[]).filter(p=>p.pack===pack&&p.prop===prop).length,count=Math.min(rule.perTide,rule.max-lying);
      if(count<=0)continue;
      const free:number[]=[];
      for(let i=0;i<width*map.height;i++)if(lies(rule.on,grid[i])&&sea[i]<=3&&!map.overlays?.[i]&&!used.has(i)&&walls.mask(i%width,Math.floor(i/width))===0)free.push(i);
      const cells=pickCells(this.project.id+':'+this.mapId+':tide:'+this.changes.day+':'+n,free,count);if(!cells.length)continue;
      cells.forEach((i,k)=>{used.add(i);(c.addedProps??=[]).push({id:'tide-'+this.changes.day+'-'+n+'-'+k,pack,prop,x:i%width,y:Math.floor(i/width)});});
      changed=true;
    }
    if(changed)this.remap();
  }
  private buried:{x:number;y:number;ref:string}[]=[];
  /** Pieces that crabs have just taken at dawn, for the view to show once. */
  takeBuried(){return this.buried.splice(0);}
  private falls:{kind:'fruit'|'nest';x0:number;y0:number;x1:number;y1:number;ref?:string;item?:string}[]=[];
  /** Things that just fell, for the view to show once: fruit off a shaken tree, a nest off a felled one.
   *  Presentation only: nothing here is saved, and no rule reads it (visual plan, Fase F). */
  takeFalls(){return this.falls.splice(0);}
  private noteFall(fall:{kind:'fruit'|'nest';x0:number;y0:number;x1:number;y1:number;ref?:string;item?:string}){
    if(this.falls.length<64)this.falls.push(fall);
  }
  /** The money lying on a cell goes to the player; false when there is none there. */
  pickMoney(at:Point):boolean{
    const rules=this.project.settings?.renewal?.night,c=this.changes.maps[this.mapId],store=this.store;
    if(!rules||!c?.addedProps||!store)return false;
    for(const p of c.addedProps){
      const money=p.x===at.x&&p.y===at.y&&p.id.startsWith('night-')?rules.find(r=>r.prop===p.pack+':'+p.prop)?.money:undefined;
      if(!money)continue;
      c.addedProps=c.addedProps.filter(x=>x!==p);store.money[money.currency]=(store.money[money.currency]??0)+money.amount;this.found(natureKey(p.pack,p.prop));this.remap();return true;
    }
    return false;
  }
  // ---- The bottle from the sea and the map inside it
  private bottle:BottleState=noBottle();
  private bottleNews:BottleNews[]=[];
  /** What happened with the bottle since the view last asked. */
  takeBottleNews(){return this.bottleNews.splice(0);}
  /** Where the bottle lies and where the pending chest is, for the view. */
  get bottleState():Readonly<BottleState>{return this.bottle;}
  /** Cells of a map where something can be left: open, out of the fog and with nothing on them. */
  private freeGround(mapId:string,on:readonly string[]){
    const raw=this.allMaps().find(m=>m.id===mapId)!,map=this.changed(raw),width=map.width,used=new Set<number>(),index=(p:Point)=>p.y*width+p.x;
    for(const p of [...map.packProps??[],...map.objects??[],...map.entities,...this.planted.filter(p=>p.mapId===mapId),...(mapId===this.mapId?this.sim.entities:[])])used.add(index(p));
    for(const b of this.builds)if(b.mapId===mapId)for(const cell of areaCells(this.areaOf(b)))used.add(index(cell));
    for(const cell of Object.keys(this.painted[mapId]??{}))used.add(Number(cell));
    const walls=this.walls(map),fogs=this.fogClosed(mapId).map(f=>fogGrid(f,width,map.height)),free:number[]=[];
    for(let i=0;i<width*map.height;i++){const x=i%width,y=Math.floor(i/width);
      if(lies(on,map.materials?.[i])&&!map.overlays?.[i]&&!used.has(i)&&walls.mask(x,y)===0&&!fogs.some(f=>inFog(f,x,y)))free.push(i);}
    return {free,width};
  }
  /** At dawn: crabs take the bottle nobody fetched, or the next one arrives. */
  private bottleDawn(){
    const rules=this.project.settings?.bottles;if(!rules)return;
    const [pack,prop]=rules.prop.split(':'),lying=this.bottle.at;
    if(lying){
      this.liftBottle(lying);
      if(lying.mapId===this.mapId)this.buried.push({x:lying.x,y:lying.y,ref:rules.prop});
      return;
    }
    if(!bottleDue(rules,this.bottle,this.changes.day))return;
    const mapId=this.project.scene.id,{free,width}=this.freeGround(mapId,rules.on),[cell]=pickCells(this.project.id+':bottle:'+this.changes.day,free,1);
    if(cell===undefined)return;
    const at={mapId,x:cell%width,y:Math.floor(cell/width)};
    (this.changesOf(mapId).addedProps??=[]).push({id:'bottle-'+this.changes.day,pack,prop,x:at.x,y:at.y});
    this.bottle.at=at;this.bottle.day=this.changes.day;this.remap();
    this.bottleNews.push({type:'arrived',first:!this.bottle.count});
  }
  private liftBottle(at:{mapId:string;x:number;y:number}){
    const c=this.changesOf(at.mapId);c.addedProps=(c.addedProps??[]).filter(p=>!p.id.startsWith('bottle-'));this.bottle.at=undefined;this.remap();
  }
  /** Opens the bottle lying on this cell; undefined when there is none there. */
  openBottle(cell:Point):Opened|undefined{
    const rules=this.project.settings?.bottles,at=this.bottle.at;
    if(!rules||!at||at.mapId!==this.mapId||at.x!==cell.x||at.y!==cell.y)return;
    this.liftBottle(at);
    const n=this.bottle.count,seed=this.project.id+':bottle:'+this.changes.day+':'+n;
    const note=n?this.newcomerNote(seed):undefined;
    if(note){this.bottle.count++;return {type:'letter',text:note};}
    if(!n||happens(seed,rules.mapChance)||!rules.letters.length){
      const {free,width}=this.freeGround(at.mapId,rules.chest.on),start=this.project.scene.entities.find(e=>e.id===this.playerId)??at;
      // The first chest is by the camp: a chest nobody can miss.
      const near=free.filter(i=>Math.max(Math.abs(i%width-start.x),Math.abs(Math.floor(i/width)-start.y))<=rules.chest.near);
      const [spot]=pickCells(seed+':chest',!n&&near.length?near:free,1);
      if(spot!==undefined){this.bottle.count++;this.bottle.map={mapId:at.mapId,x:spot%width,y:Math.floor(spot/width)};return {type:'map'};}
    }
    const letter=nextLetter(rules,this.bottle);this.bottle.count++;
    if(!letter)return {type:'letter',text:'O papel está em branco.'};
    if(!this.bottle.read.includes(letter.id))this.bottle.read.push(letter.id);
    const recipe=letter.recipe&&this.learnRecipe(letter.recipe)?letter.recipe:undefined;
    return {type:'letter',text:letter.text,...(recipe?{recipe}:{})};
  }
  /** A note from someone who has not arrived yet; they come by boat the next day. Only when a
   *  newcomer could be received, and once for each. */
  private newcomerNote(seed:string):string|undefined{
    const rules=this.project.settings?.bottles?.newcomers,visitors=this.project.settings?.visitors;
    if(!rules||!visitors||this.visits.now||this.visits.promised||!happens(seed+':newcomer',rules.chance)||!this.welcomes(visitors))return;
    const model=(who:string)=>this.definition(who)?.model??who;
    const waiting=this.away.filter(who=>rules.messages[model(who)]&&!this.bottle.read.includes('de:'+who));
    const [i]=pickCells(seed+':who',waiting.map((_,i)=>i),1);if(i===undefined)return;
    const who=waiting[i];this.bottle.read.push('de:'+who);
    this.visits.promised=who;this.visits.next=this.day+1;
    return rules.messages[model(who)]+' — '+(this.names[who]??this.definition(who)?.name??who);
  }
  /** Records a recipe hint learnt from a letter, gift or shop. It does not unlock
   * the recipe in the book or the pot: only making it once does that. */
  learnRecipe(id:string){
    const recipe=this.rules.pot?.recipes.find(r=>r.id===id),done=this.progress.done;
    if(!recipe||done['prato:'+id]||done['receita:'+id])return false;
    done['receita:'+id]=1;return true;
  }
  /** A resident who loved a present gives one of their own favourite recipes in return. */
  private sharesRecipe(id:string){
    const model=this.map.entities.find(e=>e.id===id)?.model??id;
    return this.rules.pot?.recipes.find(r=>r.favoriteOf?.includes(model)&&this.learnRecipe(r.id));
  }
  /** Digging on the marked spot, or next to it. */
  dig(cell:Point):Dug|undefined{
    const map=this.bottle.map;
    if(!map||map.mapId!==this.mapId||Math.max(Math.abs(map.x-cell.x),Math.abs(map.y-cell.y))>1)return;
    const prize=this.takeChest();return prize?{type:'prize',prize}:{type:'full'};
  }
  private mapBlocked(){
    if(!this.project.settings?.bottles)return 'Não há mapas aqui';
    return this.bottle.map?'Já há um baú esperando':this.bottle.at?'Abra antes a garrafa que está na praia':undefined;
  }
  /** The bought map: a chest of its own, somewhere open on the main map. */
  private buryChest(){
    const rules=this.project.settings!.bottles!,mapId=this.project.scene.id,{free,width}=this.freeGround(mapId,rules.chest.on);
    const [cell]=pickCells(this.project.id+':bought:'+this.changes.day,free,1);if(cell===undefined)throw Error('Não há onde enterrar um baú agora.');
    this.bottle.map={mapId,x:cell%width,y:Math.floor(cell/width),bought:true};
  }
  private builtOver(map:{mapId:string;x:number;y:number}){
    return this.builds.some(b=>b.mapId===map.mapId&&areaCells(this.areaOf(b)).some(c=>c.x===map.x&&c.y===map.y));
  }
  /** Building over the spot brings the chest up by itself. */
  private unearth(){
    if(this.bottle.map?.open)return;
    const prize=this.takeChest();if(prize)this.bottleNews.push({type:'unearthed',prize});
  }
  /** The chest's contents go to the player; with no room for them it stays dug up, waiting. */
  private takeChest():Prize|undefined{
    const rules=this.project.settings?.bottles,map=this.bottle.map,store=this.store;if(!rules||!map||!store)return;
    const seed=this.project.id+':chest:'+(map.bought?map.x+','+map.y:this.bottle.count),items:Record<string,number>={},chest=map.bought&&rules.bought||{...rules.chest,pick:1};
    for(const i of pickCells(seed,chest.rare.map((_,i)=>i),Math.min(chest.pick,chest.rare.length)))items[chest.rare[i]]=1;
    if(chest.exclusive&&happens(seed+':exclusive',chest.exclusive.chance))items[chest.exclusive.item]=(items[chest.exclusive.item]??0)+1;
    const bag=store.inventory,fresh=Object.keys(items).filter(i=>!bag[i]).length;
    if(fresh&&Object.keys(bag).length+fresh>this.inventorySlots()){map.open=true;return;}
    for(const [item,n] of Object.entries(items))bag[item]=(bag[item]??0)+n;
    for(const m of chest.money)store.money[m.currency]=(store.money[m.currency]??0)+m.amount;
    this.bottle.map=undefined;
    return {money:chest.money.map(m=>({...m})),items};
  }
  /** What the map shows around the pending chest; undefined from another map. */
  bottlePicture(){
    const spot=this.bottle.map;if(!spot||spot.mapId!==this.mapId)return;
    const map=this.map,width=12,height=8,shift=(n:number,by:number)=>pickCells(this.project.id+':picture:'+this.bottle.count+':'+by,Array.from({length:by},(_,i)=>i),1)[0]+n;
    const left=Math.max(0,Math.min(map.width-width,spot.x-shift(2,width-4))),top=Math.max(0,Math.min(map.height-height,spot.y-shift(2,height-4)));
    const cells:('agua'|'terra'|'grama'|'grama-alta'|'areia'|'madeira')[]=[];
    for(let y=top;y<top+height;y++)for(let x=left;x<left+width;x++){const kind=this.surfaceAt({x,y});cells.push(kind!=='madeira'&&/:(agua|rio|mar|lago|water)/.test(map.materials?.[y*map.width+x]??'')?'agua':kind);}
    const props=(map.packProps??[]).filter(p=>p.x>=left&&p.x<left+width&&p.y>=top&&p.y<top+height&&!p.id.startsWith('night-')&&!p.id.startsWith('bottle-')&&!p.id.startsWith('drop-'))
      .sort((a,b)=>a.y-b.y).map(p=>({ref:p.pack+':'+p.prop,x:p.x-left,y:p.y-top}));
    return {left,top,width,height,cells,props,mark:{x:spot.x-left,y:spot.y-top}};
  }
  /** Cells that shine in the dark on the current map. */
  glows():{x:number;y:number;color:string;sparkle?:boolean}[]{
    const rules=this.project.settings?.renewal?.night?.filter(r=>r.glow||r.money);if(!rules?.length||!this.dark(this.hour))return [];
    const by=new Map(rules.map(r=>[r.prop,r]));
    return (this.map.packProps??[]).flatMap(p=>{const r=by.get(p.pack+':'+p.prop);return r?[{x:p.x,y:p.y,color:r.glow??'#ffe9a8',...(r.money?{sparkle:true}:{})}]:[];});
  }
  // ---- Construction
  blueprint(id:string):Building|undefined{return this.project.economy?.buildings?.find(b=>b.id===id);}
  /** Turns one builder needs: the building's game hours at this game's day length. */
  private buildTurns(def:Building){const day=this.clock?.dayLengthMs??(this.project.routine??defaultRoutine).dayLengthMs;return Math.max(1,Math.round(def.hours/24*day/TICK_MS));}
  /** A new day: scenery taken long enough ago grows back and new pieces turn up. Never where
   * something was built, paved, planted or left standing. With `initial`, only the starter
   * scatter of a new game: each drop rule seeds up to its `initial` lying around. */
  private renew(initial=false){
    const rules=this.project.settings?.renewal;if(!rules)return;
    let changed=false;
    for(const raw of this.allMaps()){
      const c=this.changes.maps[raw.id],map=this.changed(raw),width=map.width;
      // `used` is taken for good; `loose` holds stumps and young trees, which only building removes.
      const used=new Set<number>(),loose=new Set<number>(),index=(p:Point)=>p.y*width+p.x;
      const mark=(p:Point,set=used)=>{if(validPoint(p,width,map.height))set.add(index(p));};
      const giving=new Set<string>();
      for(const p of map.packProps??[])if(yields(rules,p)){giving.add(p.id);giving.add('tag-p-'+p.id);mark(p,loose);}else mark(p);
      for(const p of [...map.objects??[],...map.entities,...this.planted.filter(p=>p.mapId===raw.id),...(raw.id===this.mapId?this.sim.entities:[])])if(!giving.has(p.id))mark(p);
      for(const b of this.builds)if(b.mapId===raw.id)for(const cell of areaCells(this.areaOf(b)))mark(cell);
      for(const cell of Object.keys(this.painted[raw.id]??{}))used.add(Number(cell));
      const walls=this.walls(map),open=(i:number)=>!used.has(i)&&walls.mask(i%width,Math.floor(i/width))===0,empty=(i:number)=>open(i)&&!loose.has(i);
      if(!initial&&this.regrowTrees(raw.id,map,open,empty,used))changed=true;
      if(!initial&&this.sprout(raw,map,empty,used))changed=true;
      for(const rule of initial?[]:rules.regrow??[])for(const p of raw.packProps??[]){
        const id='tag-p-'+p.id,key=raw.id+'|'+p.id;
        if(!rule.props.includes(p.pack+':'+p.prop)||!c?.removed.includes(id))continue;
        const since=this.taken[key]??=this.changes.day;
        if(this.changes.day-since+1<rule.days||!empty(p.y*width+p.x))continue;
        c.removed=c.removed.filter(x=>x!==id);delete this.taken[key];used.add(p.y*width+p.x);changed=true;
      }
      const addedNow=new Map<string,number>();
      for(const [n,rule] of (rules.drops??[]).entries()){
        const [pack,prop]=rule.prop.split(':');
        // Count again with what this same pass already laid: two rules for one prop share the max.
        const lying=(map.packProps??[]).filter(p=>p.pack===pack&&p.prop===prop).length+(addedNow.get(rule.prop)??0);
        // The guaranteed floor (and the starter scatter) ignore chance, months, stock and perDay:
        // raw material for the first tools must always come back. Above the floor, the slow
        // trickle applies, and plenty already kept slows it further.
        const need=initial?(rule.initial??0)-lying:(rule.floor??0)-lying;
        let count=Math.min(rule.max-lying,Math.max(0,need));
        if(!initial&&count<Math.min(rule.perDay,rule.max-lying)){
          const full=Math.min(rule.perDay,rule.max-lying);
          const plenty=rule.less?Math.max(0,((this.store?.inventory[rule.less.item]??0)+(this.store?.warehouse[rule.less.item]??0))/rule.less.at):0;
          const trickle=rule.less?Math.ceil(full*Math.max(0,1-plenty)):full;
          const month=this.date?.month;
          if(happens(this.project.id+':'+raw.id+':'+this.changes.day+':'+n,rule.chance)&&!(rule.months&&month&&!rule.months.includes(month)))
            count=Math.max(count,trickle);
        }
        if(count<=0)continue;
        const beside=rule.near&&cellsNear((map.packProps??[]).filter(p=>rule.near!.props.includes(p.pack+':'+p.prop)),rule.near.radius,width,map.height);
        // Never under closed fog: a piece nobody can reach must not count toward the floor.
        const fogs=this.fogClosed(raw.id).map(f=>fogGrid(f,width,map.height));
        const free:number[]=[];for(let i=0;i<width*map.height;i++)if((!beside||beside.has(i))&&lies(rule.on,map.materials?.[i])&&!map.overlays?.[i]&&empty(i)&&!fogs.some(f=>inFog(f,i%width,Math.floor(i/width))))free.push(i);
        const cells=pickSpreadCells(this.project.id+':'+raw.id+':'+(initial?'start':this.changes.day)+':'+n,free,count,width);if(!cells.length)continue;
        const into=this.changes.maps[raw.id]??={off:[],removed:[],added:[],at:{}};into.addedProps??=[];
        cells.forEach((i,k)=>{used.add(i);into.addedProps!.push({id:'drop-'+(initial?'start':this.changes.day)+'-'+n+'-'+k,pack,prop,x:i%width,y:Math.floor(i/width)});});
        addedNow.set(rule.prop,(addedNow.get(rule.prop)??0)+cells.length);
        changed=true;
      }
    }
    if(changed)this.remap();
  }
  private regrowTrees(mapId:string,map:Scene,open:(i:number)=>boolean,empty:(i:number)=>boolean,used:Set<number>){
    const rules=this.project.settings!.renewal!,width=map.width,day=this.changes.day;
    let changed=false;
    const into=()=>this.changes.maps[mapId]??={off:[],removed:[],added:[],at:{}};
    const drop=(id:string)=>{
      const c=into();
      if(c.addedProps?.some(p=>p.id===id))c.addedProps=c.addedProps.filter(p=>p.id!==id);
      else if(!c.removed.includes('tag-p-'+id))c.removed.push('tag-p-'+id);
    };
    const add=(id:string,ref:string,at:Point)=>{const [pack,prop]=ref.split(':');(into().addedProps??=[]).push({id,pack,prop,x:at.x,y:at.y});used.add(at.y*width+at.x);changed=true;};
    const done=new Set<Felled>();
    for(const [n,f] of this.felled.entries()){
      const rule=rules.trees?.find(t=>t.props.includes(f.prop));if(f.map!==mapId||!rule)continue;
      const stands=(id:string)=>!!map.packProps?.some(p=>p.id===id),id='tree-'+day+'-'+n;
      if(f.young){
        // Built over: the tree tries again later, somewhere else.
        if(!stands(f.young.id)){if(rules.forest){done.add(f);continue;}delete f.young;f.day=day;continue;}
        if(rule.stages&&day-f.young.day<rule.youngDays){
          const steps=[rule.young,...rule.stages],ref=steps[Math.min(steps.length-1,Math.floor((day-f.young.day)*steps.length/rule.youngDays))];
          const added=this.changes.maps[mapId]?.addedProps?.find(p=>p.id===f.young!.id),[pack,prop]=ref.split(':');
          if(added&&(added.pack!==pack||added.prop!==prop)){added.pack=pack;added.prop=prop;changed=true;}
        }
        if(day-f.young.day<rule.youngDays||used.has(f.young.y*width+f.young.x))continue;
        drop(f.young.id);add(id,f.prop,f.young);done.add(f);continue;
      }
      // A forest floor replaces coming back on the spot; stumps from older saves go away.
      if(rules.forest){if(stands(f.stump)){drop(f.stump);changed=true;}done.add(f);continue;}
      if(day-f.day<rule.days)continue;
      const at=f.y*width+f.x;
      if(open(at)){if(stands(f.stump))drop(f.stump);add(id,f.prop,f);done.add(f);continue;}
      // The closest free ground of the same kind, with room to walk around it.
      for(let r=1;r<=8;r++){
        const ring:number[]=[];
        for(let y=f.y-r;y<=f.y+r;y++)for(let x=f.x-r;x<=f.x+r;x++){
          if(Math.max(Math.abs(x-f.x),Math.abs(y-f.y))!==r||x<1||y<1||x>=width-1||y>=map.height-1)continue;
          const i=y*width+x;
          if(map.materials?.[i]===map.materials?.[at]&&!map.overlays?.[i]&&[i,i-1,i+1,i-width,i+width].every(empty))ring.push(i);
        }
        const [spot]=pickCells(this.project.id+':'+mapId+':muda:'+day+':'+n,ring,1);
        if(spot===undefined)continue;
        const young={id:'young-'+day+'-'+n,x:spot%width,y:Math.floor(spot/width),day};
        add(young.id,rule.young,young);f.young=young;break;
      }
    }
    this.felled=this.felled.filter(f=>!done.has(f));
    return changed;
  }
  private sprout(raw:Scene,map:Scene,empty:(i:number)=>boolean,used:Set<number>){
    const rules=this.project.settings!.renewal!,width=map.width,height=map.height,day=this.changes.day;
    const residents=this.population(),ref=(p:{pack:string;prop:string})=>p.pack+':'+p.prop;
    const builds=this.builds.filter(b=>b.mapId===raw.id).map(b=>this.areaOf(b));
    let changed=false;
    for(const [g,group] of (rules.forest??[]).entries()){
      const native=(raw.packProps??[]).filter(p=>group.props.includes(ref(p)));if(!native.length)continue;
      // Read again: saplings that grew this same dawn must count.
      const standing=(this.changed(raw).packProps??[]).filter(p=>group.props.includes(ref(p)));
      const coming=this.felled.filter(f=>f.map===raw.id&&f.young&&group.props.includes(f.prop)).length;
      let need=Math.min(group.base+group.perResident*residents-standing.length-coming,group.perDay*Math.max(1,residents));
      if(need<=0)continue;
      const free=(x:number,y:number)=>{
        const i=y*width+x;
        return x>0&&y>0&&x<width-1&&y<height-1&&!this.onPath({x,y})&&!map.overlays?.[i]&&[i,i-1,i+1,i-width,i+width].every(empty)
          &&!builds.some(a=>x>=a.x-3&&x<a.x+a.w+3&&y>=a.y-3&&y<a.y+a.h+3);
      };
      const seed=this.project.id+':'+raw.id+':broto:'+day+':'+g;
      const plant=(i:number,prop:string)=>{
        const rule=rules.trees?.find(t=>t.props.includes(prop));if(!rule)return;
        const [pack,name]=rule.young.split(':'),young={id:'sprout-'+day+'-'+g+'-'+need,x:i%width,y:Math.floor(i/width),day};
        ((this.changes.maps[raw.id]??={off:[],removed:[],added:[],at:{}}).addedProps??=[]).push({id:young.id,pack,prop:name,x:young.x,y:young.y});
        this.felled.push({map:raw.id,x:young.x,y:young.y,prop,day,stump:'',young});used.add(i);need--;changed=true;
      };
      // Always by where the map itself had one, and of that kind, so each region keeps its own trees
      // even after the whole island is cut. The places left bare come first; what the player planted
      // never spreads.
      const left=new Set(standing.map(p=>p.id)),order=pickCells(seed,native.map((_,i)=>i),native.length).map(i=>native[i]);
      order.sort((a,b)=>Number(left.has(a.id))-Number(left.has(b.id)));
      for(const reach of [4,10])for(const [k,p] of order.entries()){
        if(need<=0)break;
        const ring:number[]=[],ground=map.materials?.[p.y*width+p.x];
        for(let y=p.y-reach;y<=p.y+reach;y++)for(let x=p.x-reach;x<=p.x+reach;x++)if(free(x,y)&&map.materials?.[y*width+x]===ground)ring.push(y*width+x);
        const [spot]=pickCells(seed+':'+reach+':'+k,ring,1);if(spot!==undefined)plant(spot,ref(p));
      }
    }
    return changed;
  }
  /** Removes the stumps and young trees standing where something is about to be built. */
  private giveWay(cells:readonly Point[]){
    const rules=this.project.settings?.renewal;if(!rules?.stumps&&!rules?.trees)return;
    const at=new Set(cells.map(key)),ids=new Set((this.map.packProps??[]).filter(p=>at.has(key(p))&&yields(rules,p)).map(p=>p.id));
    if(!ids.size)return;
    const c=this.changesOf();
    for(const id of ids){
      if(c.addedProps?.some(p=>p.id===id))c.addedProps=c.addedProps.filter(p=>p.id!==id);
      else if(!c.removed.includes('tag-p-'+id))c.removed.push('tag-p-'+id);
    }
  }
  private areaOf(b:Build){const def=this.blueprint(b.building)!;return {x:b.x,y:b.y,w:def.w,h:def.h};}
  private doors(){return this.builds.filter(b=>b.mapId===this.mapId).map(b=>doorOf(this.areaOf(b)));}
  /** Whether someone can still walk to every one of these doors once `closed` cells are solid. */
  private doorsOpen(doors:readonly Point[],closed:readonly Point[]){
    const map=this.map,c=this.walls(map),shut=new Set(closed.map(key));
    const people=new Set(this.sim.entities.map(key));
    return doors.every(door=>{
      if(!validPoint(door,map.width,map.height)||shut.has(key(door))||!c.passable(door))return false;
      if(!people.size)return true;
      const seen=new Set([key(door)]),next:Point[]=[door];
      for(let i=0;i<next.length;i++){
        const at=next[i];if(people.has(key(at)))return true;
        for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
          const to={x:at.x+dx,y:at.y+dy};
          if(!seen.has(key(to))&&!shut.has(key(to))&&c.canStep(at,to)){seen.add(key(to));next.push(to);}
        }
      }
      return false;
    });
  }
  /** Why this building cannot go with its top-left corner here; empty when it can. */
  buildProblem(building:string,at:Point):string{
    const def=this.blueprint(building),map=this.map;if(!def)return 'Construção desconhecida.';
    if(!this.unlockedBuilding(building))return `${def.name}: ${this.lockedFragment('building:'+building,this.milestoneRules?.buildings?.[building])}`;
    if(def.max&&this.builds.filter(b=>b.building===building).length>=def.max)return `Limite de ${def.name}: ${def.max}.`;
    if(def.perResident&&this.builds.filter(b=>b.building===building).length>this.population())return `${def.name}: uma por morador. Espere chegar mais alguém.`;
    const most=this.project.settings?.limits?.buildings;if(most&&this.builds.length>=most)return `Limite de ${most} construções.`;
    if(at.x<0||at.y<0||at.x+def.w>map.width||at.y+def.h>map.height)return 'Fora do mapa.';
    const c=this.walls(map),area={...at,w:def.w,h:def.h},cells=areaCells(solidOf(def,area)),wanted=new Set(cells.map(key));
    // Nothing may stand anywhere under the drawing, but only the base needs clear ground.
    const covered=new Set(areaCells(area).map(key));
    const solid=new Set(map.blocked.map(key));
    if(cells.some(p=>c.mask(p.x,p.y)!==0||c.wading(p.x,p.y)||solid.has(key(p))))return 'Tem um obstáculo aqui.';
    if(cells.some(p=>{const i=p.y*map.width+p.x;return !!(map.overlays?.[i]||map.details?.[i]||map.above?.[i]);}))return 'Limpe a grama alta e o caminho antes.';
    if((map.paths??[]).some(path=>curveSamples(path.points).some(([x,y])=>cells.some(p=>Math.hypot(Math.max(p.x-x,0,x-p.x-1),Math.max(p.y-y,0,y-p.y-1))<path.width/2))))return 'Tem um caminho aqui.';
    if(areaCells(area).some(p=>this.foggy(p.x,p.y)))return 'Tem névoa aqui.';
    const packs=new Map((this.project.packs??[]).map(p=>[p.id,p]));
    const giving=new Set<string>();
    for(const p of map.packProps??[]){
      if(yields(this.project.settings?.renewal,p)){giving.add('tag-p-'+p.id);continue;}
      const art=packs.get(p.pack)?.props.find(d=>d.id===p.prop);
      const covers=art?footprintCells(art,p.x,p.y):[];
      if(covered.has(key(p))||covers.some(q=>covered.has(key(q))))return 'Tem um objeto aqui.';
    }
    if(this.builds.some(b=>b.mapId===map.id&&areaCells(this.areaOf(b)).some(p=>covered.has(key(p)))))return 'Tem uma construção aqui.';
    if([...(map.objects??[]).filter(o=>!giving.has(o.id)),...map.props??[],...map.links??[]].some(p=>covered.has(key(p))))return 'Tem um objeto aqui.';
    if(this.sim.entities.some(e=>wanted.has(key(e))))return 'Tem alguém aqui.';
    const doors=this.doors();
    if(doors.some(d=>covered.has(key(d))))return 'Aqui é a porta de outra construção.';
    const door=doorOf(area);
    if(!this.doorsOpen([door],cells))return 'A porta precisa ficar livre.';
    return this.doorsOpen(doors,cells)?'':'Isso fecharia o caminho até outra porta.';
  }
  placeBuilding(building:string,at:Point):string{
    const problem=this.buildProblem(building,at);if(problem)throw Error(problem);
    const def=this.blueprint(building)!;
    let n=1;while(this.builds.some(b=>b.id==='obra-'+n))n++;
    const id='obra-'+n;
    this.giveWay(areaCells({...at,w:def.w,h:def.h}));
    this.builds.push({id,building,mapId:this.mapId,x:at.x,y:at.y,progress:0,total:this.buildTurns(def)*10,paid:false,done:false});
    this.remap();return id;
  }
  /** Who was asked to build here, first to last: at it now or with it waiting among their tasks. */
  private builderOrders(site:string){
    const asked=Object.entries(this.duties).flatMap(([id,list])=>list.filter(t=>t.kind==='build'&&t.site===site).map(t=>({seq:t.id,id})));
    const direct=this.sim.ordersView.flatMap(o=>(o.status==='queued'||o.status==='active')&&o.input.kind==='build'&&o.input.siteId===site&&!asked.some(a=>a.id===o.input.agentId)?[{seq:o.seq,id:o.input.agentId}]:[]);
    return [...asked,...direct];
  }
  /** Asks one more character to work on a site. */
  assignBuilder(site:string,agentId:string){
    const b=this.builds.find(b=>b.id===site&&b.mapId===this.mapId);if(!b||b.done)throw Error('Essa obra não existe mais.');
    const def=this.blueprint(b.building)!,team=this.builderOrders(site);
    if(team.some(o=>o.id===agentId))return;
    if(team.length>=def.builders)throw Error(`${def.name} aceita ${def.builders} por vez.`);
    this.addTask(agentId,{kind:'build',action:'construir',site,at:{x:b.x,y:b.y},area:this.areaOf(b),total:1});
  }
  /** Takes a character off a site. */
  dismissBuilder(site:string,agentId:string){
    const task=this.duties[agentId]?.find(t=>t.kind==='build'&&t.site===site);if(task)this.cancelTask(agentId,task.id);
  }
  /** The site or building covering this cell of the current map. */
  buildAt(at:Point):string|undefined{
    return this.builds.find(b=>{if(b.mapId!==this.mapId)return false;const a=this.areaOf(b);return at.x>=a.x&&at.y>=a.y&&at.x<a.x+a.w&&at.y<a.y+a.h;})?.id;
  }
  /** Finished houses on this map, with what was chosen for each. */
  houseList(){
    return this.builds.filter(b=>b.mapId===this.mapId&&b.done&&this.blueprint(b.building)?.house).map(b=>({id:b.id,x:b.x,y:b.y,house:this.houses.homes[b.id]??newHouse()}));
  }
  /** Shelters standing on this map, with the cell in front of each. */
  shelterList(){
    return this.builds.filter(b=>b.mapId===this.mapId&&b.done&&this.blueprint(b.building)?.shelter).map(b=>({id:b.id,door:doorOf(this.areaOf(b)),
      name:this.blueprint(b.building)!.name,inside:this.blueprint(b.building)!.shelter!.inside,owner:this.houses.homes[b.id]?.owner}));
  }
  /** The game's tent: the first shelter building, if it has one. */
  private tentDef():Building|undefined{return this.project.economy?.buildings?.find(b=>b.shelter);}
  /** What a packed tent is in the bag. */
  private tentItem(def:Building){return def.shelter?.item??def.id;}
  /** Tents packed or pitched since the adapter last asked, for the shrinking/growing animation. */
  takeTentFx():TentFx[]{return this.tentFx.splice(0);}
  /** Packs a standing shelter into its owner's bag. The tent stays theirs; only its place changes. */
  private packShelter(b:Build){
    const def=this.blueprint(b.building)!,owner=this.houses.homes[b.id]?.owner;
    this.builds.splice(this.builds.indexOf(b),1);
    delete this.houses.homes[b.id];
    if(owner){
      if(this.sim.agent(owner))this.sim.changeItem(owner,this.tentItem(def),1);
      else if(this.carried[owner])this.carried[owner].inventory[this.tentItem(def)]=(this.carried[owner].inventory[this.tentItem(def)]??0)+1;
      this.daily?.out(owner);
      this.tentFx.push({kind:'pack',owner,build:b.id,pack:def.pack,prop:def.prop,at:{x:b.x,y:b.y},w:def.w,h:def.h});
    }
    this.remap();
  }
  /** An older save: the starting tent gets its owner, and whoever already has a
   * house packs their standing tent away (a camp tent pitched for the night stays). */
  private reconcileTents(){
    const start=this.builds.find(b=>b.id==='abrigo-inicial'&&b.done&&this.blueprint(b.building)?.shelter);
    if(start&&!this.houses.homes[start.id]?.owner){
      const cast=new Set((this.project.characters??[]).map(c=>c.id));
      const here=this.project.scene.entities.filter(e=>e.model&&cast.has(e.model)&&!this.away.includes(e.id));
      const owner=(here.find(e=>e.id!==this.playerId)??here[0])?.id;
      if(owner)this.houses.homes[start.id]={...newHouse(),owner};
    }
    for(const b of [...this.builds]){
      if(!b.done||b.id.startsWith('acampamento-')||!this.blueprint(b.building)?.shelter)continue;
      const owner=this.houses.homes[b.id]?.owner;
      if(owner&&this.builds.some(x=>x.done&&x.id!==b.id&&this.blueprint(x.building)?.house&&this.houses.homes[x.id]?.owner===owner))this.packShelter(b);
    }
  }
  /** This one's camp tent already standing, if any. */
  private campTentOf(id:string){
    const b=this.builds.find(x=>x.mapId===this.mapId&&x.done&&x.id.startsWith('acampamento-')&&this.houses.homes[x.id]?.owner===id);
    return b?{id:b.id,at:{x:b.x,y:b.y},door:doorOf(this.areaOf(b))}:undefined;
  }
  /** Pitches the tent from the bag at `at`, for the night. One camper per tent: it is the owner's alone. */
  private pitchCamp(id:string,at:Point){
    const def=this.tentDef(),item=def&&this.tentItem(def);
    if(!def||!item||(this.sim.agent(id)?.inventory[item]??0)<1)return undefined;
    this.sim.changeItem(id,item,-1);
    let build='acampamento-'+id,n=2;
    while(this.builds.some(b=>b.id===build))build='acampamento-'+id+'-'+n++;
    this.builds.push({id:build,building:def.id,mapId:this.mapId,x:at.x,y:at.y,progress:1,total:1,paid:true,done:true});
    this.houses.homes[build]={...newHouse(),owner:id};
    this.tentFx.push({kind:'pitch',owner:id,build,pack:def.pack,prop:def.prop,at:{...at},w:def.w,h:def.h});
    this.remap();
    return {id:build,comfort:def.shelter?.comfort??0};
  }
  /** Packs the camp tent back into the bag. */
  private unpitchCamp(id:string){
    const b=this.builds.find(x=>x.done&&x.id.startsWith('acampamento-')&&this.houses.homes[x.id]?.owner===id);
    if(b)this.packShelter(b);
  }
  /** A place far from the village to pitch tonight: free ground for the whole tent,
   * a free door cell, no door of anyone's blocked, and a real path there. */
  private campSpot(id:string):{at:Point;door:Point}|undefined{
    const def=this.tentDef();if(!def)return undefined;
    const map=this.map,walls=this.walls(map),me=this.sim.entities.find(e=>e.id===id);
    if(!me)return undefined;
    const homeBuild=[...this.builds].filter(b=>b.mapId===map.id&&b.done&&!b.id.startsWith('acampamento-')&&this.houses.homes[b.id]?.owner===id&&(this.blueprint(b.building)?.house||this.blueprint(b.building)?.shelter))
      .sort((x,y)=>Number(!!this.blueprint(x.building)?.house)-Number(!!this.blueprint(y.building)?.house)).at(-1);
    const anchor=homeBuild?doorOf(this.areaOf(homeBuild)):me;
    const far=this.project.daily?.camping?.far??Math.min(60,Math.max(16,Math.round((this.project.daily?.routineRange??48)*.75)));
    const taken=new Set<string>();
    for(const b of this.builds)if(b.mapId===map.id)for(const c of areaCells(this.areaOf(b)))taken.add(key(c));
    for(const o of map.objects??[])taken.add(key(o));
    for(const p of map.packProps??[])taken.add(key(p));
    for(const p of this.planted)if(p.mapId===map.id)taken.add(key(p));
    for(const l of map.links??[])taken.add(key(l));
    for(const e of this.sim.entities)if(e.id!==id)taken.add(key(e));
    const doors=new Set(this.doors().map(key));
    const free=(p:Point)=>validPoint(p,map.width,map.height)&&walls.mask(p.x,p.y)===0&&!taken.has(key(p))&&!this.foggy(p.x,p.y)
      &&!map.overlays?.[p.y*map.width+p.x]&&!map.details?.[p.y*map.width+p.x];
    const hash=(text:string)=>{let h=2166136261;for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)/4294967296;};
    const candidates:{at:Point;door:Point;score:number}[]=[];
    for(let y=0;y+def.h<map.height;y++)for(let x=0;x+def.w<=map.width;x++){
      const at={x,y},door=doorOf({...at,w:def.w,h:def.h});
      const dist=Math.max(Math.abs(at.x-anchor.x),Math.abs(at.y-anchor.y));
      if(dist<far||doors.has(key(door))||!free(door))continue;
      if(!areaCells({...at,w:def.w,h:def.h}).every(free))continue;
      candidates.push({at,door,score:dist+hash(`${id}:camp:${this.changes.day}:${x},${y}`)*far});
    }
    candidates.sort((a,b)=>b.score-a.score);
    const occupied=new Set(this.sim.entities.filter(e=>e.id!==id).map(key));
    for(const spot of candidates.slice(0,24)){
      const cells=areaCells({...spot.at,w:def.w,h:def.h});
      if(!this.doorsOpen(this.doors(),cells))continue;
      if(findPath(me,p=>key(p)===key(spot.door),map.width,map.height,occupied,walls.canStep,true))return {at:spot.at,door:spot.door};
    }
    return undefined;
  }
  /** House models with this game's prices. */
  get houseCatalog(){
    const catalog=houseCatalog(this.project.settings?.houses),from=this.milestoneRules?.house;
    if(!this.milestoneRules)return catalog;
    return {...catalog,items:catalog.items.map(i=>unlockAvailable(this.milestoneRules,this.milestones,'house',i.id,from?.[i.id])?i:{...i,locked:true})};
  }
  /** Whether a house item is on the shop shelf today: testing shows everything, else the rarity rotation. */
  private houseShelfToday(i:{id:string;rarity?:Rarity;always?:boolean}){
    return everythingOpen(this.milestoneRules,this.milestones)||houseOnSale(i.id,i.rarity,i.always,this.changes.day);
  }
  /** House items the shop sells today: unlocked by milestone and on today's rarity rotation. */
  get houseSale(){return this.houseCatalog.items.filter(i=>!i.locked&&this.houseShelfToday(i));}
  private needMilestone(key:string){const from=this.milestoneRules?.house?.[key];
    if(!unlockAvailable(this.milestoneRules,this.milestones,'house',key,from)){
      const fragment=this.lockedFragment('house:'+key,from);
      throw Error(fragment.charAt(0).toUpperCase()+fragment.slice(1));}}
  houseView(id:string){return {house:this.houses.homes[id]??newHouse(),stock:this.houses.stock,unlocked:this.houses.unlocked};}
  get houseStock(){return this.houses.stock;}
  /** Keeps a house as it is now; the returned call puts it and the house items back (decorating's cancel). */
  houseSnapshot(id:string):()=>void{
    const home=structuredClone(this.houses.homes[id]),stock={...this.houses.stock};
    return ()=>{if(home)this.houses.homes[id]=home;else delete this.houses.homes[id];this.houses.stock=stock;};
  }
  /** Residents who already have a house. */
  housed(){return Object.values(this.houses.homes).flatMap(h=>h.owner?[h.owner]:[]);}
  buyForHouse(item:string){
    this.needMilestone(item);
    const wares=this.houseCatalog.items.find(i=>i.id===item);
    if(wares&&!this.houseShelfToday(wares))throw Error('Hoje a Loja não tem esse móvel. Volte noutro dia.');
    const store=this.store,currency=this.project.economy?.currencies[0]?.id;if(!store||!currency)throw Error('Este projeto não tem moedas.');
    buyHouseItem(this.houses,item,{coins:c=>store.money[c??currency]??0,pay:(n,c)=>{store.money[c??currency]-=n;}},this.houseCatalog);
  }
  /** Removes a finished house. Its things are kept and half of what it cost to build comes back. */
  demolishHouse(id:string){
    const b=this.builds.find(b=>b.id===id&&b.done),def=b&&this.blueprint(b.building),store=this.store;
    if(!b||!def?.house||!store)throw Error('Essa casa não existe mais.');
    for(const o of this.sim.ordersView)if((o.status==='queued'||o.status==='active')&&o.input.kind==='interact'&&o.input.objectId==='casa-'+id)this.sim.cancel(o.seq);
    dropHouse(this.houses,id);
    for(const c of def.cost){const back=Math.floor(c.count/2);if(back)store.warehouse[c.item]=(store.warehouse[c.item]??0)+back;}
    this.builds.splice(this.builds.indexOf(b),1);this.remap();
  }
  /** A choice made on the house screen. Coins are the first currency; materials leave the inventory, then the warehouse. */
  houseAct(id:string,action:HouseAction){
    const b=this.builds.find(b=>b.id===id&&b.done),store=this.store,currency=this.project.economy?.currencies[0]?.id;
    if(!b||!this.blueprint(b.building)?.house||!store||!currency)throw Error('Essa casa não existe mais.');
    if(action.type==='buy')this.needMilestone(action.item);
    if(action.type==='buyPaint'&&!this.houses.unlocked.includes('paint:'+action.surface+':'+action.material))this.needMilestone(action.surface+':'+action.material);
    const catalog=this.houseCatalog,placing=action.type==='place'?itemOf(action.item,catalog.items):undefined;
    if(action.type==='place'&&placing?.solid&&placing.place==='yard'){
      const at={x:b.x+action.x,y:b.y+action.y};
      if(this.sim.entities.some(e=>e.x===at.x&&e.y===at.y))throw Error('Tem alguém aqui.');
    }
    if(action.type==='emptyBin'){
      const home=this.houses.homes[id],s=home?.furniture[action.index];
      if(!s||!isHomeBin(s.item))throw Error('Esta peça não é uma lixeira.');
      const at=binKey(s.x,s.y),count=home.binWaste?.[at]??0;
      if(!count)return;
      const bag=this.project.settings?.waste?.bag??'saco-lixo';
      if(!accepts(store.inventory,this.inventorySlots(),bag))throw Error('Inventário cheio: falta lugar para o saco de lixo.');
      store.inventory[bag]=(store.inventory[bag]??0)+1;
      (home.binWaste??={})[at]=0;
      delete this.waste.binContent[id+':'+at];
      this.remap();return;
    }
    // With a house of their own, the standing tent is packed into their bag
    // (checked first, so a refused move packs nothing).
    if(action.type==='owner'&&action.owner&&!this.houses.homes[id]?.owner)
      for(const tent of [...this.builds].filter(x=>x.done&&!x.id.startsWith('acampamento-')&&this.blueprint(x.building)?.shelter&&this.houses.homes[x.id]?.owner===action.owner))
        this.packShelter(tent);
    actHouse(this.houses,id,action,{coins:c=>store.money[c??currency]??0,pay:(n,c)=>{store.money[c??currency]-=n;},
      material:item=>(store.inventory[item]??0)+(store.warehouse[item]??0),
      spend:(item,count)=>{const mine=Math.min(count,store.inventory[item]??0);store.inventory[item]=(store.inventory[item]??0)-mine;if(count>mine)store.warehouse[item]-=count-mine;},
      knows:item=>this.knownItem(item),heart:resident=>this.trustHearts(resident)},catalog);
    // A resident just got this house: the adapter plays the short "new house" scene, once.
    if(action.type==='owner'&&action.owner)this.houseCutscene=action.owner;
    this.remap();
  }
  /** Who just moved into a house (or got one), for the short "new house" scene; cleared once taken. */
  takeHouseCutscene():string|undefined{const owner=this.houseCutscene;this.houseCutscene=undefined;return owner;}

  /** A resident chooses the bin of their own house when nearby, otherwise a close outdoor
   * bin. If there is no usable bin, real, pickable litter appears on a free ground cell. */
  private disposeWaste(id:string,at:Point,kind?:string){
    const rules=this.project.settings?.waste;if(!rules)return;
    const capacity=rules.capacity;
    const home=this.builds.find(b=>b.done&&b.mapId===this.mapId&&this.blueprint(b.building)?.house&&this.houses.homes[b.id]?.owner===id);
    const house=home&&this.houses.homes[home.id],entrance=home&&{x:home.x+HOUSE_PATH[0].x,y:home.y+HOUSE_PATH[0].y};
    if(house&&entrance&&distance(at,entrance)<=rules.homeRadius){
      for(const s of house.furniture.filter(s=>isHomeBin(s.item))){
        const cell=binKey(s.x,s.y),count=homeBinContent(house,s.x,s.y);
        if(count>=capacity)continue;
        (house.binWaste??={})[cell]=count+1;
        const hkey=home.id+':'+cell;this.addBinContent(hkey,kind??rules.litter[0]);
        if(count+1>=capacity&&!this.waste.bags[id]){
          // Full means one bag. Without a recycler the character keeps the bag.
          this.waste.bags[id]=1;house.binWaste[cell]=0;
          const content=this.waste.binContent[hkey];if(content){this.waste.bagContent[id]=content;delete this.waste.binContent[hkey];}
        }
        this.remap();return;
      }
    }
    const bins=this.builds.filter(b=>b.done&&b.mapId===this.mapId&&b.building==='lixeira'&&
      distance(at,{x:b.x,y:b.y})<=rules.radius).sort((a,b)=>distance(at,a)-distance(at,b));
    for(const bin of bins){
      const count=this.waste.bins[bin.id]??0;
      if(count>=capacity)continue;
      this.waste.bins[bin.id]=count+1;
      this.addBinContent(bin.id,kind??rules.litter[0]);
      if(count+1>=capacity&&!this.waste.bags[id]){
        this.waste.bags[id]=1;this.waste.bins[bin.id]=0;
        const content=this.waste.binContent[bin.id];if(content){this.waste.bagContent[id]=content;delete this.waste.binContent[bin.id];}
      }
      this.remap();return;
    }
    const ref=kind??rules.litter[this.waste.seq%rules.litter.length],point=this.near(this.map,at);
    if(!point)return;
    const [pack,prop]=ref.split(':');
    (this.changesOf().addedProps??=[]).push({id:'trash-'+this.day+'-'+(++this.waste.seq),pack,prop,x:point.x,y:point.y});
    this.remap();
  }
  /** Eating and finished cooking/work generate waste. Storms additionally bring scattered
   * rubbish ashore; ordinary tidal debris already comes from the daily renewal system. */
  private wasteTick(events:GameEvent[]){
    const rules=this.project.settings?.waste;if(!rules)return;
    const state=this.stateView,people=state.world.entities.filter(e=>!!state.agents[e.id]),present=new Set(people.map(e=>e.id));
    for(const e of people){
      const eating=!!this.sim.eating(e.id);
      if(eating&&!this.waste.eating[e.id])this.disposeWaste(e.id,e,'detritos:casca');
      this.waste.eating[e.id]=eating;
    }
    for(const id of Object.keys(this.waste.eating))if(!present.has(id))delete this.waste.eating[id];
    for(const event of events){
      if(event.type!=='order.done')continue;
      const order=state.orders.find(o=>o.seq===event.seq),input=order?.input;
      if(!input||input.kind!=='interact'||!/(receita|cozinhar|fabricar|fundir|forjar|cortar|serrar)/i.test(input.interaction))continue;
      const id=order?.assignee??input.agentId,at=id&&people.find(e=>e.id===id);
      if(id&&at)this.disposeWaste(id,at,'detritos:embalagem');
    }
    if(this.weather==='storm'&&this.map.weatherExposed!==false){
      const stamp=this.day+':'+Math.floor(this.hour/12);
      if(this.waste.stormStamp!==stamp){
        this.waste.stormStamp=stamp;
        const mapId=this.project.scene.id,{free,width}=this.freeGround(mapId,['ilha:areia']);
        const cells=pickCells(this.project.id+':lixo-tempestade:'+stamp,free,rules.stormCount);
        const additions=this.changesOf(mapId).addedProps??=[];
        for(const [n,cell] of cells.entries()){
          const [pack,prop]=rules.storm[n%rules.storm.length].split(':');
          additions.push({id:'trash-storm-'+stamp.replace(':','-')+'-'+n,pack,prop,x:cell%width,y:Math.floor(cell/width)});
        }
        this.changesOf(mapId).addedProps=additions;if(cells.length)this.remap();
      }
    }
    this.haulWaste();
  }
  /** Sealed bags stay with residents while no recycling centre exists. Once one is built
   * residents physically walk to its entrance and deliver the bag to the processing queue. */
  private haulWaste(){
    const rules=this.project.settings?.waste;if(!rules)return;
    const state=this.stateView,open=(status:string)=>status==='active'||status==='queued';
    for(const [id,count] of Object.entries(this.waste.bags)){
      if(!count)continue;
      const at=state.world.entities.find(e=>e.id===id);if(!at)continue;
      const centre=this.builds.find(b=>b.done&&b.mapId===this.mapId&&!!this.blueprint(b.building)?.recycle&&
        this.blueprint(b.building)?.recycle?.items.some(i=>i.item===rules.bag));
      if(!centre)continue;
      const route=this.waste.routes[id];
      if(route){
        const order=state.orders.find(o=>o.seq===route.seq);
        if(order&&open(order.status))continue;
        delete this.waste.routes[id];
        if(order?.status==='done'&&distance(at,doorOf(this.areaOf(centre)))<=3){
          this.queueBag(centre.id,rules.bag,count,id);
          delete this.waste.bags[id];continue;
        }
      }
      if(state.orders.some(o=>(o.assignee??o.input.agentId)===id&&open(o.status)&&!o.auto)||this.duties[id]?.length)continue;
      const map=this.map,from={x:at.x,y:at.y},area=this.areaOf(centre),walls=this.walls(map);
      const path=findPath(from,p=>beside(area,p),map.width,map.height,new Set(),(a,b)=>walls.canStep(a,b));
      if(!path)continue;
      const to=path.at(-1)??from;
      if(beside(area,from)){
        this.queueBag(centre.id,rules.bag,count,id);delete this.waste.bags[id];continue;
      }
      try{this.waste.routes[id]={site:centre.id,seq:this.sim.order({kind:'move',agentId:id,x:to.x,y:to.y,priority:55})};}
      catch{/* Carry the sealed bag until a route exists. */}
    }
  }
  /** Read-only garbage counts for the HUD and debugging. */
  wasteView(){
    return {bins:{...this.waste.bins},bags:{...this.waste.bags},
      homes:Object.fromEntries(Object.entries(this.houses.homes).map(([id,h])=>[id,{...(h.binWaste??{})}]))};
  }
  /** Used things go one by one through every recycling building; what comes out goes to the warehouse (or the inventory) and the money to the till. */
  private recycle(events:GameEvent[]){
    const store=this.store;if(!store||!this.project.economy?.buildings?.some(b=>b.recycle))return;
    const done=new Set(events.flatMap(e=>e.type==='order.done'?[e.seq]:[]));
    if(done.size)for(const o of this.sim.ordersView){
      const input=o.input,who=o.assignee??o.input.agentId;if(!done.has(o.seq)||input.kind!=='interact'||!input.objectId.startsWith('tag-p-')||!who)continue;
      const site=input.objectId.slice(6),rules=this.recycler(site);if(!rules)continue;
      const bag=this.sim.agentsView[who]?.inventory??{};
      for(const i of rules.items)if(!i.byHand&&bag[i.item]>0){this.queueWaste(site,i.item,bag[i.item]);this.sim.changeItem(who,i.item,-bag[i.item]);}
    }
    const hour=(this.clock?.dayLengthMs??(this.project.routine??defaultRoutine).dayLengthMs)/24;
    for(const [site,job] of Object.entries(this.recycling)){
      const rules=this.recycler(site),item=Object.keys(job.queue)[0],rule=rules?.items.find(i=>i.item===item);
      if(!rules||!rule){if(item)delete job.queue[item];if(!rules||!Object.keys(job.queue).length)delete this.recycling[site];continue;}
      job.progress=Math.min(1,job.progress+TICK_MS/(hour*rules.hours));
      if(job.progress<1)continue;
      // No room for what comes out: it waits, finished, until there is.
      // A warehouse with no room (or not built yet) leaves it in the inventory.
      // The bag remembers what went into it: a recycling centre sorts it by content. A bag with no
      // record (taken by the player, or from an older save) still gets the building's plain reward.
      const bagItem=this.project.settings?.waste?.bag??'saco-lixo';
      const content=item===bagItem&&job.bags?.length?job.bags[0]:undefined;
      const yieldOf=content?contentYield(content,this.project.settings?.waste?.content):undefined;
      const byContent=!!yieldOf&&(yieldOf.gives.length>0||yieldOf.money>0);
      const gives=byContent?yieldOf!.gives:rule.gives,money=byContent?yieldOf!.money:(rule.money?.amount??0);
      const currency=rule.money?.currency??this.project.economy?.currencies?.[0]?.id;
      const after={warehouse:{...store.warehouse},inventory:{...store.inventory}},room={warehouse:this.warehouseSlots(),inventory:this.inventorySlots()};
      if(!gives.every(g=>{const side=(['warehouse','inventory'] as const).find(x=>accepts(after[x],room[x],g.item));if(side)after[side][g.item]=(after[side][g.item]??0)+g.count;return !!side;}))continue;
      store.warehouse=after.warehouse;store.inventory=after.inventory;
      if(money&&currency)store.money[currency]=(store.money[currency]??0)+money;
      if(content&&job.bags?.length)job.bags.shift();
      job.progress=0;if(--job.queue[item]<=0)delete job.queue[item];
      if(!Object.keys(job.queue).length)delete this.recycling[site];
    }
  }
  private recycler(site:string){const b=this.builds.find(b=>b.id===site&&b.done);return b&&this.blueprint(b.building)?.recycle;}
  private queueWaste(site:string,item:string,count:number){const job=this.recycling[site]??={queue:{},progress:0};job.queue[item]=(job.queue[item]??0)+count;}
  private addBinContent(key:string,ref:string){const cat=wasteCategory(ref),slot=this.waste.binContent[key]??={};slot[cat]=(slot[cat]??0)+1;}
  private queueBag(site:string,bag:string,count:number,id:string){this.queueWaste(site,bag,count);const content=this.waste.bagContent[id];if(content&&Object.keys(content).length){const job=this.recycling[site]??={queue:{},progress:0};(job.bags??=[]).push(content);delete this.waste.bagContent[id];}}
  /** Whether a resident has anything to leave there. */
  hasWaste(site:string,agentId:string){const bag=this.sim.agentsView[agentId]?.inventory??{};return !!this.recycler(site)?.items.some(i=>!i.byHand&&bag[i.item]>0);}
  /** The recycling screen: what can go in, what is waiting and how far the current piece is. */
  recyclingView(site:string){
    const rules=this.recycler(site),store=this.store;if(!rules||!store)return undefined;
    const job=this.recycling[site],now=job&&Object.keys(job.queue)[0];
    return {items:rules.items.map(i=>({...i,have:(store.inventory[i.item]??0)+(store.warehouse[i.item]??0),waiting:job?.queue[i.item]??0})),
      now,progress:job?.progress??0,full:!!job&&job.progress>=1};
  }
  /** Puts items in, from the inventory first and then the warehouse. */
  recycleItem(site:string,item:string,count:number){
    const rules=this.recycler(site),store=this.store;
    if(!rules?.items.some(i=>i.item===item)||!store)throw Error('Isto não pode ser reciclado.');
    const own=store.inventory[item]??0,kept=store.warehouse[item]??0;
    if(!Number.isInteger(count)||count<1||count>own+kept)throw Error('Quantidade inválida: '+item);
    const mine=Math.min(count,own);
    for(const [side,n] of [['inventory',mine],['warehouse',count-mine]] as const)if(n){if(store[side][item]===n)delete store[side][item];else store[side][item]-=n;}
    this.queueWaste(site,item,count);
  }
  /** Everything being built or built on this map, for the screen. */
  buildSites(){
    return this.builds.filter(b=>b.mapId===this.mapId).map(b=>{
      const def=this.blueprint(b.building)!,team=b.done?[]:this.builderOrders(b.id).sort((x,y)=>x.seq-y.seq).map(o=>o.id);
      const rate=team.slice(0,def.builders).reduce((n,_,i)=>n+BUILD_RATES[i],0)||1;
      const day=this.clock?.dayLengthMs??(this.project.routine??defaultRoutine).dayLengthMs;
      return {...this.areaOf(b),id:b.id,building:def,done:b.done,paid:b.paid,progress:b.progress/b.total,team,
        hoursLeft:(b.total-b.progress)/(10*rate)*TICK_MS/day*24,needBuilders:Math.max(0,(def.minBuilders??1)-team.length),missing:b.paid?{}:this.lacking.get(b.id)??{}};
    });
  }
  private sites(mapId:string):Sites{
    const find=(id:string)=>this.builds.find(b=>b.id===id&&b.mapId===mapId&&!b.done);
    return {
      area:id=>{const b=find(id);return b&&this.areaOf(b);},
      progress:id=>{const b=find(id);return b?b.progress/b.total:0;},
      name:id=>{const b=find(id);return b?this.blueprint(b.building)!.name:'';},
      visual:{image:hammerSprite,motion:'strike'},
      work:(id,arrived,team)=>{
        const b=find(id)!,def=this.blueprint(b.building)!;
        /* Too few hands together: the site waits, unpaid, until the team is whole. */
        if(arrived.length<(def.minBuilders??1))return 'missing';
        if(!b.paid){
          const lack=missingFor(def.cost,team.map(t=>t.agent.inventory));
          if(Object.keys(lack).length){this.lacking.set(id,lack);return 'missing';}
          for(const c of def.cost){
            let left=c.count;
            for(const {agent} of team){const n=Math.min(left,agent.inventory[c.item]??0);if(n)agent.inventory[c.item]-=n;left-=n;}
          }
          b.paid=true;this.lacking.delete(id);
        }
        // Trabalhador em equipe only helps shared work: alone on the site it adds nothing.
        const company=arrived.length>1;
        arrived.slice(0,def.builders).forEach((w,i)=>{b.progress+=10*BUILD_RATES[i]*(paceOf(this.sim.level(w.id,BUILD_SKILL))+(this.sim.mods(w.id).pace[BUILD_SKILL]??0)/10+(this.sim.mods(w.id).pace['*']??0)/10+(company?this.sim.mods(w.id).team/10:0))*(this.sim.heatExposed.has(w.id)?HEAT_WORK:1);this.sim.building(w.id);});
        if(b.progress<b.total)return 'working';
        b.progress=b.total;b.done=true;this.finished=true;
        // Aproveitamento: a builder with the knack sometimes brings one common material back.
        if(this.store&&def.cost.length&&arrived.some(w=>{let h=2166136261;for(const c of 'salvage:'+id+':'+w.id)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)%100<this.sim.mods(w.id).salvage;})){
          const item=def.cost[0].item,side=accepts(this.store.warehouse,this.warehouseSlots(),item)?this.store.warehouse:accepts(this.store.inventory,this.inventorySlots(),item)?this.store.inventory:undefined;
          if(side)side[item]=(side[item]??0)+1;}
        for(const w of arrived.slice(0,def.builders))this.sim.built(w.id,'obra:'+b.building);
        return 'done';
      }
    };
  }
  /** The current item at this cell, including the medium tree's visible upper tiles. */
  placementAt(at:Point):Placed|undefined{
    return this.planted.filter(p=>p.mapId===this.mapId).sort((a,b)=>b.y-a.y).find(p=>{
      const stage=stageOf(this.project.economy,p),def=this.project.packs?.find(x=>x.id===stage?.pack)?.props.find(x=>x.id===stage?.prop);
      if(!stage?.objectType)return false;
      if(!def)return key(p)===key(at);
      const b=propBounds(def,p.x,p.y);return at.x+.5>=b.left&&at.x+.5<b.left+def.w&&at.y+.5>=b.top&&at.y+.5<b.bottom;
    });
  }
  placementActions(id:string){
    const p=this.planted.find(p=>p.id===id&&p.mapId===this.mapId),stage=p&&stageOf(this.project.economy,p);
    if(!stage?.objectType)return [];
    return interactionsOf(this.rules,stage.objectType).filter(a=>!(p?.remaining||stage.autoAdvance)||a.id!==stage.advanceOn);
  }
  placementStatus(id:string){
    const p=this.planted.find(p=>p.id===id&&p.mapId===this.mapId);
    if(p?.remaining)return 'Crescendo…';
    const fruit=this.fruits()[id.startsWith('tag-p-')?id.slice(6):id];
    if(fruit&&!fruit.some(f=>f.ripe))return 'Ainda não há frutas maduras.';
    return undefined;
  }
  /** Every orderable visual object, including both placed crops and tagged scenery. */
  // ---- Nests, hives and anthills
  private natureRules(){const r=this.project.settings?.nature;return r&&this.mapId===this.project.scene.id&&this.project.packs?.some(p=>p.id===r.pack)?r:undefined;}
  /** Free dry cells, for what turns up by itself. */
  private freeCell(map:Scene){
    const used=new Set<string>([...map.packProps??[],...map.objects??[],...map.entities,...this.sim.entities].map(cellKey));
    for(const b of this.builds)if(b.mapId===map.id)for(const c of areaCells(this.areaOf(b)))used.add(cellKey(c));
    for(const i of Object.keys(this.painted[map.id]??{}))used.add(cellKey({x:Number(i)%map.width,y:Math.floor(Number(i)/map.width)}));
    const walls=this.walls(map);
    return (at:Point)=>validPoint(at,map.width,map.height)&&!used.has(cellKey(at))&&!map.overlays?.[at.y*map.width+at.x]&&walls.mask(at.x,at.y)===0;
  }
  private near(map:Scene,at:Point):Point|undefined{
    const free=this.freeCell(map);
    for(const [dx,dy] of [[1,1],[-1,1],[1,0],[-1,0],[0,1],[0,2],[2,1],[-2,1],[0,-1]]){const p={x:at.x+dx,y:at.y+dy};if(free(p))return p;}
    return undefined;
  }
  private liveNature(events:GameEvent[]){
    const rules=this.natureRules();if(!rules)return;
    const day=this.changes.day,state=this.nature;
    // Saves from before hives hung in the canopy: lift each hive onto its tree.
    {const names=natureNames(rules),trees=new Map((this.map.packProps??[]).map(p=>[p.id,p]));
     for(const h of this.changesOf().addedProps??[]){if(h.pack!==rules.pack||!isHive(names,h.prop))continue;
       const tree=trees.get(state.tree[cellKey(h)]??'');if(tree&&(h.x!==tree.x||h.y!==tree.y||h.dx===undefined)){delete state.tree[cellKey(h)];h.x=tree.x;h.y=tree.y;h.dx=HIVE_HANG.dx;h.dy=HIVE_HANG.dy;state.tree[cellKey(h)]=tree.id;this.remap();}}}
    if(state.day!==day){
      const map=this.map,c=this.changesOf(),free=this.freeCell(map);
      c.addedProps=natureDawn(this.project.id,rules,state,c.addedProps??[],day,{
        hiveSpots:()=>{if(!available(this.milestoneRules,this.milestones,this.milestoneRules?.nature?.hives))return [];
          const taken=new Set(Object.values(state.tree));
          return (map.packProps??[]).filter(p=>rules.hives.trees.includes(p.pack+':'+p.prop)&&!taken.has(p.id)).map(p=>({x:p.x,y:p.y,tree:p.id}));},
        antCells:()=>{const out:Point[]=[];if(!available(this.milestoneRules,this.milestones,this.milestoneRules?.nature?.anthills))return out;for(let y=2;y<map.height-2;y++)for(let x=2;x<map.width-2;x++)if(lies(rules.anthills.on,map.materials?.[y*map.width+x])&&free({x,y}))out.push({x,y});return out;}
      });
      this.remap();
    }
    if(this.weather!=='clear'&&state.rained!==day){const c=this.changesOf();c.addedProps=natureRain(rules,state,c.addedProps??[],day);this.remap();}
    // Walking right past a hive: now and then a sting.
    const tick=this.sim.tickNow;
    if(tick%10)return;
    const names=natureNames(rules),hives=(this.changesOf().addedProps??[]).filter(p=>p.pack===rules.pack&&isHive(names,p.prop));
    for(const e of this.sim.entities){
      if(!this.sim.agent(e.id)||!hives.some(h=>Math.max(Math.abs(h.x-e.x),Math.abs(h.y-e.y))<=1))continue;
      if(happens(this.project.id+':sting:'+tick+':'+e.id,4)){this.hurt(e.id,100);this.startle(e.id,events);events.push({type:'nature.sting',entityId:e.id});}
    }
  }
  /** Something gave this one a fright: a hop with "!" over the head. For any event that scares. */
  private startle(id:string,events:GameEvent[]){events.push({type:'startle',entityId:id});}
  private hurt(id:string,energy:number){
    const n=this.rules.needs;if(!n||!this.sim.agent(id))return;
    this.sim.changeAttribute(id,n.energy,-energy,true);this.sim.feel(id,'upset',4);
  }
  /** Runs away from a cell, as far as there is free ground to go. */
  private flee(id:string,from:Point,far:number,wait=0){
    const me=this.sim.entities.find(e=>e.id===id);if(!me)return;
    const map=this.map,free=this.freeCell(map),sx=me.x>=from.x?1:-1,sy=me.y>=from.y?1:-1;
    for(let d=far;d>2;d--)for(const [dx,dy] of [[sx*d,sy*2],[sx*2,sy*d],[-sx*d,sy*2],[sx*2,-sy*d]]){
      const to={x:me.x+dx,y:me.y+dy};
      if(free(to)){this.sim.order({kind:'move',agentId:id,x:to.x,y:to.y,priority:100},wait?this.sim.tickNow+wait:undefined);return;}
    }
  }
  /** What a finished order means for the living things. */
  private natureUsed(action:string,at:Point,source:SceneryProp|undefined,who:string|undefined,felled:boolean,events:GameEvent[]){
    const rules=this.natureRules();if(!rules||!who)return;
    const names=natureNames(rules),state=this.nature,day=this.changes.day,k=cellKey(at),c=this.changesOf();c.addedProps??=[];
    const mine=source&&source.pack===rules.pack?source.prop:'';
    if(action==='colher-mel'){state.picks[k]=(state.picks[k]??0)+1;state.born[k]=day;this.hurt(who,300);this.startle(who,events);events.push({type:'nature.swarm',entityId:who,at:{x:at.x,y:at.y},returns:true});this.flee(who,at,10,3);}
    else if(action==='recolher-mel'||mine===names.fallenNest)state.born[k]=day;
    else if(action==='destruir'){delete state.born[k];wait(state,'ant',day+rules.anthills.respawnDays);events.push({type:'nature.ants',at:{x:at.x,y:at.y}});this.flee(who,at,6);}
    else if(felled&&source){
      const map=this.map;
      if(rules.nests.trees.includes(source.pack+':'+source.prop)&&hasNest(this.project.id,source.id,rules.nests.percent)){
        const spot=this.near(map,at);
        if(spot){
          addPiece(state,c.addedProps,rules,names.fallenNest,spot,day);
          // The nest comes down from the crown and lands where it now lies (visual plan, Fase F).
          const def=this.project.packs?.find(k=>k.id===source.pack)?.props.find(d=>d.id===source.prop);
          const b=def?propDrawBounds(def,source.x,source.y):undefined;
          this.noteFall({kind:'nest',x0:b?b.left+b.w*.5:source.x+.5,y0:b?b.top+b.h*.2+.45:source.y+.3,x1:spot.x+.5,y1:spot.y+.62,ref:rules.pack+':'+names.fallenNest});
        }
      }
      const hive=c.addedProps.find(p=>p.pack===rules.pack&&isHive(names,p.prop)&&state.tree[cellKey(p)]===source.id);
      if(hive){
        const honey=hive.prop===names.hive;
        c.addedProps.splice(c.addedProps.indexOf(hive),1);delete state.tree[cellKey(hive)];
        const spot=this.near(map,at);if(spot)addPiece(state,c.addedProps,rules,honey?names.fallenHive:names.dryHive,spot,day);
        wait(state,'hive',day+rules.hives.respawnDays);this.hurt(who,400);
        this.startle(who,events);
        events.push({type:'nature.swarm',entityId:who,at:{x:at.x,y:at.y},returns:false});this.sim.scare(who,32);this.flee(who,at,22,3);
      }
    }else if(source?.prop==='tronco-oco')events.push({type:'nature.critter',at:{x:at.x,y:at.y}});
  }
  objectAt(at:Point){
    const p=this.placementAt(at);if(p)return p.id;
    return taggedAt(this.project,this.map,at)??this.map.objects?.find(o=>key(o)===key(at))?.id;
  }
  private packIndex?:Map<string,Map<string,PropDef>>;
  /** What the project calls the thing on this cell, and where its top sits: a building, a
   *  planted crop, an object or a piece of art. Absent where there is only ground or water.
   *  The name is the one registered in the project (building, object type, plant or art). */
  nameAt(at:Point):{name:string;kind:'building'|'planted'|'object'|'art';x:number;y:number}|undefined{
    const site=this.buildAt(at);
    if(site){
      const b=this.builds.find(x=>x.id===site),def=b&&this.blueprint(b.building),name=def?.name;
      if(b&&def&&name)return {name,kind:'building',x:b.x+(def.w||1)/2-.5,y:b.y};
    }
    const planted=this.placementAt(at);
    if(planted){
      const item=this.project.economy?.items.find(i=>i.id===planted.item),stages=item?.placement?.stages??[];
      const stage=stageOf(this.project.economy,planted),last=stages.length>0&&planted.stage>=stages.length-1;
      // A ripe crop says what it became; a seed or a sapling says what was planted there.
      const label=stage?.objectType&&this.rules.objectTypes.find(t=>t.id===stage.objectType)?.label;
      const art=last&&stage?this.artLabel(stage.pack,stage.prop):undefined;
      return {name:(last?label||art:undefined)||item?.name||this.itemName(planted.item),kind:'planted',x:planted.x,y:planted.y};
    }
    // Something standing on the cell: an object of its own, or art the map turned into an object (tagged art).
    const object=this.map.objects?.find(o=>o.x===at.x&&o.y===at.y);
    if(object){
      const art=this.artName(object.id);
      if(art)return {...art,kind:'art'};
      const type=this.rules.objectTypes.find(t=>t.id===object.type);
      if(type)return {name:type.label,kind:'object',x:object.x,y:object.y};
    }
    // Art that covers the cell with no object of its own: flowers, corals, scenery.
    const loose=this.packPropAt(at);
    return loose?{name:loose.name,x:loose.x,y:loose.y,kind:'art'}:undefined;
  }
  /** Name and top of the piece of map art an object came from (tagged art ids start with `tag-p-`). */
  private artName(objectId:string):{name:string;x:number;y:number}|undefined{
    if(!objectId.startsWith('tag-p-'))return undefined;
    const at=this.map.packProps?.find(q=>q.id===objectId.slice(6));
    if(!at)return undefined;
    const def=this.packDef(at.pack,at.prop);
    if(!def?.name)return undefined;
    const b=propBounds(def,at.x+(at.dx??0),at.y+(at.dy??0));
    return {name:def.name,x:b.left+def.w/2-.5,y:b.top};
  }
  /** The name a piece of a pack was registered with, if any. */
  private artLabel(pack:string,prop:string):string|undefined{
    return this.packDef(pack,prop)?.name;
  }
  /** One piece of a pack by id, looked up through an index built once: naming a thing happens on every move. */
  private packDef(pack:string,prop:string):PropDef|undefined{
    this.packIndex??=new Map((this.project.packs??[]).map(p=>[p.id,new Map(p.props.map(d=>[d.id,d]))]));
    return this.packIndex.get(pack)?.get(prop);
  }
  /** Registered art under the cell, the front-most one, for pieces with no object of their own. */
  private packPropAt(at:Point):{name:string;x:number;y:number}|undefined{
    let best:{name:string;x:number;y:number;sort:number}|undefined;
    for(const p of this.map.packProps??[]){
      const def=this.packDef(p.pack,p.prop);
      if(!def?.name)continue;
      const b=propBounds(def,p.x+(p.dx??0),p.y+(p.dy??0));
      if(at.x+.5<b.left||at.x+.5>=b.left+def.w||at.y+.5<b.top||at.y+.5>=b.bottom)continue;
      if(!best||p.y>best.sort)best={name:def.name,x:b.left+def.w/2-.5,y:b.top,sort:p.y};
    }
    return best;
  }
  /** One short-lived trail per empty large anthill, always towards an existing fruit tree.
   * If there is no nearby ripe tree, ants offer no misleading clue: bait returns at dawn. */
  /** The fruit visuals may be handed in when the caller already has them (the painter asks for
   *  both fruits and trails in the same frame), so the orchard is not walked twice. */
  antTrails(map:Scene=this.map,visual=this.orchard.visuals(map)){
    const rules=this.natureRules();
    if(!rules?.anthills.trail)return [];
    const trees=(map.packProps??[]).filter(p=>{
      const def=this.project.packs?.find(pack=>pack.id===p.pack)?.props.find(def=>def.id===p.prop);
      return !!def?.fruit&&!!visual[p.id]?.some(slot=>slot.ripe);
    }).map(p=>({id:p.id,x:p.x,y:p.y}));
    return planAntTrails(this.project.id,rules,this.nature,map.packProps??[],trees);
  }
  /** An ordinary bait or a single golden substitute for one ripe fruit.
   * The reward is only claimed on a committed harvest, and survives save/load. */
  private harvestFruit(mapId:string,id:string,commit:boolean){
    const map=this.changed(this.allMaps().find(m=>m.id===mapId)!);
    const treeId=id.startsWith('tag-p-')?id.slice(6):id;
    const rule=this.natureRules()?.anthills.trail;
    const trail=mapId===this.mapId&&rule?this.antTrails().find(t=>t.tree===treeId):undefined;
    const fruit=this.orchard.harvest(map,id,commit);
    if(trail&&rule&&fruit.length){
      if(trail.golden)fruit[0]={...fruit[0],item:rule.goldenItem};
      else fruit.push({item:rule.baitItem,from:{...fruit[0].from}});
      if(commit)claimAntTrail(this.nature,trail);
    }
    // Each picked fruit drops from where it hung to the ground by the trunk (visual plan, Fase F).
    if(commit&&mapId===this.mapId&&fruit.length){
      const tree=map.packProps?.find(p=>p.id===treeId);
      if(tree)for(const [i,f] of fruit.entries()){
        const j=(n:number)=>{const v=Math.sin((i+1)*12.9898+tree.x*78.233+tree.y*37.719+n*9.77)*43758.5453;return v-Math.floor(v);};
        this.noteFall({kind:'fruit',x0:f.from.x,y0:f.from.y,x1:tree.x+.5+(j(0)-.5)*.7,y1:tree.y+.9+(j(1)-.5)*.12,ref:tree.pack+':'+tree.prop,item:f.item});
      }
    }
    return fruit;
  }
  fruits(){
    const visual=this.orchard.visuals(this.map);
    for(const trail of this.antTrails(this.map,visual))if(trail.golden){
      const ripe=visual[trail.tree]?.find(slot=>slot.ripe);
      if(ripe)ripe.golden=true;
    }
    return visual;
  }
  /** Feeds the managed fruit supply with how many live here and where they live. */
  /** How many live on the island: the characters placed on its maps and the scheduled ones. */
  private population(){
    const ids=new Set([...this.allMaps().flatMap(m=>this.changed(m).entities.map(e=>e.id)),...this.residents().map(r=>r.id)]);
    for(const id of this.away)ids.delete(id);
    ids.delete('player');
    return ids.size;
  }
  private supplyFruit(){
    if(!this.project.settings?.harvest)return;
    const dawn=this.project.settings.sky?.dawn??6,shelter=this.project.settings.start?.shelter;
    this.orchard.supply({residents:this.population(),planted:id=>this.planted.some(p=>p.id===id),
      period:Math.floor((this.day*24+this.hour-dawn)/24),
      ticksPerDay:(this.clock?.dayLengthMs??(this.project.routine??defaultRoutine).dayLengthMs)/TICK_MS,
      maps:()=>this.allMaps().map(m=>this.changed(m)),
      anchors:map=>[...this.builds.filter(b=>b.mapId===map),...shelter&&map===this.project.scene.id?[shelter]:[]]});
  }
  private beat=0;
  private lastLit=new Map<string,number>();
  /** A campfire on the current map: lit while someone uses it, or at night with someone around;
   * embers for a while afterwards; out in the rain. */
  fireState(x:number,y:number):'off'|'embers'|'lit'{
    const key=this.mapId+':'+x+','+y;
    if(this.map.weatherExposed!==false&&this.weather!=='clear'){this.lastLit.delete(key);return 'off';}
    if(this.camp().some(p=>p.id==='visita-fogueira'&&p.x===x&&p.y===y))return 'lit';
    const g=this.gatherings?.next;if(g?.started&&g.mapId===this.mapId&&g.x===x&&g.y===y)return 'lit';
    if(this.sim.usedAt(x,y)||this.dark(this.hour)&&this.sim.anyoneNear(x,y,8)){this.lastLit.set(key,this.beat);return 'lit';}
    const since=this.lastLit.get(key);
    return since!==undefined&&this.beat-since<EMBER_BEATS?'embers':'off';
  }
  actionsAt(id:string){
    if(this.planted.some(p=>p.id===id&&p.mapId===this.mapId))return this.placementActions(id);
    const object=this.map.objects?.find(o=>o.id===id);
    return interactionsOf(this.rules,object?.type);
  }
  private typeOf(id:string){
    const p=this.planted.find(p=>p.id===id&&p.mapId===this.mapId);
    return p?stageOf(this.project.economy,p)?.objectType:this.map.objects?.find(o=>o.id===id)?.type;
  }
  /** What an item costs and feeds. */
  private worth=(id:string)=>{
    const item=this.project.economy?.items.find(i=>i.id===id),food=this.rules.needs?.food;
    return {price:item?.price??0,food:(item?.eat??[]).reduce((n,e)=>n+(food===undefined||e.attribute===food?Math.max(0,e.delta):0),0)};
  };
  /** One action by name, a free mix of ingredients included. */
  actionAt(id:string,interaction:string){
    const items=mixItems(interaction);if(!items)return this.actionsAt(id).find(a=>a.id===interaction);
    return this.mix(id,items)?.interaction;
  }
  /** What these ingredients make at this station. */
  mix(id:string,items:readonly string[]){const type=this.typeOf(id);return type===undefined?undefined:resolveMix(this.rules,type,items,this.worth);}
  /** Sends someone to put these ingredients in the pot, once or several times over. */
  cook(agentId:string,id:string,items:readonly string[],times=1){
    if(!this.mix(id,items))throw Error('Ponha na panela algo que se coma.');
    this.orderPlacement(agentId,id,mixId(items),times);
  }
  /** A recipe unlocks only once it has actually been made. Being written in the
   * project as known, allKnown, everything-open testing, or learnt from a letter,
   * gift or shop is only a hint: the book and the pot keep it a silhouette until
   * the first finished dish (`prato:` in the save). */
  knows(recipe:string){
    return !!this.progress.done['prato:'+recipe];
  }
  /** Finished dishes go in the book, and a made-up one brings a hint of what it lacked. */
  private taste(events:GameEvent[]){
    if(!this.rules.pot)return;
    const orders=this.sim.ordersView;
    for(const e of [...events]){
      if(e.type!=='order.done')continue;
      const o=orders.find(x=>x.seq===e.seq),who=o?.assignee??o?.input.agentId;if(!o||!who||o.input.kind!=='interact')continue;
      const items=mixItems(o.input.interaction),mix=items&&this.mix(o.input.objectId,items);
      const key=mix?mix.key:this.rules.pot.recipes.find(r=>o.input.kind==='interact'&&r.id===o.input.interaction)?.id;if(!key)continue;
      const fresh=!this.progress.done['prato:'+key];this.progress.done['prato:'+key]=(this.progress.done['prato:'+key]??0)+1;
      if(fresh&&mix?.kind!=='improvised')events.push({type:'recipe.learned',entityId:who,recipe:key});
      if(mix?.missing||mix?.elsewhere)events.push({type:'recipe.hint',entityId:who,...(mix.missing?{item:mix.missing}:{}),...(mix.elsewhere?{place:mix.elsewhere}:{})});
    }
  }
  /** What the recipes in someone's queue still have to use up. */
  reserved(agentId:string):Record<string,number>{
    const out:Record<string,number>={};
    for(const t of this.duties[agentId]??[])if(t.kind==='steps'&&t.mapId===this.mapId)for(const s of t.list??[]){
      const a=this.actionAt(s.id,s.action);if(a?.recipe)for(const r of a.requires)out[r.item]=(out[r.item]??0)+r.count;
    }
    return out;
  }
  /** Something still to be done there; what `by` itself has queued does not count when given. */
  private openOrder(id:string,by?:string){return this.pending(undefined,by).has(id)||this.sim.ordersView.some(o=>(!by||(o.assignee??o.input.agentId)!==by)&&(o.status==='active'||o.status==='queued')&&!o.waited&&!o.auto&&o.input.kind==='interact'&&o.input.objectId===id);}
  private clearGround(at:Point,except?:string){
    const map=this.map,c=this.walls(map);
    // Nothing else is built or left on a bridge.
    if(this.material(map.overlays?.[at.y*map.width+at.x])?.deck)return false;
    const giving=new Set((map.packProps??[]).filter(p=>yields(this.project.settings?.renewal,p)).flatMap(p=>[p.id,'tag-p-'+p.id]));
    const occupied=[...map.objects??[],...map.packProps??[],...map.links??[],...this.sim.entities].filter(p=>!('id'in p)||!giving.has(p.id));
    return validPoint(at,map.width,map.height)&&c.mask(at.x,at.y)===0&&!this.doors().some(d=>key(d)===key(at))&&!occupied.some(p=>key(p)===key(at)&&(!('id'in p)||p.id!==except))&&!this.planted.some(p=>p.mapId===map.id&&key(p)===key(at)&&p.id!==except);
  }
  private groundMatches(at:Point){
    const map=this.map,prep=this.project.economy?.groundPreparation,i=at.y*map.width+at.x;
    return !!prep&&validPoint(at,map.width,map.height)&&prep.materials.includes(map.overlays?.[i]||map.materials?.[i]||map.tiles[i]);
  }
  /** Whether the ground here lets this item grow; things that are not plants go anywhere. */
  private soilTakes(item:string,at:Point){
    const soil=this.project.economy?.soils?.find(s=>s.material===this.map.materials?.[at.y*this.map.width+at.x]);
    if(!soil||soil.plants.includes(item))return true;
    return this.project.economy!.items.find(i=>i.id===item)?.category!=='seed'&&this.kindOf(item)!=='flowers';
  }
  private newPlaced(item:string,at:Point):Placed{
    let id='placed-'+this.sim.tickNow+'-'+at.x+'-'+at.y+'-'+this.mapId;
    while(this.planted.some(p=>p.id===id)||this.known(id))id+='-x';
    return {id,item,mapId:this.mapId,x:at.x,y:at.y,stage:0};
  }
  /** Prepared soil with nothing in it: a hole waiting for a seed. */
  emptyPlot(at:Point){
    const prep=this.project.economy?.groundPreparation,last=(this.project.economy?.items.find(i=>i.id===prep?.item)?.placement?.stages.length??0)-1;
    return this.planted.find(p=>p.mapId===this.mapId&&key(p)===key(at)&&p.item===prep?.item&&p.stage===last&&!p.remaining);
  }
  /** Whether this item, from the inventory, can go into the hole at this cell. */
  fitsPlot(item:string,at:Point){
    const def=this.project.economy?.items.find(i=>i.id===item),plot=this.emptyPlot(at),need=def?.placement?.requiresPlot;
    return !!plot&&!!def?.placement&&this.soilTakes(item,at)&&(need?need.item===plot.item&&need.stage===plot.stage:def.category==='seed');
  }
  plantables(at:Point){return Object.entries(this.store?.inventory??{}).filter(([item,n])=>n>0&&this.fitsPlot(item,at)).map(([item,count])=>({item,count}));}
  placeItem(item:string,at:Point){
    const def=this.project.economy?.items.find(i=>i.id===item),store=this.store,map=this.map;
    if(!def?.placement||!store||(store.inventory[item]??0)<1)throw Error('Este item não está disponível para colocar.');
    if(!validPoint(at,map.width,map.height))throw Error('Escolha um ponto dentro do mapa.');
    if(!this.soilTakes(item,at))throw Error('Isso não cresce neste chão.');
    // Sowing on prepared soil takes the soil's place, so it adds nothing.
    if(this.room(this.kindOf(item))<1&&!(this.fitsPlot(item,at)&&this.emptyPlot(at)))throw Error(this.full(this.kindOf(item)));
    const required=def.placement.requiresPlot,plot=this.fitsPlot(item,at)?this.emptyPlot(at):undefined;
    if(required&&!plot)throw Error('Prepare este solo antes de plantar.');
    if(this.doors().some(d=>key(d)===key(at)))throw Error('A porta precisa ficar livre.');
    if(this.onPath(at))throw Error('Não dá para cavar no caminho.');
    if(this.covered(at))throw Error('Roce a grama alta antes.');
    if(!this.clearGround(at,plot?plot.id:undefined))throw Error('Escolha um chão livre.');
    // What grows solid may not wall a door in either.
    const solid=def.placement.stages.some(s=>{const art=this.project.packs?.find(p=>p.id===s.pack)?.props.find(p=>p.id===s.prop),mode=art&&(art.collision??(art.ground||art.solid===false?'none':'base'));return mode==='base'||mode==='full';});
    if(solid&&!this.doorsOpen(this.doors(),[at]))throw Error('Isso fecharia o caminho até uma porta.');
    if(required&&!this.groundMatches(at))throw Error('Este terreno não aceita plantação.');
    const placed=this.newPlaced(item,at);
    // A fertilized plot passes its richness on to what is planted there.
    if(plot?.rich&&required)placed.rich=true;
    // Sowing counts every time; setting something up (a campfire) is worth it once, per the rules.
    this.pendingLevel=this.credit(def.category==='seed'?'plantar':'montar',item)||this.pendingLevel;
    if(def.category==='seed')this.learnPart('cropPlant');
    this.changesOf();this.giveWay([at]);if(plot)this.planted=this.planted.filter(p=>p!==plot);
    this.planted.push(placed);
    if(store.inventory[item]===1)delete store.inventory[item];else store.inventory[item]--;
    this.remap();return placed.id;
  }
  /** Fences, gates and other things the player builds cell by cell. */
  pieces(){return (this.project.economy?.items??[]).filter(i=>i.piece&&i.placement);}
  /** Paths and grass the player paints on the ground. */
  brushes(){return this.project.economy?.terrain??[];}
  private paintAt(at:Point){return this.painted[this.mapId]?.[at.y*this.map.width+at.x];}
  private brushProblem(id:string,at:Point):string{
    const brush=this.brushes().find(b=>b.id===id)!,map=this.map,i=at.y*map.width+at.x;
    if(!validPoint(at,map.width,map.height))return 'Escolha um ponto dentro do mapa.';
    if(this.room('painted')<1)return this.full('painted');
    if(this.material(brush.material)?.deck)return this.bridgeProblem(brush,at);
    if(map.overlays?.[i]||this.onPath(at))return 'Já tem algo neste chão.';
    if(isWater(map,at))return 'Sobre a água só com uma ponte.';
    if(!brush.on.includes(map.materials?.[i]??''))return 'Este chão não aceita '+(brush.name??'isso').toLowerCase()+'.';
    // A path may run under a fence or gate; grass needs the cell to itself.
    const standing=this.plantedPiece(at),under=/caminho/.test(brush.material)&&!!standing&&this.project.economy!.items.find(p=>p.id===standing.item)!.piece!.shape!=='single';
    if(!under&&!this.clearGround(at))return 'Escolha um chão livre.';
    return this.lackProblem(brush.cost);
  }
  private material(ref:string|undefined){const [pack,id]=(ref??'').split(':');return this.project.packs?.find(p=>p.id===pack)?.materials.find(m=>m.id===id);}
  /** A bridge goes over the river, starting from a bank or from another piece of bridge. */
  private bridgeProblem(brush:{material:string;on:string[];cost:{item:string;count:number}[]},at:Point):string{
    const map=this.map,i=at.y*map.width+at.x;
    if(map.overlays?.[i])return 'Já tem algo neste chão.';
    if(!brush.on.includes(map.materials?.[i]??''))return 'A ponte só vai sobre o rio.';
    const reaches=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>{
      const next={x:at.x+dx,y:at.y+dy};
      return validPoint(next,map.width,map.height)&&(!isWater(map,next)||!!this.material(map.overlays?.[next.y*map.width+next.x])?.deck);
    });
    return reaches?this.lackProblem(brush.cost):'Comece pela margem.';
  }
  private lackProblem(cost:{item:string;count:number}[]){
    const store=this.store!,lack=cost.find(c=>(store.inventory[c.item]??0)+(store.warehouse[c.item]??0)<c.count);
    return lack?'Falta '+(this.project.economy!.items.find(i=>i.id===lack.item)?.name??lack.item)+'.':'';
  }
  private pay(cost:{item:string;count:number}[]){
    const store=this.store!;
    for(const c of cost){
      let due=c.count;
      for(const side of [store.inventory,store.warehouse]){
        const take=Math.min(due,side[c.item]??0);if(!take)continue;
        due-=take;if(side[c.item]===take)delete side[c.item];else side[c.item]-=take;
      }
    }
  }
  private refund(cost:{item:string;count:number}[]){
    const store=this.store!,economy=this.project.economy!,inventory={...store.inventory},warehouse={...store.warehouse};
    for(const c of cost){
      const side=accepts(inventory,this.inventorySlots(),c.item)?inventory:accepts(warehouse,this.warehouseSlots(),c.item)?warehouse:undefined;
      if(!side)throw Error('Sem espaço para devolver o material.');
      side[c.item]=(side[c.item]??0)+c.count;
    }
    store.inventory=inventory;store.warehouse=warehouse;
  }
  private plantedPiece(at:Point){return this.planted.find(p=>p.mapId===this.mapId&&key(p)===key(at)&&!!this.project.economy?.items.find(i=>i.id===p.item)?.piece);}
  /** Something the player built on this cell: a piece or painted ground. */
  pieceAt(at:Point){return !!this.plantedPiece(at)||!!this.paintAt(at);}
  /** Why this piece cannot go here; empty when it can. */
  pieceProblem(item:string,at:Point):string{
    if(this.store&&this.brushes().some(b=>b.id===item))return this.brushProblem(item,at);
    const def=this.pieces().find(i=>i.id===item),store=this.store,map=this.map;
    if(!def||!store)return 'Esta peça não está disponível.';
    if(this.room(this.kindOf(item))<1)return this.full(this.kindOf(item));
    if(!validPoint(at,map.width,map.height))return 'Escolha um ponto dentro do mapa.';
    if(this.doors().some(d=>key(d)===key(at)))return 'A porta precisa ficar livre.';
    if(!this.soilTakes(item,at))return 'Isso não cresce neste chão.';
    if(!this.clearGround(at))return 'Escolha um chão livre.';
    if(def.piece!.shape!=='gate'&&!this.doorsOpen(this.doors(),[at]))return 'Isso fecharia o caminho até uma porta.';
    return this.lackProblem(def.piece!.cost);
  }
  /** Builds a piece, paying from the inventory first and then from the warehouse. */
  placePiece(item:string,at:Point){
    const problem=this.pieceProblem(item,at);if(problem)throw Error(problem);
    const brush=this.brushes().find(b=>b.id===item);
    this.changesOf();this.giveWay([at]);
    if(brush){(this.painted[this.mapId]??={})[at.y*this.map.width+at.x]=brush.id;this.pay(brush.cost);this.remap();return brush.id;}
    const def=this.pieces().find(i=>i.id===item)!,placed=this.newPlaced(item,at);
    this.planted.push(placed);this.pay(def.piece!.cost);this.remap();return placed.id;
  }
  /** Takes down what was built on this cell and gives all its materials back: the piece first, then the ground under it. */
  removePiece(at:Point){
    const p=this.plantedPiece(at),economy=this.project.economy;if(!this.store||!economy)return false;
    if(p){
      if(this.openOrder(p.id))throw Error('Espere o serviço terminar para remover.');
      this.refund(economy.items.find(i=>i.id===p.item)!.piece!.cost);this.removePlaced(p);this.remap();return true;
    }
    const id=this.paintAt(at);if(!id)return false;
    if(this.material(this.brushes().find(b=>b.id===id)?.material)?.deck&&[this.position,...this.sim.entities].some(e=>key(e)===key(at)))throw Error('Tem alguém na ponte.');
    this.refund(this.brushes().find(b=>b.id===id)?.cost??[]);
    delete this.painted[this.mapId][at.y*this.map.width+at.x];this.remap();return true;
  }
  /** Rectangle selection is normalized and bounded. Skip invalid tiles instead of changing terrain. */
  areaCells(a:Point,b:Point):Point[]{
    // Nothing is offered or ordered under closed fog.
    const fogs=this.fogClosed().map(f=>fogGrid(f,this.map.width,this.map.height));
    const map=this.map,x0=Math.max(0,Math.min(a.x,b.x)),x1=Math.min(map.width-1,Math.max(a.x,b.x)),y0=Math.max(0,Math.min(a.y,b.y)),y1=Math.min(map.height-1,Math.max(a.y,b.y));
    if(![x0,x1,y0,y1].every(Number.isInteger)||(x1-x0+1)*(y1-y0+1)>100)throw Error('Selecione até 100 espaços por ordem.');
    const out:Point[]=[];for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(!fogs.some(f=>inFog(f,x,y)))out.push({x,y});return out;
  }
  /** How many more of this kind fit on the island. */
  private room(kind:'placed'|'painted'|'flowers'|'fences'){
    const most=this.project.settings?.limits?.[kind];if(!most)return Infinity;
    return most-this.used(kind);
  }
  /** What already counts against a ceiling. With ceilings of their own for flowers and fences, the
   * island's own grass, paths and flowers count too, so clearing and building again gains nothing. */
  used(kind:'placed'|'painted'|'flowers'|'fences'):number{
    const limits=this.project.settings?.limits,whole=!!(limits?.flowers||limits?.fences);
    if(kind==='painted')return whole?(this.map.overlays??[]).filter(Boolean).length:Object.values(this.painted).reduce((n,cells)=>n+Object.keys(cells).length,0);
    if(!whole)return kind==='placed'?this.planted.length:0;
    // Cut scenery flowers still count: clearing the island's own flowers never frees room for new ones.
    if(kind==='flowers')return (this.map.packProps??[]).filter(p=>this.flowery(p.pack,p.prop)).length+Object.values(this.clearedProps).reduce((n,cells)=>n+cells.length,0);
    const fence=this.planted.filter(p=>this.project.economy?.items.find(i=>i.id===p.item)?.piece?.group==='cercado').length;
    if(kind==='fences')return fence;
    const flowers=this.planted.filter(p=>this.kindOf(p.item)==='flowers').length;
    return this.planted.length-fence-flowers;
  }
  private flowery(pack:string,prop:string){
    return !!this.project.settings?.limits?.flowerProps?.some(p=>p===pack+':'+prop||p===pack+':*');
  }
  /** Which ceiling a thing put down counts against. */
  private kindOf(item:string):'placed'|'flowers'|'fences'{
    const limits=this.project.settings?.limits,def=this.project.economy?.items.find(i=>i.id===item);
    if(limits?.fences&&def?.piece?.group==='cercado')return 'fences';
    if(limits?.flowers&&def?.placement?.stages.some(s=>this.flowery(s.pack,s.prop)))return 'flowers';
    return 'placed';
  }
  private full(kind:'placed'|'painted'|'flowers'|'fences'){
    const most=this.project.settings!.limits![kind];
    return kind==='placed'?`Limite de ${most} plantações e itens colocados.`:kind==='flowers'?`Limite de ${most} flores e cogumelos.`:kind==='fences'?`Limite de ${most} cercas e portões.`:`Limite de ${most} casas de caminho, grama e ponte.`;
  }
  preparationCells(a:Point,b:Point){
    return this.areaCells(a,b).filter(p=>this.groundMatches(p)&&this.clearGround(p)&&!this.covered(p)&&!this.onPath(p));
  }
  /** Tall grass and the like, still standing on this cell. */
  private covered(at:Point){const map=this.map;return !!this.project.economy?.groundClearing?.materials.includes(map.overlays?.[at.y*map.width+at.x]??'');}
  /** Nothing is dug where a path runs, painted by cells or drawn as a curve. */
  /** What a foot lands on in this cell. */
  surfaceAt(at:Point):'terra'|'grama'|'grama-alta'|'areia'|'madeira'|'agua'{
    const map=this.map,i=at.y*map.width+at.x,over=map.overlays?.[i];
    if(this.material(over)?.deck)return 'madeira';
    if(this.inShallows(at)||/:(agua|rio|mar|lago|water|poca|poça)$/.test(map.materials?.[i]??'')||this.weather!=='clear'&&puddleCell(at.x,at.y)&&/:(grama|grama-clara|musgo-escuro|terra|terra-agulhas|cascalho)$/.test(map.materials?.[i]??''))return 'agua';
    if(this.onPath(at))return 'terra';
    if(over?.endsWith(':grama-alta'))return 'grama-alta';
    const ground=map.materials?.[i]??'';
    return ground.endsWith(':areia')?'areia':/:(terra|lama|cascalho)/.test(ground)?'terra':'grama';
  }
  private onPath(at:Point){
    const map=this.map;
    return /caminho|path/.test(map.overlays?.[at.y*map.width+at.x]??'')||(map.paths??[]).some(path=>curveSamples(path.points).some(([x,y])=>
      Math.hypot(Math.max(at.x+.2-x,0,x-at.x-.8),Math.max(at.y+.2-y,0,y-at.y-.8))<path.width/2));
  }
  /** A scenery prop the scythe may take away (the plan's flower fields): never a resource, never a tree. */
  private clearableProp(at:Point,map:Scene=this.map){
    const listed=this.project.economy?.groundClearing?.props;if(!listed?.length)return;
    return (map.packProps??[]).find(p=>p.x===at.x&&p.y===at.y&&listed.some(r=>r===p.pack+':'+p.prop||r===p.pack+':*'));
  }
  clearingCells(a:Point,b:Point){
    if(!this.project.economy?.groundClearing)return [];
    return this.areaCells(a,b).filter(p=>{
      if(this.onPath(p))return false;
      if(this.covered(p))return this.clearGround(p);
      const scenery=this.clearableProp(p);
      return !!scenery&&this.clearGround(p,scenery.id);
    });
  }
  /** Orders the ground cover of the area to be cut, one cell at a time. */
  clearArea(agentId:string,a:Point,b:Point){
    this.actorCell(agentId);
    const clearing=this.project.economy?.groundClearing,stage=clearing&&this.project.economy?.items.find(i=>i.id===clearing.item)?.placement?.stages[0];
    if(!clearing||!stage?.removeOn)throw Error('Corte de mato não configurado.');
    this.roomForTask(agentId);
    const cells=this.clearingCells(a,b);if(!cells.length)throw Error('Não há grama alta aqui.');
    const placed=cells.map(at=>this.newPlaced(clearing.item,at));
    this.changesOf();this.giveWay(cells);this.planted.push(...placed);this.remap();
    this.addSteps(agentId,'rocar',placed.map(p=>({id:p.id,action:stage.removeOn!})),cells);return placed.length;
  }
  prepareArea(agentId:string,a:Point,b:Point){
    this.actorCell(agentId);
    const prep=this.project.economy?.groundPreparation,stage=prep&&this.project.economy?.items.find(i=>i.id===prep.item)?.placement?.stages[0];
    if(!prep||!stage?.advanceOn)throw Error('Preparo de solo não configurado.');
    this.roomForTask(agentId);
    const free=this.preparationCells(a,b);if(!free.length)throw Error('Selecione um chão livre que aceite plantação, fora do caminho.');
    const cells=free.slice(0,this.room('placed'));if(!cells.length)throw Error(this.full('placed'));
    const placed=cells.map(at=>this.newPlaced(prep.item,at));
    this.changesOf();this.giveWay(cells);this.planted.push(...placed);this.remap();
    this.addSteps(agentId,'preparar',placed.map(p=>({id:p.id,action:stage.advanceOn!})),cells);return placed.length;
  }
  /** `times` makes the same recipe that many times in one task. */
  orderPlacement(agentId:string,id:string,interaction:string,times=1){
    this.actorCell(agentId);
    const action=this.actionAt(id,interaction);
    if(!action)throw Error('Esta ação não está disponível agora.');
    if(this.actionsAt(id).some(a=>a.id===interaction&&a.fruitHarvest)&&!this.orchard.harvest(this.map,id,false).length)throw Error('Ainda não há frutas maduras nesta árvore.');
    // Recipes queue up one after the other at the same station, for the same resident.
    if(this.openOrder(id,action.recipe?agentId:undefined))throw Error('Já existe uma ordem para este item.');
    this.useObject(agentId,id,interaction,times);
  }
  /** One use of a thing on the map. Resting is not a task: it goes at once, and the tasks go on afterwards. */
  useObject(agentId:string,id:string,interaction:string,times=1){
    this.actorCell(agentId);
    if(interaction===this.rules.needs?.rest.interaction){
      this.suspend(agentId);this.sim.order({kind:'interact',agentId,objectId:id,interaction,priority:100});this.releaseHold();return;
    }
    const at=this.planted.find(p=>p.id===id&&p.mapId===this.mapId)??this.map.objects?.find(o=>o.id===id);
    if(!at)throw Error('Isso não está mais aqui.');
    const action=this.actionAt(id,interaction);
    const count=action?.recipe?Math.max(1,Math.min(MAX_BATCH,Math.floor(times)||1)):1;
    this.addSteps(agentId,interaction,Array.from({length:count},()=>({id,action:interaction})),[at],action?.recipe&&(!mixItems(interaction)||this.knows(this.mix(id,mixItems(interaction)!)!.key))?action.gives[0]?.item:undefined);
  }
  /** The shared stock's places: the project's number, once more for every warehouse built after the first. */
  warehouseSlots():number{
    const base=this.project.economy?.warehouse.slots??0,built=this.builds.filter(b=>b.done&&this.blueprint(b.building)?.opens==='warehouse').map(b=>this.blueprint(b.building)!);
    // A project with chests has no storage until one of them, or a warehouse, is built.
    if(!this.project.economy?.buildings?.some(b=>b.slots))return base*Math.max(1,built.length);
    return built.reduce((n,def)=>n+(def.slots??base),0);
  }
  /** The economy as it stands now, for what moves things in and out of the stock. */
  private stocked(){const e=this.project.economy!;return {...e,inventory:{...e.inventory,slots:this.inventorySlots()},warehouse:{...e.warehouse,slots:this.warehouseSlots()}};}
  /** Places in the inventory, counting the pockets bought. */
  inventorySlots():number{
    const e=this.project.economy;if(!e)return 0;
    const more=(e.shop?.shelf?.upgrades??[]).reduce((n,u)=>n+(u.kind==='pockets'?(u.add??0)*(this.store?.upgrades?.[u.id]??0):0),0);
    return e.inventory.slots+more;
  }
  /** What the shelf of the rare currency holds now. */
  shelfOffers(drawn:(id:string)=>boolean=()=>false){
    if(!this.project.economy||!this.store)return [];
    return shelfOffers(this.project.economy,this.store,this.houseCatalog.items,{day:this.changes.day,fullMoon:this.fullMoon,storm:this.weather==='storm',drawn,
      blocked:kind=>kind==='map'?this.mapBlocked():kind==='recipe'&&!this.secretRecipe()?'Nada novo por agora: descubra mais ingredientes':undefined,
      available:from=>available(this.milestoneRules,this.milestones,from)});
  }
  /** Pays for an offer and hands it over; tells what was learnt or marked, for the screen. */
  buyShelf(id:string,drawn?:(id:string)=>boolean):{recipe?:string;map?:true}{
    const store=this.store,shelf=this.project.economy?.shop?.shelf,offer=this.shelfOffers(drawn).find(o=>o.id===id);
    if(!store||!shelf||!offer)throw Error('Essa oferta não está na prateleira.');
    if(offer.off)throw Error(offer.off+'.');
    const have=store.money[shelf.currency]??0,name=this.project.economy!.currencies.find(c=>c.id===shelf.currency)?.name??shelf.currency;
    if(have<offer.price)throw Error(`Faltam ${offer.price-have} ${name.toLowerCase()}.`);
    const upgrade=shelf.upgrades.find(u=>u.id===id),told:{recipe?:string;map?:true}={};
    // Whatever cannot be handed over throws before anything is paid.
    if(upgrade?.kind==='item'){
      const item=upgrade.item!;if(!store.inventory[item]&&Object.values(store.inventory).filter(n=>n>0).length>=this.inventorySlots())throw Error('O Inventário está cheio.');
      store.inventory[item]=(store.inventory[item]??0)+1;
    }else if(upgrade?.kind==='recipe'){told.recipe=this.secretRecipe()!.id;this.learnRecipe(told.recipe);}
    else if(upgrade?.kind==='map'){this.buryChest();told.map=true;}
    else if(upgrade?.kind==='animal'){
      const list=farmSpecies(this.project.settings?.farmAnimals),sp=upgrade.animal??list[Math.floor(Math.random()*list.length)]?.id,def=sp?this.farmSpeciesOf(sp):undefined;
      if(!sp||!def)throw Error('Espécie de fazenda desconhecida.');
      const at=this.animalSpot(def);if(!at)throw Error('Não há lugar para o animal perto de você.');
      const made=this.addFarmAnimal(sp,at),rares=def.variants.filter(v=>v.rarity==='rare'),pick=rares[Math.floor(Math.random()*rares.length)]??def.variants[0],live=this.farm.find(x=>x.id===made.id);
      if(live){live.variant=pick.id;live.pattern=pick.pattern;live.rarity=pick.rarity;}
    }
    else if(upgrade?.kind==='invite'){
      const visits=this.project.settings?.visitors;
      if(!visits||!this.welcomes(visits))throw Error('A ilha não pode receber visita agora.');
      const pool=this.away.filter(who=>!!this.definition(who));
      if(!pool.length)throw Error('Não há ninguém esperando para ser convidado.');
      this.invite=pickCells(this.project.id+':invite:'+this.changes.day,pool.map((_,i)=>i),Math.min(3,pool.length)).map(i=>pool[i]);
    }
    if(upgrade?.weekly)(store.weekly??={})[id]=weekOf(this.changes.day);
    store.money[shelf.currency]=have-offer.price;
    if(offer.item)this.houses.stock[offer.item]=(this.houses.stock[offer.item]??0)+1;
    else if(upgrade?.kind==='rain')store.rainDay=this.changes.day+1;
    else if(upgrade?.kind==='pockets')(store.upgrades??={})[id]=(store.upgrades?.[id]??0)+1;
    return told;
  }
  /** The possible next visitors of a bought bottle invitation, for the player to pick one. */
  inviteView(){return this.invite?.map(id=>({id,name:this.names[id]??this.definition(id)?.name??id}));}
  /** Chooses who comes on the next boat; false when that name is not one of the three. */
  chooseInvite(id:string){
    if(!this.invite?.includes(id))return false;
    this.visits.promised=id;this.visits.next=this.day+1;this.invite=undefined;return true;
  }
  /** A dish not in the book yet whose place stands on the island and whose ingredients were all found before. */
  private secretRecipe(){
    const pot=this.rules.pot,done=this.progress.done;if(!pot)return;
    this.seedCollection();
    const here=new Set([...(this.map.objects??[]).map(o=>o.type),...this.planted.filter(p=>p.mapId===this.mapId).map(p=>this.typeOf(p.id))].flatMap(t=>pot.stations[t??'']??[]));
    const pool=pot.recipes.filter(r=>!done['prato:'+r.id]&&!done['receita:'+r.id]&&here.has(r.place)&&r.needs.every(n=>this.collection['item:'+n.item]));
    return pool[pickCells(this.project.id+':secret:'+weekOf(this.changes.day),pool.map((_,i)=>i),1)[0]];
  }
  /** What a resident has learnt, for the sheet. */
  trainingOf(id:string){
    const agent=this.sim.agentsView[id];if(!agent)return;
    const t=agent.train??newTraining(),talent=this.sim.talents[id];
    return {xp:t.xp,need:barNeed(t.bars),points:t.points,trades:TRADES.map(k=>({id:k.id,name:k.name,...tradeView(t,k.id,talent)})),
      abilities:chosenAbilities(t).map(a=>({id:a.id,name:a.name,detail:a.detail})),
      choices:pendingChoices(t,talent).map(c=>({trade:c.trade,tradeName:c.tradeName,level:c.level,
        options:c.options.map(o=>({id:o.id,name:o.name,detail:o.detail}))}))};
  }
  /** Pours some of a resident's points into one trade; returns how many went. */
  train(id:string,trade:string,amount:number):number{
    const agent=this.sim.agentsView[id];if(!agent?.train)return 0;
    const next=structuredClone(agent),n=pour(next.train!,trade,amount,this.sim.talents[id]);
    if(n)this.sim.setAgent(id,next);
    return n;
  }
  /** Confirms a permanent ability choice; false when it is not pending. No redistribution. */
  chooseAbility(id:string,trade:string,level:2|4,ability:string):boolean{
    const agent=this.sim.agentsView[id];if(!agent?.train)return false;
    const next=structuredClone(agent),ok=chooseAbility(next.train!,trade,level,ability,this.sim.talents[id]);
    if(ok)this.sim.setAgent(id,next);
    return ok;
  }
  /** Task-queue spaces of a resident: base, a finished building, a milestone and the Trabalhador nato ability. */
  taskSlotsOf(id:string){
    const done=new Set(this.builds.filter(b=>b.done).map(b=>b.building));
    return residentTaskSlots(this.project.settings?.tasks,{done,reached:this.milestones.reached,bonus:this.sim.mods(id).queue,
      soon:n=>!!this.milestoneRules?.list[n-1]?.soon,open:everythingOpen(this.milestoneRules,this.milestones)});
  }
  /** Continuous gathering around a spot opens with the configured building (the bench); testing: always. */
  continuousGatherReady(){
    const rule=this.project.settings?.tasks?.continuous;if(!rule)return true;
    return everythingOpen(this.milestoneRules,this.milestones)||this.builds.some(b=>b.done&&b.building===rule.building);
  }
  /** The player's own marks on the map. */
  pins(){return this.marks.filter(p=>p.mapId===this.mapId).map(p=>({...p}));}
  pin(at:Point,name=''){
    const map=this.map;if(!validPoint(at,map.width,map.height))throw Error('Escolha um ponto dentro do mapa.');
    if(this.marks.length>=30)throw Error('Já são 30 alfinetes. Tire algum.');
    let n=1;while(this.marks.some(p=>p.id==='alfinete-'+n))n++;
    const id='alfinete-'+n,clean=name.trim().slice(0,32);
    this.marks.push({id,mapId:this.mapId,x:at.x,y:at.y,...(clean?{name:clean}:{})});
    return id;
  }
  renamePin(id:string,name:string){
    const mark=this.marks.find(p=>p.id===id);if(!mark)return false;
    const clean=name.trim().slice(0,32);if(clean)mark.name=clean;else delete mark.name;
    return true;
  }
  unpin(id:string){this.marks=this.marks.filter(p=>p.id!==id);}
  /** The hidden level of the place, and how far the next one is. */
  experience(){
    const rules=this.project.settings?.progress;if(!rules)return undefined;
    const level=levelOf(rules,this.progress.xp);return {level,xp:this.progress.xp,next:rules.levels[level]};
  }
  private credit(kind:string,what=''){
    const rules=this.project.settings?.progress;if(!rules)return 0;
    const before=levelOf(rules,this.progress.xp),gained=gain(rules,this.progress,kind,what);
    if(!this.metricsMuted)this.metrics.xpGained(kind,gained,this.metricsStamp());
    const after=levelOf(rules,this.progress.xp);return after>before?after:0;
  }
  /** The first fish of each kind earns the reward the project sets for its rarity. */
  private discover(events:GameEvent[]){
    const rule=this.project.economy?.rewards?.firstCatch,store=this.store;if(!rule||!store)return;
    const orders=this.sim.ordersView;
    for(const e of events){
      if(e.type!=='order.done')continue;
      const o=orders.find(x=>x.seq===e.seq);if(o?.input.kind!=='fish')continue;
      const who=o.assignee??o.input.agentId,caught=events.find(x=>x.type==='items.collected'&&x.entityId===who);
      const id=caught?.type==='items.collected'?caught.items[0]?.item:undefined;
      const def=id?this.project.economy!.items.find(i=>i.id===id):undefined;
      if(!def||(store.caught??=[]).includes(def.id))continue;
      store.caught.push(def.id);
      store.money[rule.currency]=(store.money[rule.currency]??0)+rule[def.rarity??'comum'];
    }
  }

  /** One find for the collection book, on the day it happened. */
  private found(key:string,amount=1,seen=false){
    if(!discoverIn(this.collection,key,this.changes.day,amount))return;
    if(seen)this.collection[key].seen=true;
    if(this.metricsLive&&!this.metricsMuted&&this.metrics.collectionFound(key,this.metricsStamp()))
      this.run.record({day:this.day,hour:this.hour,tick:this.runTick,actor:'player',kind:'collection.'+key,mapId:this.mapId});
  }
  private foundSeen(key:string,amount=1){this.found(key,amount,true);}
  /** What is already in hand, in bags, caught or known counts as found: old saves lose nothing. */
  private seedCollection(){
    const bags=[this.store?.inventory??{},this.store?.warehouse??{},...Object.values(this.carried).map(a=>a.inventory??{})];
    for(const sim of this.sims.values())for(const a of Object.values(sim.agentsView))bags.push(a.inventory??{});
    for(const bag of bags)for(const [item,n] of Object.entries(bag))if(n>0&&!this.collection['item:'+item])this.foundSeen('item:'+item,n);
    for(const item of this.store?.caught??[])if(!this.collection['item:'+item])this.foundSeen('item:'+item);
    for(const key of Object.keys(this.progress.done)){
      // Only a dish actually made unlocks its recipe; `receita:` is just a hint learnt.
      if(key.startsWith('prato:')){const id=key.slice(key.indexOf(':')+1);if(!this.collection['recipe:'+id])this.foundSeen('recipe:'+id,this.progress.done[key]);}
    }
    // Old saves may carry pot recipes seeded as found before they were ever made
    // (known/allKnown in the project, or a learnt hint). Without a made dish, relock.
    for(const r of this.rules.pot?.recipes??[])
      if(!this.progress.done['prato:'+r.id])delete this.collection['recipe:'+r.id];
    for(const p of this.planted){
      const stage=stageOf(this.project.economy,p);
      if(stage&&(p.stage>0||(this.project.economy?.items.find(i=>i.id===p.item)?.placement?.stages.length??1)===1)){
        const key=natureKey(stage.pack,stage.prop);if(!this.collection[key])this.foundSeen(key);
      }
    }
  }
  /** Finished work discovers: what it gave, the recipe it made and the piece it touched.
   * Seeing or ordering is not enough; a cancelled or failed order never reaches here. */
  private collectFinds(events:GameEvent[]){
    for(const e of events)if(e.type==='items.collected')for(const got of e.items)this.found('item:'+got.item,got.count);
    const orders=this.sim.ordersView;
    for(const e of events){
      if(e.type!=='order.done')continue;
      const o=orders.find(x=>x.seq===e.seq);if(!o)continue;
      if(o.input.kind==='fish')continue; // the catch already arrived as items.collected
      if(o.input.kind!=='interact')continue;
      const input=o.input,action=this.actionAt(input.objectId,input.interaction);
      if(action?.recipe)this.found('recipe:'+action.id);
      for(const got of action?.gives??[])this.found('item:'+got.item,got.count);
      // The piece of scenery itself, by origin: flowers and mushrooms give the same generic item.
      const placed=this.planted.find(p=>p.id===input.objectId);
      const stage=placed&&stageOf(this.project.economy,placed);
      if(stage)this.found(natureKey(stage.pack,stage.prop));
      if(input.objectId.startsWith('tag-p-')){
        const id=input.objectId.slice(6);
        const piece=[...this.allMaps().flatMap(m=>m.packProps??[]),...Object.values(this.changes.maps).flatMap(c=>c.addedProps??[])].find(p=>p.id===id);
        if(piece)this.found(natureKey(piece.pack,piece.prop));
      }
    }
    this.seedCollection();
  }
  /** A cheap stamp so an open book redraws when something new is found. */
  /** Whether this material has ever been in hand (the collection book knows). */
  knownItem(item:string){return !!this.collection['item:'+item];}
  get collectionStamp(){return Object.values(this.collection).reduce((n,f)=>n+f.count,0)+':'+Object.keys(this.collection).length;}
  /** The whole book: items, recipes and nature, known or still a silhouette. */
  collectionBook():CollectionEntry[]{
    this.seedCollection();
    const items=this.project.economy?.items??[],byId=new Map(items.map(i=>[i.id,i]));
    const entry=(key:string,rest:Omit<CollectionEntry,'key'|'known'|'count'|'number'>):CollectionEntry=>{
      const found=this.collection[key];return {key,number:0,...rest,known:!!found,count:found?.count??0,day:found?.day,isNew:!!found&&found.seen===false};};
    const itemEntries=items.filter(i=>!i.piece).map(i=>{
      const group=itemGroup(i);
      return entry('item:'+i.id,{tab:'items',group,name:i.name,type:itemType(group),
        description:itemDescription(i),icon:i.icon,image:i.image,ref:i.id});
    });
    const recipes=new Map<string,CollectionEntry>();
    const addRecipe=(id:string,label:string,item:string,needs:{item:string;count:number}[],potRecipe=false)=>{
      if(recipes.has(id))return;
      const out=byId.get(item),known=potRecipe?this.knows(id):!!this.collection['recipe:'+id];
      const e=entry('recipe:'+id,{tab:'recipes',group:'recipes',name:label,type:'Receita',
        description:out?itemDescription(out):'Uma receita da comunidade.',icon:out?.icon??'📖',image:out?.image,ref:item,
        needs:needs.map(n=>({id:n.item,name:byId.get(n.item)?.name??n.item,icon:byId.get(n.item)?.icon??'📦',image:byId.get(n.item)?.image,count:n.count}))});
      e.known=known;if(known&&!e.count)e.count=1;recipes.set(id,e);
    };
    for(const r of this.rules.pot?.recipes??[])addRecipe(r.id,r.label,r.item,r.needs,true);
    for(const type of this.rules.objectTypes)for(const a of type.interactions)if(a.recipe&&a.gives[0])
      addRecipe(a.id,a.label,a.gives[0].item,a.requires);
    const nature=natureCatalog(this.project.packs??[]).map(({pack,def,group})=>
      entry(natureKey(pack,def.id),{tab:'nature',group,name:def.name,type:natureType(group),
        description:def.description??'Parte da natureza da ilha.',icon:group==='trees'?'🌳':group==='flowers'?'🌸':group==='mushrooms'?'🍄':'🐚',
        ref:pack+':'+def.id}));
    // Number by catalog order inside each tab, then show alphabetically; filters keep the number.
    const numbered=(list:CollectionEntry[])=>list.map((e,i)=>({...e,number:i+1}))
      .sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
    const all=[...numbered(itemEntries),...numbered([...recipes.values()]),...numbered(nature)];
    const rules=this.milestoneRules;
    for(const e of all){
      if(e.tab==='items'&&e.ref){
        const from=rules?.offers?.[e.ref],when=rules?.when?.[e.ref],offer=this.project.economy?.shop?.offers.find(o=>o.item===e.ref);
        const origin=this.originOf('offer:'+e.ref)??this.originOf('house:'+e.ref);
        const bits=[offer?'Loja':undefined,origin?this.safeOriginLabel(origin):from&&from>1?`marco ${from}`:undefined,when?.seasons?.length?when.seasons.join(', '):undefined,when?.night?'à noite':when?.night===false?'de dia':undefined,when?.rain?'na chuva':undefined].filter(Boolean);
        e.source=bits.length?bits.join(' · '):'Coleta, fabricação ou exploração';e.hint='Algo ainda por descobrir.';
      }else if(e.tab==='recipes'){e.source='Fazendo a receita';e.hint='Uma receita ainda por descobrir.';}
      else{e.source='Exploração da ilha';e.hint='Algo da natureza ainda por descobrir.';}
      if(!e.known){e.name='???';e.description=e.hint!;e.needs=undefined;}
    }
    return all;
  }
  /** Jornada da Ilha: discoveries timeline + collection novelty, from the save. */
  journeyView(){
    const book=this.collectionBook();
    const discoveries=book.filter(e=>e.known).map(e=>({key:e.key,tab:e.tab,name:e.name,icon:e.icon,image:e.image,day:e.day??0,isNew:!!e.isNew,source:e.source}))
      .sort((a,b)=>b.day-a.day||a.name.localeCompare(b.name,'pt-BR'));
    const steps=Object.entries(this.firstSteps.learnt??{}).map(([id,day])=>({key:'step:'+id,tab:'steps' as const,name:FIRST_STEP_NAMES[id as FirstStep]??('Primeiro passo '+id),icon:FIRST_STEP_HINTS[id as FirstStep]?.icon??'🌱',image:undefined,day,isNew:false,source:'Aprendido fazendo'}));
    // The bench opens the whole early progression: fabrication, the second task and surrounding gathering.
    const parts=this.firstSteps.parts??{};
    const early=[
      ...(parts.bench?[{key:'step:bench',tab:'steps' as const,name:'Agora podemos fabricar!',icon:'🔨',image:undefined,day:parts.bench,isNew:false,source:'Primeira bancada pronta'}]:[]),
      ...(parts.areaOrdered?[{key:'step:area',tab:'steps' as const,name:'Coleta por área',icon:'🧺',image:undefined,day:parts.areaOrdered,isNew:false,source:'Primeira ordem por área'}]:[])];
    const miles=(this.milestoneRules?.list??[]).slice(0,this.milestones.reached).map((m,i)=>({key:'milestone:'+(i+1),tab:'milestones' as const,name:m.name,icon:m.icon??'🏁',image:m.image,day:this.milestones.reachedDay?.[String(i+1)]??0,isNew:this.milestones.news===i+1,source:'Marco da ilha'}));
    // Intermediate achievements/discoveries: only what was obtained ever
    // enters the timeline, so a secret one cannot leak before it happens.
    const pendingNews=new Set(pendingProgressNews(this.milestones));
    const progress=(kind:'achievements'|'discoveries',tab:'achievements'|'discoveries',label:string,icon:string)=>
      [...this.obtainedProgress(kind)].flatMap(([id,day])=>{
        const def=this.progressDefs(kind).find(d=>d.id===id);if(!def)return [];
        const key=(kind==='achievements'?'achievement':'discovery')+':'+id;
        return [{key,tab,name:def.name,icon:def.icon??icon,image:def.image,day,isNew:pendingNews.has(key),source:label}];});
    const timeline=[...discoveries,...steps,...early,...miles,
      ...progress('achievements','achievements','Conquista','🏆'),
      ...progress('discoveries','discoveries','Descoberta','🔭')].sort((a,b)=>b.day-a.day);
    const groups=new Map<string,{tab:string;group:string;known:number;total:number}>();
    for(const e of book){const k=e.tab+':'+e.group,g=groups.get(k)??{tab:e.tab,group:e.group,known:0,total:0};g.total++;if(e.known)g.known++;groups.set(k,g);}
    return {timeline,collection:{known:book.filter(e=>e.known).length,total:book.length,newCount:book.filter(e=>e.isNew).length,groups:[...groups.values()]}};
  }
  seenCollection(){for(const f of Object.values(this.collection))if(f.seen===false)f.seen=true;}
  private get milestoneRules(){return this.project.settings?.milestones;}
  private originOf(key:string):OriginLike|undefined{return this.milestoneRules?.origins?.[key] as OriginLike|undefined;}
  /** Achievement/discovery definitions, whether the core lists them or keys them by id. */
  private progressDefs(kind:'achievements'|'discoveries'):ProgressDefLike[]{
    const raw=this.milestoneRules?.[kind] as unknown;
    if(Array.isArray(raw))return raw as ProgressDefLike[];
    if(raw&&typeof raw==='object')return Object.entries(raw as Record<string,object>).map(([id,def])=>({id,...def}) as ProgressDefLike);
    return [];}
  /** Obtained achievements/discoveries as id -> day, tolerating the core's state shape. */
  private obtainedProgress(kind:'achievements'|'discoveries'):Map<string,number>{
    const raw=this.milestones[kind] as unknown,out=new Map<string,number>();
    if(Array.isArray(raw))for(const entry of raw){
      if(typeof entry==='string')out.set(entry,0);
      else if(entry&&typeof entry==='object'){const e=entry as {id?:string;day?:number};if(e.id)out.set(e.id,e.day??0);}}
    else if(raw&&typeof raw==='object')for(const [id,day] of Object.entries(raw as Record<string,unknown>))
      out.set(id,typeof day==='number'?day:0);
    return out;}
  /** Origin label safe to show: future and unobtained secrets stay generic. */
  private safeOriginLabel(origin:OriginLike):string{
    if(origin.source==='future')return 'Ainda não descoberto.';
    const ref=origin.ref??origin.achievement??origin.discovery??origin.of??origin.id;
    const kind=origin.source==='achievement'?'achievements':origin.source==='discovery'?'discoveries':undefined;
    if(kind&&ref){
      const def=this.progressDefs(kind).find(d=>d.id===ref);
      if(def?.secret&&!this.obtainedProgress(kind).has(ref))return 'Ainda não descoberto.';}
    return originLabel(origin as never)||'Ainda não descoberto.';}
  /** Honest locked message fragment: only a milestone origin may say "marco N". */
  private lockedFragment(key:string,from:number|undefined):string{
    const origin=this.originOf(key);
    if(origin&&origin.source!=='milestone'){
      const label=this.safeOriginLabel(origin);
      return /[.!?]$/.test(label)?label:label+'.';}
    return from!==undefined?`libera no marco ${from}.`:'ainda não descoberto.';}
  /** Counts what was done and moves on to the next milestone when its goals are met. */
  private achieve(events:GameEvent[]){
    const rules=this.milestoneRules;if(!rules)return;
    const state=this.milestones,done=events.flatMap(e=>e.type==='order.done'?[e.seq]:[]);
    if(done.length){
      const orders=this.sim.ordersView,tally=(name:string,n=1)=>{state.tally[name]=(state.tally[name]??0)+n;};
      const defs=new Map((this.project.economy?.items??[]).map(i=>[i.id,i]));
      const foods=new Set([...defs.values()].filter(i=>i.eat).map(i=>i.id));
      // Improved tools are the stepped tools of rules.toolLevels (step 2 and up).
      const stepped=new Set(Object.values(this.rules.toolLevels??{}).flatMap(steps=>steps.map(s=>s.item)));
      for(const seq of done){
        const input=orders.find(x=>x.seq===seq)?.input;if(input?.kind!=='interact')continue;
        // Every harvest counts: bushes, flowers, garden crops and tree fruit alike.
        if(input.interaction==='harvest'||input.interaction.startsWith('colher'))tally('harvest');
        const items=mixItems(input.interaction),mix=items&&this.mix(input.objectId,items);
        const action=mix?.interaction??this.actionAt(input.objectId,input.interaction)??this.rules.objectTypes.flatMap(t=>t.interactions).find(i=>i.id===input.interaction),out=action?.recipe?action.gives[0]?.item:undefined;
        // A made-up dish counts once, however rich it came out.
        const dish=mix?.kind==='improvised'?mix.key:out;
        if(out&&dish&&foods.has(out)){tally('dishes');if(!state.dishes.includes(dish))state.dishes.push(dish);}
        // Crafting tallies: anything a recipe makes that is not a dish, tools among them,
        // and stepped (improved) tools on their own. Units made, not orders.
        else if(out&&action?.recipe){const made=action.gives[0]?.count??1;tally('crafted',made);
          if(defs.get(out)?.category==='tool')tally('tools',made);
          if(stepped.has(out))tally('toolUpgrades',made);}
      }
    }else if(!events.length&&++this.idleTicks%20)return;
    // Instrumentation (P127): goals met before the minimum day are stamped here, so the
    // wait that is only the calendar can be told apart from the wait for the goals.
    const measure=(g:Goal)=>this.measure(g),next=rules.list[state.reached];
    if(next&&!next.soon&&milestoneGoalsDone(next,measure))
      this.metrics.milestoneGoalsDone(state.reached+1,next.day??0,this.metricsStamp());
    const before=state.reached;
    if(advance(rules,state,measure,this.changes.day).length){
      state.reachedDay??={};
      for(let n=before+1;n<=state.reached;n++){
        state.reachedDay[String(n)]=this.changes.day;
        this.metrics.milestoneReached(n,rules.list[n-1]?.day??0,this.metricsStamp());
        const entry=this.metrics.state.milestones?.[String(n)];
        this.run.record({day:this.day,hour:this.hour,tick:this.runTick,actor:'player',kind:'milestone.'+n,
          label:rules.list[n-1]?.name,mapId:this.mapId,
          data:{minDay:rules.list[n-1]?.day??0,goalsDoneDay:entry?.goalsDone?.day??this.day,
            calendarWaitMs:entry?.goalsDone&&entry.goalsDone.day<(rules.list[n-1]?.day??0)
              ?Math.max(0,this.metrics.activeMs-entry.goalsDone.activeMs):0}});
      }
      state.news=state.reached;this.grantMilestones(state.reached);
    }
    // Intermediate achievements/discoveries: the core marks them in the
    // persisted state, so each one (and its items) is handed over once,
    // never again after a reload.
    const unlocksBefore=new Set(state.unlocks??[]);
    const found=evaluateProgress(rules,state,measure,this.changes.day);
    for(const key of state.unlocks??[])if(!unlocksBefore.has(key)&&this.metrics.unlockGranted(key,this.metricsStamp()))
      this.run.record({day:this.day,hour:this.hour,tick:this.runTick,actor:'player',kind:'unlock.'+key,mapId:this.mapId});
    if(found.items&&Object.keys(found.items).length&&this.store&&this.project.economy)
      grantItems(this.store,{inventory:this.project.economy.inventory.slots,warehouse:this.project.economy.warehouse.slots},found.items);
    // Every simultaneous earning queues for its own announcement; keeping only
    // the first id here made the second discovery/achievement never pop up.
    queueProgressNews(state,found);
    for(const def of found.discoveries){
      this.metrics.earned('discoveries',def.id,this.metricsStamp());
      this.run.record({day:this.day,hour:this.hour,tick:this.runTick,actor:'player',kind:'discovery.'+def.id,label:def.name,mapId:this.mapId});
    }
    for(const def of found.achievements){
      this.metrics.earned('achievements',def.id,this.metricsStamp());
      this.run.record({day:this.day,hour:this.hour,tick:this.runTick,actor:'player',kind:'achievement.'+def.id,label:def.name,mapId:this.mapId});
    }
  }
  /** Hands over each reached milestone's grants exactly once. */
  private grantMilestones(upTo:number){
    const rules=this.milestoneRules;if(!rules)return;
    const state=this.milestones,from=state.granted??0,to=Math.min(upTo,rules.list.length);
    for(let n=from+1;n<=to;n++){
      const grants=rules.list[n-1]?.grants;
      if(grants&&this.store&&this.project.economy)
        grantItems(this.store,{inventory:this.project.economy.inventory.slots,warehouse:this.project.economy.warehouse.slots},grants);
    }
    if(to>from)state.granted=to;
    else state.granted??=Math.min(upTo,rules.list.length);
  }
  /** Every resident agent wherever they are: carried bags first, live sims win. */
  private agentsById():Map<string,Agent>{
    const out=new Map<string,Agent>(Object.entries(this.carried));
    for(const sim of this.sims.values())for(const [id,a] of Object.entries(sim.agentsView))out.set(id,a);
    const residentIds=new Set(this.residents().map(r=>r.id));
    if(residentIds.size)for(const id of [...out.keys()])if(!residentIds.has(id))out.delete(id);
    return out;
  }
  /** Skies and seasons lived through since day 1. Both are pure functions of the calendar
   *  (weather.ts/calendar.ts), so this is retroactive for old saves with no history stored. */
  private livedSkies(){
    const day=this.changes.day;
    if(this.skyCache?.day===day)return this.skyCache;
    const skies=new Set<string>(),seasons=new Set<string>(),rules=this.project.settings?.sky?.weather;
    for(let d=1;d<=day;d++){
      const season=this.seasonOf(d);if(season)seasons.add(season);
      if(rules)for(let h=0;h<24;h+=weatherPeriodHours(rules)){
        const w=weatherAt(this.project.id,d,h,rules,season);
        skies.add(w==='clear'&&cloudyAt(this.project.id,d,h,rules,season)?'cloudy':w);
      }
    }
    if(rules)skies.add(this.weather);
    return this.skyCache={day,skies,seasons};
  }
  private measure(goal:Goal):number{
    const store=this.store,ids=new Set(goal.items??[]);
    if(goal.kind==='built')return this.builds.filter(b=>b.done&&(!goal.of||b.building===goal.of)).length;
    if(goal.kind==='residents')return this.characters().length;
    if(goal.kind==='houses')return Object.values(this.houses.homes).filter(h=>h.level>=Number(goal.of??1)).length;
    if(goal.kind==='species')return store?.caught?.length??0;
    if(goal.kind==='dishes')return this.milestones.dishes.length;
    if(goal.kind==='tally')return this.milestones.tally[goal.of??'']??0;
    if(goal.kind==='placed')return this.planted.filter(p=>ids.has(p.item)).length;
    if(goal.kind==='collection')return Object.keys(this.collection).length;
    if(goal.kind==='animals')return this.farm.filter(a=>!goal.of||a.species===goal.of).length;
    if(goal.kind==='hearts'){
      const trust=[...this.agentsById().values()].map(a=>Math.round(trustOf(a.attributes)/1000*5));
      if(goal.of==='max')return Math.max(0,...trust);
      // Total earned hearts: friendship hearts between residents plus trust hearts beyond
      // the one every resident starts with, so a new game does not start already counting.
      return trust.reduce((n,h)=>n+Math.max(0,h-1),0)+Object.values(this.friends).reduce((n,f)=>n+heartsOf(f.points),0);
    }
    if(goal.kind==='skills'){
      const level=Number(goal.of??1),talents:Record<string,string>={};
      for(const sim of this.sims.values())Object.assign(talents,sim.talents);
      let n=0;
      for(const [id,a] of this.agentsById())for(const trade of TRADES)
        if(levelOfTrade(a.train,trade.id,talents[id])>=level)n++;
      return n;
    }
    if(goal.kind==='weather'){const {skies}=this.livedSkies();return goal.of?(skies.has(goal.of)?1:0):skies.size;}
    if(goal.kind==='seasons')return this.livedSkies().seasons.size;
    if(goal.kind==='decor'){
      const defs=new Map((this.project.economy?.items??[]).map(i=>[i.id,i]));
      const houses=Object.values(this.houses.homes).reduce((n,h)=>n+h.decor.length+Math.max(0,h.furniture.length-(h.kit?.length??0)),0);
      const pieces=this.planted.filter(p=>defs.get(p.item)?.piece?.tab==='decoracao').length;
      const brushes=new Map(this.brushes().map(b=>[b.id,b.tab]));
      const painted=Object.values(this.painted).reduce((n,cells)=>n+Object.values(cells).filter(id=>brushes.get(id)==='decoracao').length,0);
      return houses+pieces+painted;
    }
    // stock: named items, one category/collection group (`of`), or everything kept.
    const defs=new Map((this.project.economy?.items??[]).map(i=>[i.id,i]));
    const wanted=(id:string)=>ids.size?ids.has(id):!goal.of||defs.get(id)?.category===goal.of||(defs.get(id)&&itemGroup(defs.get(id)!)===goal.of);
    return [store?.inventory??{},store?.warehouse??{}].reduce((n,c)=>n+Object.entries(c).reduce((m,[id,q])=>m+(wanted(id)?q:0),0),0);
  }
  /** The milestones screen: each one with how far its goals are. */
  milestoneView(){
    const rules=this.milestoneRules;if(!rules)return;
    const state=this.milestones,goal=(g:Goal,required:boolean)=>({label:g.label,icon:g.icon,have:Math.min(g.count,this.measure(g)),count:g.count,required});
    return {news:state.news?{name:rules.list[state.news-1]?.name??'',unlocked:this.unlockedAt(state.news),unlocks:this.unlocksAt(state.news)}:undefined,reached:state.reached,open:everythingOpen(rules,state),day:this.changes.day,
      list:rules.list.map((m,i)=>{
        // Future beyond the next milestone is secret at the source: no name,
        // goals, unlocks or day leave the core, so no tooltip can spoil it.
        if(i>state.reached&&!everythingOpen(rules,state))return {name:'???',day:0,soon:false,done:false,secret:true,goals:[],unlocks:[]};
        return {name:m.name,icon:m.icon,image:m.image,day:m.day??0,soon:!!m.soon,done:i<state.reached,choose:m.choose,
        goals:[...(m.required??[]).map(g=>goal(g,true)),...(m.optional??[]).map(g=>goal(g,false))],
        unlocks:this.unlocksAt(i+1)};})};
  }
  /** What milestone `n` unlocks, grouped for the screen's chips and lines. */
  private unlocksAt(n:number){
    const rules=this.milestoneRules!,out:MilestoneUnlock[]=[];
    // Task-queue spaces earned at a milestone (settings.tasks.milestone).
    const queue=this.project.settings?.tasks?.milestone;
    if(queue?.from===n)out.push({kind:'tasks',label:'Tarefas',items:[`Fila com ${queue.slots} espaços`]});
    // Only a milestone origin is a milestone unlock: entries gated by an
    // achievement, a discovery or the future (the old marco 99) never list here.
    const of=(map:Record<string,number>|undefined,kind:string)=>Object.entries(map??{})
      .filter(([id,from])=>from===n&&(!this.originOf(kind+':'+id)||this.originOf(kind+':'+id)!.source==='milestone'))
      .map(([id])=>id);
    const buildings=of(rules.buildings,'building').map(id=>this.blueprint(id)?.name??id);
    if(buildings.length)out.push({kind:'buildings',label:'Construções',items:buildings});
    const offers=of(rules.offers,'offer').map(id=>this.project.economy?.shop?.offers.find(o=>o.item===id)?.name??id);
    if(offers.length)out.push({kind:'offers',label:'Na Loja',items:offers});
    const house=of(rules.house,'house').length;
    if(house)out.push({kind:'house',label:'Casa',items:[`${house} móveis, paredes e pisos`]});
    if(this.project.economy?.shop?.shelf?.from===n)out.push({kind:'shelf',label:'Loja',items:['Prateleira das conchas']});
    const nature=[...(rules.nature?.anthills===n?['Formigueiros pelo chão']:[]),...(rules.nature?.hives===n?['Colmeias nas árvores']:[])];
    if(nature.length)out.push({kind:'nature',label:'Natureza',items:nature});
    const grants=rules.list[n-1]?.grants;
    if(grants){const parts=Object.entries(grants).filter(([,q])=>q>0).map(([item,q])=>q>1?`${q} × ${this.itemName(item)}`:this.itemName(item));
      if(parts.length)out.push({kind:'grants',label:'Recebeu',items:parts});}
    return out;
  }
  private unlockedAt(n:number):string[]{
    return this.unlocksAt(n).map(u=>u.kind==='shelf'?u.items[0]:`${u.label}: ${u.items.join(', ')}`);
  }
  /** A notice was presented: `key` lowers only that news (a milestone popup must
   *  not erase a discovery/achievement not shown yet, and vice versa). Without a
   *  key the milestones screen was opened, so everything counts as seen. */
  seenMilestone(key?:string){
    if(key?.startsWith('discovery:')||key?.startsWith('achievement:')){seenProgressNews(this.milestones,key);return;}
    delete this.milestones.news;
    if(!key)seenProgressNews(this.milestones);
  }
  /** Every earned achievement/discovery not presented yet, in announcement order,
   *  for the central notifications queue to present one by one. */
  progressNews(){const rules=this.milestoneRules;if(!rules)return[];
    return pendingProgressNews(this.milestones).flatMap(key=>{
      const discovery=key.startsWith('discovery:'),id=key.slice(key.indexOf(':')+1);
      const def=(discovery?rules.discoveries:rules.achievements)?.find(d=>d.id===id);
      if(!def)return [];
      return [discovery
        ?{key,kind:'discovery' as const,title:'Descoberta: '+def.name,detail:def.description,icon:def.icon??'🔭'}
        :{key,kind:'top' as const,title:'Conquista: '+def.name,detail:def.description,icon:def.icon??'🏆'}];
    });}
  /** Read-only, compact state for AI inspection. No save mutation, no authored secrets beyond
   * the milestone view's own secrecy rule, and lists are bounded by the inspect registry. */
  inspectState(){
    const people=this.characters().map(c=>{const agent=this.sim.agentsView[c.id],cond=this.sim.condition(c.id);return {
      id:c.id,name:c.name,model:this.modelOf(c.id)?.id??null,x:+((c.x??0).toFixed(2)),y:+((c.y??0).toFixed(2)),activity:this.activityOf(c.id),
      inventory:agent?.inventory??{},locked:agent?.locked??{},needs:cond?{food:cond.food,energy:cond.energy,mood:cond.mood,trust:cond.trust,hungry:cond.hungry,tired:cond.tired,starving:cond.starving,exhausted:cond.exhausted,nowhereToRest:cond.nowhereToRest}:null,
      purse:this.purseOf(c.id),tasks:(this.duties[c.id]??[]).map(t=>({id:t.id,kind:t.kind,action:t.action,item:t.item??null,total:t.total,seq:t.seq,target:t.target,site:t.site??null,storing:!!t.storing,full:t.full??null}))};});
    return {
      residents:people,
      inventory:{store:this.store?structuredClone(this.store):null,slots:this.store?this.inventorySlots():null},
      tasks:Object.fromEntries(Object.entries(this.duties).map(([id,list])=>[id,list.map(t=>({id:t.id,kind:t.kind,action:t.action,item:t.item??null,total:t.total,seq:t.seq,target:t.target,site:t.site??null,storing:!!t.storing,full:t.full??null}))])),
      relationships:{friends:structuredClone(this.friends),bonds:{...this.bonds}},
      visitors:{current:this.visitor??null,mission:this.visitor?this.visitorMission():null,next:this.visits.next,joined:this.visits.joined,invite:this.invite??[]},
      construction:this.buildSites().map(b=>({id:b.id,building:b.building.id,name:b.building.name,done:b.done,paid:b.paid,progress:+b.progress.toFixed(3),team:b.team,needBuilders:b.needBuilders,missing:b.missing,hoursLeft:+b.hoursLeft.toFixed(2)})),
      economy:{store:this.store?structuredClone(this.store):null,purses:{...this.purses}},
      progression:{milestones:this.milestoneView()??null,firstSteps:structuredClone(this.firstSteps),progress:structuredClone(this.progress),collection:Object.keys(this.collection).length,metrics:this.progressionMetrics()},
      crops:this.planted.filter(p=>p.mapId===this.mapId).map(p=>({id:p.id,item:p.item,x:p.x,y:p.y,stage:p.stage??null,remaining:p.remaining??null})),
      animals:this.farmAnimals().map(a=>({id:a.id,species:a.species,x:+a.x.toFixed(2),y:+a.y.toFixed(2),home:a.home})),
      climate:{day:this.day,hour:+this.hour.toFixed(2),weather:this.weather,cloudy:this.cloudy,heatwave:this.heatwave,fullMoon:this.fullMoon,tide:this.tide,stormComing:this.stormComing},
      routines:people.map(p=>({id:p.id,activity:p.activity,night:this.nightOf(p.id)??null})),
    };
  }
  /** Organic first steps: one optional suggestion, learnt by doing, in any order. */
  private get firstStepsOn(){return this.project.settings?.firstSteps?.enabled!==false&&!!this.project.economy;}
  private learnStep(id:FirstStep){if(this.firstStepsOn&&learnFirstStep(this.firstSteps,id,this.changes.day))this.run.record({day:this.day,hour:this.hour,tick:this.runTick,actor:'player',kind:'first-step.'+id,mapId:this.mapId});}
  /** The HUD tells the game a screen was opened: looking in a bag is N03, milestones N08. */
  noteFirstStep(id:FirstStep){if(id==='N08')this.learnPart('houseSeen');else this.learnStep(id);}
  private learnPart(part:FirstStepPart){
    if(this.firstStepsOn&&learnFirstStepPart(this.firstSteps,part,this.changes.day))
      this.run.record({day:this.day,hour:this.hour,tick:this.runTick,actor:'player',kind:'first-step.part.'+part,mapId:this.mapId});}
  firstStepHint(){return this.firstStepsOn?nextFirstStep(this.firstSteps):undefined;}
  private seedFirstSteps(){
    if(!this.firstStepsOn)return;const r=this.project.settings?.firstSteps??{};
    const has=(item:string)=>!!this.collection['item:'+item];
    // Owning an item is not having given an order: N02 is never seeded.
    if(has(r.wood??'madeira')&&has(r.stone??'pedra'))this.learnStep('N04');
    if(this.builds.some(b=>b.done&&b.building===(r.bench??'bancada'))){
      this.learnPart('bench');
      // An old save with the bench and its product already did both halves.
      if(has(r.made??'tabua'))this.learnPart('madeAtBench');}
    const seed=(p:Placed)=>this.project.economy?.items.find(i=>i.id===p.item)?.category==='seed';
    if(this.planted.some(seed))this.learnPart('cropPlant');
    if(this.planted.some(p=>seed(p)&&(p.stage>0||p.remaining!==undefined)))this.learnPart('cropWater');
    if(this.builds.some(b=>b.done&&this.blueprint(b.building)?.house)){this.learnPart('houseSeen');this.learnPart('houseDone');}
  }
  private firstStepsTick(events:GameEvent[]){
    if(!this.firstStepsOn)return;const orders=this.sim.ordersView;
    for(const e of events){
      if(e.type!=='order.done')continue;const o=orders.find(x=>x.seq===e.seq);if(!o)continue;
      // N02: the first real order finished. A stroll order or an autonomous
      // snack does not count, and neither does merely owning an item.
      if(!o.auto&&o.input.kind!=='move')this.learnStep('N02');
      if(o.input.kind==='interact'){
        if((GATHER_KINDS.flatMap(k=>k.uses as readonly string[])).includes(o.input.interaction))this.learnPart('gathered');
        const benchIds=new Set(this.builds.filter(b=>b.done&&b.building===(this.project.settings?.firstSteps?.bench??'bancada')).map(b=>'tag-p-'+b.id));
        if(benchIds.has(o.input.objectId)&&this.actionAt(o.input.objectId,o.input.interaction)?.recipe)this.learnPart('madeAtBench');
        if(o.input.interaction==='regar')this.learnPart('cropWater');
                if(o.input.interaction===this.rules.needs?.rest.interaction||/comer|descansar|dormir/.test(o.input.interaction))this.learnStep('N07');
      }
    }
    // N07 also counts when it happens on its own: eating, resting, sleeping.
    if(!this.firstSteps.learnt.N07&&Object.keys(this.sim.agentsView).some(id=>
      this.sim.eating(id)||this.sim.restingAt(id)||this.daily?.view(id)?.asleep))this.learnStep('N07');
    this.seedFirstSteps();
  }
  /** The testing switch: everything available, or only what was reached. */
  openEverything(open:boolean){this.milestones.open=open;}
  /** A non-modal suggestion, using actual current materials rather than a timer. */
  discoveryGuide():DiscoveryHint|undefined{
    if(!this.firstStepsOn)return;
    const r=this.project.settings?.firstSteps??{},wood=r.wood??'madeira',stone=r.stone??'pedra',bench=r.bench??'bancada',def=this.blueprint(bench);if(!def)return;
    const people=Object.values(this.sim.agentsView),bags=people.map(a=>a.inventory??{}),own=this.store?.inventory??{},warehouse=this.store?.warehouse??{};
    const sum=(item:string)=>[own,warehouse,...bags].reduce((n,b)=>n+(b[item]??0),0),woodNeed=def.cost.find(c=>c.item===wood)?.count??0,stoneNeed=def.cost.find(c=>c.item===stone)?.count??0;
    const benchReady=this.builds.some(b=>b.done&&b.building===bench),benchPlanned=this.builds.some(b=>!b.done&&b.building===bench);
    const hint=discoveryHint(this.firstSteps,{wood,stone,woodNeed,stoneNeed,woodHave:sum(wood),stoneHave:sum(stone),bagReady:bags.some(b=>(b[wood]??0)>=woodNeed&&(b[stone]??0)>=stoneNeed),benchReady,benchPlanned,
      seed:(this.project.economy?.items??[]).some(i=>i.category==='seed'&&sum(i.id)>0),sellable:Object.entries(own).some(([i,n])=>n>0&&this.project.economy?.items.some(x=>x.id===i&&!!x.price&&!x.keep&&x.category!=='tool'&&x.category!=='seed'))});
    // A placed but abandoned first worksite must not silence the route forever.
    if(benchPlanned&&!benchReady){const site=this.buildSites().find(b=>b.building.id===bench&&!b.done);if(site&&!site.team.length)return {kind:'build' as const,building:bench,site:site.id};}
    return hint&&(hint.kind==='build'||hint.kind==='craft'?{...hint,building:bench}:hint);
  }
  private saleMoment(){return {day:this.day,hour:this.hour,season:this.date?.season?.id,night:!!this.project.settings?.sky&&isNight(this.hour,this.project.settings.sky),rain:this.weather!=='clear'};}
  /** What the shop sells right now. */
  shopNow<T extends {offers:{item:string}[]}>(shop:T):T{
    const rules=this.milestoneRules;if(!rules)return shop;
    const now=this.saleMoment();
    const offers=shop.offers.filter(o=>unlockAvailable(rules,this.milestones,'offer',o.item,rules.offers?.[o.item])&&onSale(rules,this.milestones,o.item,now));
    if(everythingOpen(rules,this.milestones))return {...shop,offers};
    // What is only here for a while says so: the mark travels as an icon
    // token plus words, never glued to the name as raw emoji text.
    const mark=(item:string)=>{const w=rules.when?.[item];return w?.night?{mark:'🌙',markText:'só à noite'}:w?.rain&&now.rain?{mark:'🌧️',markText:'na chuva'}:{};};
    return {...shop,offers:offers.map(o=>({...o,...mark(o.item)}))};
  }
  unlockedBuilding(building:string){return unlockAvailable(this.milestoneRules,this.milestones,'building',building,this.milestoneRules?.buildings?.[building]);}
  /** The recipe or made-up dish a free mix stands for. */
  private dishOf(objectId:string,interaction:string){const items=mixItems(interaction);return items&&this.mix(objectId,items)?.key;}
  private learn(events:GameEvent[]){
    if(!this.project.settings?.progress)return;
    const orders=this.sim.ordersView;let reached=this.pendingLevel;this.pendingLevel=0;
    for(const e of [...events]){
      if(e.type!=='order.done')continue;
      const o=orders.find(x=>x.seq===e.seq);if(!o)continue;
      let level=0;
      if(o.input.kind==='interact'){
        const own=o.input.interaction,kind=this.dishOf(o.input.objectId,own)??own,actions=this.project.settings.progress.actions;
        // Each new dish is a first time of its own.
        level=!actions[kind]&&(kind!==own||this.rules.pot?.recipes.some(r=>r.id===kind))?this.credit('cozinhar',kind):this.credit(kind);
      }
      else if(o.input.kind==='fish'){
        // Each new species is a first time of its own.
        const who=o.assignee??o.input.agentId,caught=events.find(x=>x.type==='items.collected'&&x.entityId===who);
        level=this.credit('pescar',caught?.type==='items.collected'?caught.items[0]?.item:'');
      }else if(o.input.kind==='build'){
        const site=o.input.siteId;
        // Several builders close together: the work counts once.
        if(!this.raised.has(site)){this.raised.add(site);level=this.credit('construir',this.builds.find(b=>b.id===site)?.building);}
      }
      reached=level||reached;
    }
    if(reached)events.push({type:'level.up',level:reached});
  }
  /** Scenery of this map that takes this kind of work and has no order yet. Fruit trees and
   * what the player planted are never swept up in bulk. */
  gatherTargets(kind:GatherKind,within:(at:Point)=>boolean=()=>true,mine?:Task):{id:string;interaction:string;x:number;y:number}[]{
    const uses:readonly string[]=GATHER_KINDS.find(k=>k.id===kind)!.uses;
    const planted=new Set(this.planted.filter(p=>p.mapId===this.mapId).flatMap(p=>[p.id,'tag-p-'+p.id])),pending=this.pending(mine);
    const work=new Map(this.rules.objectTypes.map(t=>[t.id,t.interactions.find(i=>uses.includes(i.id))?.id]));
    const busy=new Set(this.sim.ordersView.flatMap(o=>(o.status==='active'||o.status==='queued')&&!o.waited&&!o.auto&&o.input.kind==='interact'?[o.input.objectId]:[]));
    return (this.map.objects??[]).flatMap(o=>{
      const interaction=work.get(o.type);
      return interaction&&o.id.startsWith('tag-')&&!o.type.startsWith('tag-pomar')&&!planted.has(o.id)&&within(o)&&!busy.has(o.id)&&!pending.has(o.id)?[{id:o.id,interaction,x:o.x,y:o.y}]:[];
    });
  }
  areaTargets(kind:GatherKind,a:Point,b:Point){const cells=new Set(this.areaCells(a,b).map(key));return this.gatherTargets(kind,at=>cells.has(key(at)));}
  /** Everything of one kind inside the marked rectangle, one after the other. */
  orderArea(agentId:string,kind:GatherKind,a:Point,b:Point):number{
    this.actorCell(agentId);const list=this.areaTargets(kind,a,b);
    if(!list.length)throw Error('Não há nada disso na área.');
    this.addTask(agentId,{kind:'gather',action:GATHER_KINDS.find(k=>k.id===kind)!.uses[0],gather:kind,at:{x:a.x,y:a.y},list:list.map(t=>({id:t.id,action:t.interaction})),
      area:{x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x)+1,h:Math.abs(a.y-b.y)+1},total:list.length});
    this.learnPart('areaOrdered');
    return list.length;
  }
  /** Keeps taking the nearest piece around where this one stands, until told or unable to go on. */
  orderGathering(agentId:string,kind:GatherKind,objectId:string){
    this.actorCell(agentId);const first=this.gatherTargets(kind).find(t=>t.id===objectId);
    if(!first||!GATHER_KINDS.find(k=>k.id===kind)!.keep)throw Error('Não dá para fazer disso uma tarefa.');
    if(!this.continuousGatherReady()){const rule=this.project.settings?.tasks?.continuous,b=rule&&this.blueprint(rule.building);throw Error('A coleta ao redor libera com '+(b?.name??'a primeira bancada')+'.');}
    this.addTask(agentId,{kind:'gather',action:first.interaction,gather:kind,first:objectId,at:{x:first.x,y:first.y},total:GATHER_MAX,
      area:{x:first.x-GATHER_RADIUS,y:first.y-GATHER_RADIUS,w:GATHER_RADIUS*2+1,h:GATHER_RADIUS*2+1}},objectId);
  }
  gatheringBy(agentId:string){return this.duties[agentId]?.[0]?.gather;}
  stopGathering(agentId:string){const task=this.duties[agentId]?.[0];if(task?.gather)this.cancelTask(agentId,task.id);}
  /** Sends a character walking somewhere, after what it already has to do. */
  sendTo(agentId:string,to:Point){this.actorCell(agentId);this.addTask(agentId,{kind:'move',action:'ir',at:{x:to.x,y:to.y},area:{x:to.x,y:to.y,w:1,h:1},total:1});}
  /** What a character has to do, first to last, for the screens. */
  tasksOf(agentId:string):TaskView[]{
    const list=this.duties[agentId]??[],c=this.sim.condition(agentId),resting=!!this.breaks[agentId];
    // Rest sent by the player is a task on the menu too, first while it lasts, even
    // though it is not queued: it suspends the queue and the queue goes on after it.
    const rest=this.rules.needs&&this.sim.ordersView.find(o=>(o.status==='active'||o.status==='queued')&&!o.auto&&(o.assignee??o.input.agentId)===agentId&&o.input.kind==='interact'&&o.input.interaction===this.rules.needs!.rest.interaction);
    const seat=rest&&rest.input.kind==='interact'?this.map.objects?.find(o=>o.id===(rest.input as {objectId:string}).objectId):undefined;
    const head:TaskView[]=rest?[{id:-rest.seq,action:this.rules.needs!.rest.interaction,left:1,now:true,resting:true,
      area:seat?{x:seat.x,y:seat.y,w:1,h:1}:{x:0,y:0,w:1,h:1},progress:c?.energy??0}]:[];
    return [...head,...list.map((t,i)=>{
      const mine=t.seq?this.sim.ordersView.find(o=>o.seq===t.seq):undefined,step=mine?.status==='active'?this.sim.activity(agentId).progress:0;
      const site=t.site&&this.builds.find(b=>b.id===t.site),left=t.list?.length??(t.kind==='gather'?undefined:1);
      const stuck=i?undefined:c?.starving?'food' as const:c?.exhausted?'sleep' as const:t.full!==undefined?'bag' as const:mine?.waited?'missing' as const:undefined;
      return {id:t.id,action:t.action,...(t.item?{item:t.item}:{}),...(left===undefined?{}:{left}),now:i===0&&!head.length,area:{...t.area},
        progress:site?site.progress/Math.max(1,site.total):t.total?Math.min(1,(t.total-(t.list?.length??1)+(t.storing?0:step))/t.total):step,
        ...(stuck?{stuck}:{}),...(i===0&&resting?{resting}:{}),...(t.storing?{storing:true}:{})};
    })];
  }
  /** Who has a free place among their tasks. */
  get taskSlots(){return TASK_SLOTS;}
  private roomForTask(agentId:string){
    if((this.duties[agentId]?.length??0)>=this.taskSlotsOf(agentId))throw Error('A fila de tarefas está cheia.');
    const no=this.sim.refusal(agentId);if(no)throw Error('Não vai agora: está '+no);
  }
  private addSteps(agentId:string,action:string,list:{id:string;action:string}[],cells:readonly Point[],item?:string){
    const xs=cells.map(p=>p.x),ys=cells.map(p=>p.y),x=Math.min(...xs),y=Math.min(...ys);
    this.addTask(agentId,{kind:'steps',action,list,...(item?{item}:{}),at:{x:cells[0].x,y:cells[0].y},area:{x,y,w:Math.max(...xs)-x+1,h:Math.max(...ys)-y+1},total:list.length});
  }
  /** A new task goes to the end of the list; the first one starts at once. */
  private addTask(agentId:string,part:Omit<Task,'id'|'mapId'|'seq'|'target'|'skip'>,first?:string){
    this.actorCell(agentId);this.roomForTask(agentId);
    const list=this.duties[agentId]??=[],id=Math.max(0,...Object.values(this.duties).flat().map(t=>t.id))+1;
    const task:Task={...part,id,mapId:this.mapId,seq:0,target:'',skip:[]};list.push(task);
    if(this.breaks[agentId]?.held)delete this.breaks[agentId];
    if(list.length===1&&!this.breaks[agentId]){
      const problem=this.nextStep(agentId,task,first);
      if(problem){this.dropTask(agentId,task);throw Error(problem);}
    }
    this.watch(agentId);this.releaseHold();
  }
  private watch(agentId:string){
    const task=this.duties[agentId]?.[0];
    // Nowhere to put things: lives on meanwhile, and may eat some of it.
    if(task&&!this.breaks[agentId]&&task.full===undefined)this.sim.onDuty.add(agentId);else this.sim.onDuty.delete(agentId);
  }
  /** Things some task still has to get to. What someone only waits beside is free for others. */
  private pending(except?:Task,by?:string):Set<string>{
    const out=new Set<string>();if(!Object.keys(this.duties).length)return out;
    const waiting=new Set(this.sim.ordersView.flatMap(o=>o.waited&&o.status==='active'?[o.seq]:[]));
    for(const [who,list] of Object.entries(this.duties))if(who!==by)for(const t of list)if(t!==except&&t.mapId===this.mapId)for(const x of t.list??[])if(!(x.id===t.target&&waiting.has(t.seq)))out.add(x.id);
    return out;
  }
  private dropTask(agentId:string,task:Task){
    const list=this.duties[agentId];if(!list)return;
    list.splice(list.indexOf(task),1);if(!list.length){delete this.duties[agentId];delete this.breaks[agentId];}
    // Ground marked to be dug or cut and never reached goes back to what it was.
    const marks=[this.project.economy?.groundPreparation?.item,this.project.economy?.groundClearing?.item],left=new Set(task.list?.map(t=>t.id)),n=this.planted.length;
    if(left.size)this.planted=this.planted.filter(p=>!(left.has(p.id)&&p.stage===0&&marks.includes(p.item)));
    if(n!==this.planted.length)this.remap();
    this.watch(agentId);
  }
  /** Stops the step under way; the task starts it again when its turn comes. */
  private suspend(agentId:string){const task=this.duties[agentId]?.[0];if(!task?.seq)return;this.sim.cancel(task.seq);task.seq=0;delete task.storing;}
  cancelTask(agentId:string,id:number){
    // The rest on the menu: cancelling it lets the queued tasks go on.
    if(id<0){this.sim.cancel(-id);this.watch(agentId);return;}
    const task=this.duties[agentId]?.find(t=>t.id===id);if(!task)return;
    if(task===this.duties[agentId][0])this.suspend(agentId);
    this.dropTask(agentId,task);
  }
  /** Puts a task in another place of the list; the first one is done now. */
  moveTask(agentId:string,id:number,to:number){
    const list=this.duties[agentId],from=list?.findIndex(t=>t.id===id)??-1;if(from<0)return;
    to=Math.max(0,Math.min(list.length-1,to));if(to===from)return;
    if(!to||!from)this.suspend(agentId);
    list.splice(to,0,...list.splice(from,1));this.watch(agentId);
  }
  /** Lets a character see to its needs: the tasks wait and go on by themselves once it is well. */
  /** Sets a character free: the tasks are kept and wait until the player says to go on, or gives a new one. */
  release(agentId:string){
    if(!this.duties[agentId]?.length)return;
    this.suspend(agentId);this.breaks[agentId]={night:!!this.breaks[agentId]?.night,held:true};this.watch(agentId);
  }
  released(agentId:string){return !!this.breaks[agentId]?.held;}
  takeBreak(agentId:string){
    if(!this.duties[agentId]?.length||this.breaks[agentId])return;
    const c=this.sim.condition(agentId),night=this.inBedHours(agentId);
    if(!c?.hungry&&!this.sim.canRest(agentId))throw Error('Não há lugar para descansar. Construa um banco ou uma cama.');
    this.suspend(agentId);this.breaks[agentId]={night};this.watch(agentId);this.releaseHold();
  }
  endBreak(agentId:string){
    if(!this.breaks[agentId])return;
    // Still too weak: it goes on by itself once it is well.
    delete this.breaks[agentId].held;
    const no=this.sim.refusal(agentId);if(no)throw Error('Não vai agora: está '+no);
    delete this.breaks[agentId];this.watch(agentId);
  }
  onBreak(agentId:string){return !!this.breaks[agentId];}
  /** Whether a pause would do this one good now. */
  wantsBreak(agentId:string){const c=this.sim.condition(agentId);return !!this.duties[agentId]?.length&&!!c&&(c.hungry||c.tired||this.inBedHours(agentId));}
  private inBedHours(agentId:string){const e=this.map.entities.find(e=>e.id===agentId);return !!e&&!!this.daily?.bedtime(e.model??agentId,this.hour,this.day);}
  /** Orders the next piece of a task; answers why the task is over when there is none. */
  private nextStep(agentId:string,task:Task,first?:string):string{
    const me=this.sim.entities.find(e=>e.id===agentId);if(!me)return 'não está aqui';
    const go=(id:string,interaction:string)=>{task.seq=this.sim.order({kind:'interact',agentId,objectId:id,interaction,priority:100});task.target=id;return '';};
    try{
      if(task.kind==='gather'){
        if(!task.list&&task.skip.length>=GATHER_MAX)return 'terminou por aqui';
        const wanted=task.list&&new Set(task.list.map(t=>t.id)),skip=new Set(task.skip),far=(t:Point)=>Math.abs(t.x-me.x)+Math.abs(t.y-me.y);
        // The piece pointed at first is always reached, however far the resident stands:
        // the radius only limits the pieces taken after it, around that first spot.
        const pointed=first??(task.first&&!skip.has(task.first)?task.first:undefined);
        const found=this.gatherTargets(task.gather!,at=>!!wanted||around(task.at,at),task).filter(t=>(!wanted||wanted.has(t.id))&&!skip.has(t.id))
          .sort((p,q)=>Number(q.id===pointed)-Number(p.id===pointed)||far(p)-far(q)||(p.id<q.id?-1:1));
        if(task.list){const there=new Set(found.map(t=>t.id));task.list=task.list.filter(t=>there.has(t.id));}
        // Pointed first but filtered out (busy or pending elsewhere): go to it anyway.
        if(pointed&&!found.some(t=>t.id===pointed)){const direct=this.gatherTargets(task.gather!,()=>true).find(t=>t.id===pointed);if(direct)found.unshift(direct);}
        return found[0]?go(found[0].id,found[0].interaction):task.list?'terminou a área':'não há mais nada por perto';
      }
      if(task.kind==='steps'){
        let problem='terminou';
        while(task.list!.length){
          const t=task.list![0],action=this.actionAt(t.id,t.action);
          // Out of ingredients halfway through a batch: enough for now, the next task goes on.
          if(action?.recipe&&task.list!.length<task.total){const bag=this.sim.agentsView[agentId]?.inventory??{};if(action.requires.some(r=>(bag[r.item]??0)<r.count))return 'faltaram ingredientes';}
          if(action&&!this.sim.ordersView.some(o=>(o.status==='active'||o.status==='queued')&&!o.waited&&!o.auto&&o.input.kind==='interact'&&o.input.objectId===t.id))
            try{return go(t.id,t.action);}catch(err){problem=(err as Error).message;}
          task.list!.shift();
        }
        return problem;
      }
      if(task.kind==='fish'){
        const spot=this.shoreFor(agentId,task.at);
        task.seq=this.sim.order({kind:'fish',agentId,x:spot.stand.x,y:spot.stand.y,waterX:spot.water.x,waterY:spot.water.y,priority:100});
      }else if(task.kind==='build'){
        if(!this.builds.some(b=>b.id===task.site&&!b.done))return 'terminou';
        task.seq=this.sim.order({kind:'build',agentId,siteId:task.site!,priority:100});
      }else task.seq=this.sim.order({kind:'move',agentId,x:task.at.x,y:task.at.y,priority:100,linger:MOVE_LINGER_TICKS});
      return '';
    }catch(err){return (err as Error).message;}
  }
  /** Walks to the nearest warehouse with a full bag. False when there is none to reach or it takes nothing. */
  private goStore(agentId:string,task:Task):boolean{
    const stock=this.stock(),areas=stock?.spots?.()??[],me=this.actorCell(agentId),map=this.map,walls=this.walls(map);
    if(!areas.length||!this.storable(agentId).length)return false;
    const path=findPath(me,p=>areas.some(a=>beside(a,p)),map.width,map.height,new Set(),(a,b)=>walls.canStep(a,b));
    if(!path)return false;
    const to=path.at(-1)??me;task.storing=true;
    task.seq=this.sim.order({kind:'move',agentId,x:to.x,y:to.y,priority:100});return true;
  }
  /** What leaves the bag at the warehouse: never tools or what the player keeps there. Food only if nothing else can go. */
  private storable(agentId:string):[string,number][]{
    const a=this.sim.agentsView[agentId],stock=this.stock();if(!a||!stock)return [];
    const tools=new Set(Object.values(this.rules.tools??{})),items=this.project.economy!.items,used=this.reserved(agentId);
    // What the queued recipes will use stays in the bag too.
    const all=Object.entries(a.inventory).map(([item,n]):[string,number]=>[item,n-Math.max(a.locked?.[item]??0,used[item]??0)]).filter(([item,n])=>n>0&&!tools.has(item)&&stock.accepts(item));
    const goods=all.filter(([item])=>!items.find(i=>i.id===item)?.eat);
    return goods.length?goods:all;
  }
  private bagRoom(agentId:string){return Object.values(this.sim.agentsView[agentId]?.inventory??{}).filter(n=>n>0).length<BAG_SLOTS;}
  private taskTick(events:GameEvent[]){
    for(const [agentId,list] of Object.entries(this.duties)){
      const task=list[0];if(task.mapId!==this.mapId||!this.sim.agent(agentId))continue;
      const orders=this.sim.ordersView,c=this.sim.condition(agentId),open=(o:(typeof orders)[number])=>o.status==='queued'||o.status==='active';
      const own=orders.filter(o=>open(o)&&o.seq!==task.seq&&(o.assignee??o.input.agentId)===agentId);
      // At the end of its strength it goes to rest, as anyone would; what was asked is kept for later.
      if(c?.exhausted)this.breaks[agentId]??={night:false};
      const pause=this.breaks[agentId];
      if(pause){
        if(pause.held||c&&(c.exhausted||c.starving||c.food<PECKISH||c.energy<LOW)||own.length||this.sim.eating(agentId)||pause.night&&this.inBedHours(agentId)){this.suspend(agentId);this.watch(agentId);continue;}
        delete this.breaks[agentId];
      }
      this.watch(agentId);
      const mine=task.seq?orders.find(o=>o.seq===task.seq):undefined;
      if(mine&&open(mine))continue;
      if(c?.starving){task.seq=0;continue;}
      const end=(reason='')=>{this.dropTask(agentId,task);if(reason&&task.gather)events.push({type:'gather.ended',entityId:agentId,reason});};
      const drop=()=>{if(task.kind==='steps'){const at=task.list!.findIndex(t=>t.id===task.target);if(at>=0)task.list!.splice(at,1);}else if(task.list)task.list=task.list.filter(t=>t.id!==task.target);else task.skip.push(task.target);};
      if(mine){
        task.seq=0;
        if(task.storing){
          delete task.storing;
          const at=this.sim.entities.find(e=>e.id===agentId)!,stock=this.stock()!;
          if(stock.spots!().some(a=>beside(a,at)))for(const [item,n] of this.storable(agentId)){stock.add(item,n);this.sim.changeItem(agentId,item,-n);}
          if(!this.bagRoom(agentId))task.full=this.beat;
        }else if(mine.status==='failed'&&mine.reason==='mochila cheia'){if(!this.goStore(agentId,task))task.full=this.beat;}
        else if(mine.status==='failed'&&mine.reason==='espera esgotada'){end(task.gather?'faltou ferramenta':'');continue;}
        else if(mine.status==='done'||mine.status==='failed'){
          if(task.kind!=='gather'&&task.kind!=='steps'){end();continue;}
          drop();
        }
      }
      if(task.seq)continue;
      if(task.full!==undefined){
        // Full with nowhere to leave it: looks again now and then, or as soon as there is room.
        if(this.bagRoom(agentId))delete task.full;
        else{if((this.beat-task.full)%40===39&&this.goStore(agentId,task))delete task.full;this.watch(agentId);continue;}
      }
      // Whatever else it was sent to do goes first: a bench, its house, a fright.
      if(own.some(o=>!o.auto))continue;
      const over=this.nextStep(agentId,task);if(over)end(over);
    }
  }
  /** The connected crop patch, or an explicitly selected rectangle, filtered to actionable plants. */
  batchTargets(id:string,a?:Point,b?:Point){
    const start=this.planted.find(p=>p.id===id&&p.mapId===this.mapId);
    const stage=start&&stageOf(this.project.economy,start);
    if(!start||!stage?.batchAction)return [];
    const candidates=this.planted.filter(p=>p.mapId===this.mapId&&stageOf(this.project.economy,p)?.batchAction===stage.batchAction);
    let list:Placed[];
    if(a&&b){const cells=new Set(this.areaCells(a,b).map(key));list=candidates.filter(p=>cells.has(key(p)));}
    else{
      const byCell=new Map(candidates.map(p=>[key(p),p])),seen=new Set<string>(),queue=[start];list=[];
      while(queue.length){const p=queue.shift()!;if(seen.has(p.id))continue;seen.add(p.id);list.push(p);
        for(const d of Object.values(delta)){const near=byCell.get(key({x:p.x+d.x,y:p.y+d.y}));if(near&&!seen.has(near.id))queue.push(near);}
      }
    }
    return list.filter(p=>stageOf(this.project.economy,p)?.batchAction===stage.batchAction&&this.placementActions(p.id).some(x=>x.id===stage.batchAction)&&!this.openOrder(p.id)).map(p=>({id:p.id,action:stage.batchAction!}));
  }
  orderBatch(agentId:string,targets:readonly {id:string;action:string}[]){
    this.actorCell(agentId);const list:{id:string;action:string}[]=[];
    for(const target of targets){if(this.openOrder(target.id)||!this.actionsAt(target.id).some(x=>x.id===target.action))continue;
      list.push({...target});}
    if(!list.length)throw Error('Nenhuma planta disponível para esta ação.');
    const cells=new Set(list.map(t=>t.id));
    this.addSteps(agentId,list[0].action,list,this.planted.filter(p=>cells.has(p.id)));return list.length;
  }
  private removePlaced(p:Placed){
    const s=stageOf(this.project.economy,p),restore=s?.restorePlot;
    if(restore){p.item=restore.item;p.stage=restore.stage;delete p.remaining;delete p.rich;}
    else this.planted=this.planted.filter(x=>x!==p);
  }
  playerCollect(at:Point):boolean{
    const store=this.store,economy=this.project.economy;
    /* A loose pebble or branch on the ground: one click and it is in the
       player's inventory, the same hand that harvests a ripe crop. */
    if(store&&economy&&!this.placementAt(at)){
      const id=taggedAt(this.project,this.map,at),object=id&&this.map.objects?.find(o=>o.id===id);
      const action=id?this.actionsAt(id).find(a=>(a.id==='recolher-pedra'||a.id==='recolher-madeira')&&a.removes&&!a.requires.length):undefined;
      if(id&&object&&object.x===at.x&&object.y===at.y&&action&&!this.openOrder(id)){
        const next={...store.inventory};
        for(const g of action.gives){if(!accepts(next,this.inventorySlots(),g.item))throw Error('O inventário está cheio.');next[g.item]=(next[g.item]??0)+g.count;}
        store.inventory=next;
        const c=this.changesOf();if(!c.removed.includes(id))c.removed.push(id);
        if(c.addedProps)c.addedProps=c.addedProps.filter(q=>id!=='tag-p-'+q.id);
        this.remap();return true;
      }
    }
    const p=this.placementAt(at),stage=p&&stageOf(this.project.economy,p);
    if(!p||!stage?.playerAction||!store||!economy||p.remaining||this.openOrder(p.id))return false;
    const action=this.placementActions(p.id).find(x=>x.id===stage.playerAction);
    if(!action||action.id!==stage.removeOn||action.requires.length)return false;
    const next={...store.inventory};
    for(const g of action.gives){if(!accepts(next,this.inventorySlots(),g.item))throw Error('O inventário está cheio.');next[g.item]=(next[g.item]??0)+g.count+(p.rich?Math.ceil(g.count*(economy.fertilizer?.extra??0)/100):0);}
    store.inventory=next;this.removePlaced(p);this.learnPart('cropHarvest');this.remap();return true;
  }
  private advancePlacements(events:GameEvent[]){
    let changed=false;
    /* An empty hole nobody plants in settles back to plain ground after one game day.
       Only the prepared plot itself expires; a plant in it is a different placed item. */
    const prepItem=this.project.economy?.groundPreparation?.item;
    const dayTicks=Math.round((this.clock?.dayLengthMs??(this.project.routine??defaultRoutine).dayLengthMs)/TICK_MS);
    if(prepItem){
      const last=(this.project.economy?.items.find(i=>i.id===prepItem)?.placement?.stages.length??0)-1;
      const before=this.planted.length;
      this.planted=this.planted.filter(p=>{
        if(p.item!==prepItem||p.stage!==last||p.remaining||this.openOrder(p.id))return true;
        p.idle=(p.idle??0)+1;return p.idle<dayTicks;
      });
      if(this.planted.length!==before){changed=true;this.remap();}
    }
    // Timers advance only on simulation ticks, including while looking at another map.
    for(const p of this.planted){
      if(p.remaining===undefined)continue;
      if(--p.remaining>0)continue;
      // Do not grow a new obstacle through a character currently on this cell.
      const sim=this.sims.get(p.mapId);
      const next=stageOf(this.project.economy,{...p,stage:p.stage+1});
      const prop=this.project.packs?.find(q=>q.id===next?.pack)?.props.find(d=>d.id===next?.prop);
      const solid=prop&&!prop.ground&&(prop.mask!==undefined?prop.mask!==0:prop.collision?['base','full'].includes(prop.collision):prop.solid);
      if(solid&&sim?.state().world.entities.some(e=>key(e)===key(p))){p.remaining=1;continue;}
      delete p.remaining;p.stage++;changed=true;
      // A watering that counts twice carries on into the next stage that asks for the same watering.
      if(this.soakAhead(p,dayTicks))changed=true;
    }
    const done=new Set(events.flatMap(e=>e.type==='order.done'?[e.seq]:[]));
    for(const o of this.sim.ordersView){
      if(!done.has(o.seq)||o.input.kind!=='interact')continue;
      const input=o.input,p=this.planted.find(p=>p.id===input.objectId&&p.mapId===this.mapId);
      const s=p&&stageOf(this.project.economy,p);
      if(!p||!s)continue;
      if(input.interaction===s.removeOn){
        if(input.interaction==='colher'&&this.project.economy?.items.find(i=>i.id===p.item)?.category==='seed')this.learnPart('cropHarvest');
        const bonus=p.rich&&this.project.economy?.fertilizer?.extra,who=o.assignee??o.input.agentId;
        if(bonus&&who)for(const g of this.rules.objectTypes.find(t=>t.id===s.objectType)?.interactions.find(a=>a.id===input.interaction)?.gives??[]){
          const count=Math.ceil(g.count*bonus/100);this.sim.changeItem(who,g.item,count);
          events.push({type:'items.collected',entityId:who,at:{x:p.x,y:p.y},items:[{item:g.item,count}]});
        }
        if(p.item===this.project.economy?.groundClearing?.item){const map=this.allMaps().find(m=>m.id===p.mapId)!;const cell=p.y*map.width+p.x;
          // Grass the player planted costs nothing, so cutting it yields nothing either.
          if(this.painted[p.mapId]?.[cell]){delete this.painted[p.mapId][cell];this.planted=this.planted.filter(x=>x!==p);changed=true;continue;}
          // A decorative flower cut away is remembered as a removed prop, not as cleared tall grass.
          if(this.clearableProp({x:p.x,y:p.y},map))(this.clearedProps[p.mapId]??=[]).push(cell);
          else (this.cleared[p.mapId]??=[]).push(cell);}
        this.removePlaced(p);changed=true;
        if(who&&this.spreadSteps(who,p,input.interaction,dayTicks,events))changed=true;
      }
      else if(input.interaction===s.advanceOn&&p.remaining===undefined){
        const feed=this.project.economy?.fertilizer,who=o.assignee??o.input.agentId;let wait=stageWaitTicks(s,dayTicks);
        // Horta organizada: preparing soil also prepares the next selected plot
        // of the same task, in the same action. Only plots the player marked.
        if(who&&p.item===prepItem&&this.sim.mods(who).garden>0){
          const task=this.duties[who]?.find(t=>t.kind==='steps'&&t.list?.some(x=>x.id===p.id));
          const next=task?.list?.map(x=>this.planted.find(q=>q.id===x.id&&q.mapId===this.mapId&&q.item===prepItem&&q.stage===p.stage&&q.remaining===undefined)).find(q=>q&&q.id!==p.id);
          if(next){const ns=stageOf(this.project.economy,next),nw=ns&&stageWaitTicks(ns,dayTicks);
            if(ns&&!nw)next.stage++;else if(ns)next.remaining=nw;}}
        if(feed&&wait&&this.project.economy?.items.find(i=>i.id===p.item)?.category==='seed'&&who&&this.sim.agentsView[who]?.inventory[feed.item]&&!p.rich){this.sim.changeItem(who,feed.item,-1);p.rich=true;}
        if(feed&&wait&&p.rich)wait=Math.max(1,Math.round(wait*feed.time/100));
        if(!wait)p.stage++;else p.remaining=wait;changed=true;
        // A tool that enriches: the soil left behind is already fertilized.
        if(who&&this.sim.toolStepOf(who,input.interaction)?.enriches)p.rich=true;
        // The watering can's gift: one watering also pays for the next watering the plant asks for.
        const waters=who?this.sim.toolStepOf(who,input.interaction)?.waters??1:1;
        if(waters>1){p.soaked=input.interaction;if(!wait)this.soakAhead(p,dayTicks);}
        if(who&&this.spreadSteps(who,p,input.interaction,dayTicks,events))changed=true;}
    }
    // A configured stage starts once, using the same persisted growth timer as manual work.
    // Weather is simulation state, not the presentation particles. Covered maps stay dry.
    const weather=this.weather,exposed=new Set(this.allMaps().filter(m=>m.weatherExposed!==false).map(m=>m.id));
    for(const p of this.planted){
      if(p.remaining!==undefined)continue;
      const s=stageOf(this.project.economy,p);
      if(!s||!(s.autoAdvance||exposed.has(p.mapId)&&s.advanceOnWeather?.includes(weather)))continue;
      p.remaining=stageWaitTicks(s,dayTicks)!;changed=true;
      if(s.advanceOnWeather?.includes(weather)&&weather!=='clear')this.learnPart('cropWater');
      // Rain/automatic growth replaces outstanding orders for this trigger only; other orders survive.
      const sim=this.sims.get(p.mapId);
      if(s.advanceOn&&sim)for(const o of sim.ordersView)if((o.status==='queued'||o.status==='active')&&o.input.kind==='interact'&&o.input.objectId===p.id&&o.input.interaction===s.advanceOn)sim.cancel(o.seq);
    }
    const prep=this.project.economy?.groundPreparation,cut=this.project.economy?.groundClearing?.item;
    if(prep||cut){
      const failed=new Set(this.sim.ordersView.flatMap(o=>(o.status==='failed'||o.status==='cancelled')&&o.input.kind==='interact'?[o.input.objectId]:[]));
      const wanted=this.pending(),n=this.planted.length;this.planted=this.planted.filter(p=>!(p.mapId===this.mapId&&(p.item===prep?.item||p.item===cut)&&p.stage===0&&failed.has(p.id)&&!wanted.has(p.id)));changed||=n!==this.planted.length;
    }
    if(changed)this.remap();
  }
  /** A tool that works several cells at once: the next steps of the same task go together with this one. */
  private spreadSteps(who:string,from:Placed,action:string,dayTicks:number,events:GameEvent[]){
    const step=this.sim.toolStepOf(who,action),left=(step?.spread??1)-1;
    if(left<1)return false;
    const task=this.duties[who]?.find(t=>t.kind==='steps'&&t.list?.some(x=>x.id===from.id));if(!task?.list)return false;
    let done=0;
    for(const x of [...task.list]){
      if(done>=left)break;
      if(x.action!==action||x.id===from.id||x.id===task.target)continue;
      const p=this.planted.find(q=>q.id===x.id&&q.mapId===this.mapId);if(!p||p.remaining!==undefined)continue;
      const s=stageOf(this.project.economy,p);if(!s)continue;
      if(action===s.advanceOn){const wait=stageWaitTicks(s,dayTicks);if(wait)p.remaining=wait;else p.stage++;if(step?.enriches)p.rich=true;}
      else if(action===s.removeOn){
        const sim=this.sims.get(p.mapId);
        if(sim)for(const o of sim.ordersView)if(o.input.kind==='interact'&&o.input.objectId===p.id&&o.input.interaction===action&&(o.status==='queued'||o.status==='active'))sim.cancel(o.seq);
        const a=this.rules.objectTypes.find(t=>t.id===s.objectType)?.interactions.find(i=>i.id===action),got:{item:string;count:number}[]=[];
        for(const [n,f] of (a?.finds??[]).entries())if(roll('spread:'+p.id+':'+n+':'+this.changes.day)<findChance(f.chance,step))try{this.sim.changeItem(who,f.item,f.count);got.push({item:f.item,count:f.count});}catch{/* mochila cheia */}
        for(const g of a?.gives??[])try{this.sim.changeItem(who,g.item,g.count);got.push({item:g.item,count:g.count});}catch{/* mochila cheia */}
        if(got.length)events.push({type:'items.collected',entityId:who,at:{x:p.x,y:p.y},items:got});
        if(p.item===this.project.economy?.groundClearing?.item){const map=this.allMaps().find(m=>m.id===p.mapId)!;const cell=p.y*map.width+p.x;
          if(this.painted[p.mapId]?.[cell]){delete this.painted[p.mapId][cell];this.planted=this.planted.filter(q=>q!==p);}
          else if(this.clearableProp({x:p.x,y:p.y},map))(this.clearedProps[p.mapId]??=[]).push(cell);
          else(this.cleared[p.mapId]??=[]).push(cell);}
        this.removePlaced(p);
      }else continue;
      task.list=task.list.filter(t=>t.id!==x.id);done++;
    }
    return done>0;
  }
  /** The watering already paid for: when the stage that just came asks for the same watering, its wait starts by itself. */
  private soakAhead(p:Placed,dayTicks:number){
    const paid=p.soaked;delete p.soaked;if(!paid)return false;
    for(;;){
      const s=stageOf(this.project.economy,p);if(s?.advanceOn!==paid)return true;
      const wait=stageWaitTicks(s,dayTicks);if(wait){p.remaining=wait;return true;}
      p.stage++;
    }
  }
  /** Apply reusable scenery replacements exactly once after completed orders. */
  private takeUsed(events:GameEvent[]){
    const done=new Set(events.flatMap(e=>e.type==='order.done'?[e.seq]:[]));if(!done.size)return;
    const state=this.stateView,map=this.map,used:string[]=[],next:{agentId:string;objectId:string;interaction:string;priority:number;notBefore:number;after:number}[]=[];
    for(const o of state.orders){
      const input=o.input;if(!done.has(o.seq)||input.kind!=='interact'||!input.objectId.startsWith('tag-'))continue;
      const action=this.actionsAt(input.objectId).find(a=>a.id===input.interaction&&a.removes);
      if(!action)continue;
      used.push(input.objectId);
      const object=map.objects?.find(x=>x.id===input.objectId),replacement=action.replacement;
      if(object)this.natureUsed(input.interaction,object,map.packProps?.find(p=>'tag-p-'+p.id===input.objectId),o.assignee,!!replacement?.animation,events);
      if(!object||!replacement)continue;
      const c=this.changesOf();c.addedProps??=[];
      let id='replacement-'+state.world.tick+'-'+o.seq;
      while(map.packProps?.some(p=>p.id===id)||c.addedProps.some(p=>p.id===id)||c.removed.includes('tag-p-'+id))id+='-x';
      const source=map.packProps?.find(p=>'tag-p-'+p.id===input.objectId),worker=state.world.entities.find(e=>e.id===o.assignee);
      const kind=source&&source.pack+':'+source.prop;
      // A felling tool that leaves no stump: the tree falls whole and its stump wood comes along.
      if(o.assignee&&this.sim.toolStepOf(o.assignee,input.interaction)?.noStump){
        const stump=this.project.packs?.find(q=>q.id===replacement.pack)?.props.find(d=>d.id===replacement.prop);
        const follow=stump?.interactionType?this.rules.objectTypes.find(t=>t.id===stump.interactionType)?.interactions.find(i=>i.id===replacement.followUp):undefined;
        const got:{item:string;count:number}[]=[];
        for(const g of follow?.gives??[])try{this.sim.changeItem(o.assignee,g.item,g.count);got.push({item:g.item,count:g.count});}catch{/* mochila cheia: o toco some junto */}
        if(got.length)events.push({type:'items.collected',entityId:o.assignee,at:{x:object.x,y:object.y},items:got});
        if(source&&!this.project.settings?.renewal?.forest&&this.project.settings?.renewal?.trees?.some(t=>t.props.includes(kind!)))this.felled.push({map:this.mapId,x:object.x,y:object.y,prop:kind!,day:this.changes.day,stump:id});
        if(source&&replacement.animation)events.push({type:'prop.transition',animation:replacement.animation,source:{...source},direction:worker&&worker.x>object.x?-1:1});
        continue;
      }
      c.addedProps.push({id,pack:replacement.pack,prop:replacement.prop,x:object.x,y:object.y});
      // With a forest floor a felled tree never comes back on its spot, so there is nothing to remember.
      if(source&&!this.project.settings?.renewal?.forest&&this.project.settings?.renewal?.trees?.some(t=>t.props.includes(kind!)))this.felled.push({map:this.mapId,x:object.x,y:object.y,prop:kind!,day:this.changes.day,stump:id});
      if(source&&replacement.animation)events.push({type:'prop.transition',animation:replacement.animation,source:{...source},direction:worker&&worker.x>object.x?-1:1});
      if(o.assignee&&replacement.followUp)next.push({agentId:o.assignee,objectId:'tag-p-'+id,interaction:replacement.followUp,priority:input.priority,notBefore:state.world.tick+replacement.delayTicks,after:o.seq});
    }
    if(!used.length)return;
    const c=this.changesOf();c.removed.push(...used.filter(id=>!c.removed.includes(id)));
    this.planted=this.planted.filter(p=>p.mapId!==this.mapId||!used.includes('tag-p-'+p.id));
    // Consumed runtime props need not accumulate in the save.
    if(c.addedProps)c.addedProps=c.addedProps.filter(p=>!used.includes('tag-p-'+p.id));
    this.remap();
    // Whoever got too hungry or tired on the way simply does not follow up.
    for(const {notBefore,after,...input} of next)try{
      const seq=this.sim.order({kind:'interact',...input},notBefore),task=this.duties[input.agentId]?.[0];
      // A task waits for the second half of the piece it was on.
      if(task?.seq===after){task.seq=seq;const own=task.list?.find(t=>t.id===task.target);task.target=input.objectId;if(own){own.id=input.objectId;own.action=input.interaction;}}
    }catch{/* refused */}
  }
  /** keep: map startup recipes replay on every entry and must not rewind a running clock. */
  setClock(enabled:boolean,hour:number,dayLengthMs:number,keep=false){
    if(keep&&this.clock&&this.clock.dayLengthMs===dayLengthMs&&this.clock.enabled===enabled)return;
    this.clock={enabled,hour:hour%24,dayLengthMs};
  }
  clearClock(){if(this.clock)this.routineHour=this.clock.hour;this.clock=undefined;}
  /** Everyone on this map who can have pages, with where they are now. */
  private holders(){
    const cells=new Map(this.sim.entities.map(e=>[e.id,{x:e.x,y:e.y}]));
    return [...this.map.entities.filter(e=>(this.observer||e.id!==this.playerId)&&cells.has(e.id)).map(e=>({def:e,at:cells.get(e.id)!})),...(this.map.objects??[]).map(o=>({def:o,at:{x:o.x,y:o.y}}))];
  }
  /** "Touch" and "automatic" pages that have just become due. Call while no event is running. */
  poll():GameEvent[]{
    const values=this.pageValues(),me=this.position,near=new Set<string>(),events:GameEvent[]=[],first=this.touching?.map!==this.mapId;
    for(const {def,at} of this.holders()){
      const page=activePage(def,values),auto=this.mapId+':'+def.id+':'+(page&&def.pages?.indexOf(page));
      if(!this.observer&&Math.abs(at.x-me.x)+Math.abs(at.y-me.y)===1){
        near.add(def.id);
        if(!first&&!this.touching!.ids.has(def.id)&&page?.trigger==='touch'&&page.eventId)events.push({type:'event.trigger',eventId:page.eventId,owner:def.id,trigger:'touch'});
      }
      if(page?.trigger!=='auto'||!page.eventId)for(const k of this.fired){if(k.startsWith(this.mapId+':'+def.id+':'))this.fired.delete(k);}
      else if(!this.fired.has(auto)&&!events.length){this.fired.add(auto);events.push({type:'event.trigger',eventId:page.eventId,owner:def.id,trigger:'auto'});}
    }
    this.touching={map:this.mapId,ids:near};
    return events;
  }
  parallelPages():ParallelPage[]{
    const values=this.pageValues(),list:ParallelPage[]=[];
    for(const {def} of this.holders()){
      const page=activePage(def,values);
      if(page?.trigger==='parallel'&&page.eventId)list.push({key:this.mapId+':'+def.id+':'+page.eventId,eventId:page.eventId,owner:def.id});
    }
    return list;
  }
  private behaviorOf(id:string,def:Scene['entities'][number]|undefined,values:ReadonlyMap<string,unknown>):Behavior|undefined{
    return this.changes.behaviors[this.mapId+':'+id]??(def&&activePage(def,values)?.behavior)??def?.behavior??this.project.characters?.find(m=>m.id===def?.model)?.behavior;
  }
  /** Read-only facts events and page conditions can test: game-hour, game-day, item-<id>, attr-<id>. */
  worldValues():ReadonlyMap<string,EventValue>{
    const values=new Map<string,EventValue>([['game-hour',Math.floor(this.hour)],['game-day',this.changes.day]]);
    const agent=this.sim.agent(this.playerId);
    for(const [item,n] of Object.entries(agent?.inventory??{}))values.set('item-'+item,n);
    for(const rule of this.rules.attributes)values.set('attr-'+rule.id,agent?.attributes[rule.id]??rule.initial);
    return values;
  }
  private pageValues():ReadonlyMap<string,EventValue>{
    const world=this.worldValues(),all=new Map(this.variables());
    // Missing items count as zero, so "item-x = 0" works before the first one is found.
    for(const [k,v] of world)all.set(k,v);
    return all;
  }
  private changesOf(mapId=this.mapId){return this.changes.maps[mapId]??={off:[],removed:[],added:[],at:{}};}
  private known(id:string){
    const raw=this.allMaps().find(m=>m.id===this.mapId)!,c=this.changes.maps[this.mapId];
    return [...raw.entities,...raw.objects??[],...c?.added??[],...this.residents()].some(x=>x.id===id)&&!c?.removed.includes(id);
  }
  private remember(id:string){
    const at=this.sim.entities.find(e=>e.id===id);
    if(at)this.changesOf().at[id]={x:at.x,y:at.y};
  }
  private remap(){
    this.shown=undefined;this.stash();
    this.sims.set(this.mapId,this.build(this.mapId,this.sim.snapshot()));
    this.occupants();
  }
  setVisible(id:string,visible:boolean){
    if(id===this.playerId){this.changes.playerHidden=!visible;return;}
    if(!this.known(id))throw Error('Não existe neste mapa: '+id);
    const c=this.changesOf();
    if(visible){
      if(!c.off.includes(id))return;
      const object=this.allMaps().find(m=>m.id===this.mapId)!.objects?.find(o=>o.id===id)??c.added.find(a=>a.id===id&&a.kind==='object');
      if(object&&this.sim.entities.some(e=>key(e)===key(object)))throw Error('Há alguém onde o objeto apareceria: '+id);
      c.off=c.off.filter(x=>x!==id);
    }else{if(c.off.includes(id))return;this.remember(id);c.off.push(id);}
    this.remap();
  }
  create(spec:SceneSpec){
    if(this.known(spec.id)||spec.id===this.playerId)throw Error('Já existe: '+spec.id);
    if(spec.kind==='object'&&!this.rules.objectTypes.some(t=>t.id===spec.type))throw Error('Tipo de objeto desconhecido: '+spec.type);
    const c=this.changesOf(),map=this.map;
    const taken=new Set([...this.sim.entities,...map.objects??[]].map(key));
    const at=this.landing(map,{x:spec.x,y:spec.y},taken);
    c.removed=c.removed.filter(x=>x!==spec.id);delete c.at[spec.id];
    c.added.push({...spec,...at});this.remap();
  }
  remove(id:string){
    if(id===this.playerId)throw Error('O jogador não pode ser removido.');
    if(!this.known(id))throw Error('Não existe neste mapa: '+id);
    const c=this.changesOf();
    c.off=c.off.filter(x=>x!==id);delete c.at[id];
    if(c.added.some(a=>a.id===id))c.added=c.added.filter(a=>a.id!==id);else c.removed.push(id);
    this.remap();
  }
  changeItem(id:string,item:string,delta:number){this.actorCell(id);return this.sim.changeItem(id,item,delta);}
  changeAttribute(id:string,attribute:string,value:number,relative:boolean){this.actorCell(id);return this.sim.changeAttribute(id,attribute,value,relative);}
  startTimer(id:string,seconds:number,eventId:string,repeat:boolean){
    this.stopTimer(id);
    this.changes.timers.push({id,eventId,remaining:seconds*1000,...(repeat?{every:seconds*1000}:{})});
  }
  stopTimer(id:string){this.changes.timers=this.changes.timers.filter(t=>t.id!==id);}
  freeze(frozen:boolean,id='*'){
    this.changes.frozen=this.changes.frozen.filter(x=>x!==id&&(id!=='*'||frozen));
    if(frozen)this.changes.frozen.push(id);
    // Stops what they were already doing.
    if(frozen)for(const e of this.sim.entities)if(e.id!==this.playerId&&(id==='*'||e.id===id))this.sim.place(e.id,{x:e.x,y:e.y});
    this.idle();
  }
  /** Frozen characters do not decide anything on their own either. */
  private idle(){
    const all=this.changes.frozen.includes('*');
    for(const e of this.sim.entities)if(e.id!==this.playerId||this.observer){
      if(all||this.changes.frozen.includes(e.id))this.sim.manual.add(e.id);else this.sim.manual.delete(e.id);
    }
  }
  setBehavior(id:string,behavior:Behavior|null){
    this.actorCell(id);const k=this.mapId+':'+id;
    if(behavior)this.changes.behaviors[k]=behavior;else delete this.changes.behaviors[k];
    this.minds.delete(k);
  }
  /** Shoves `target` away from `source`, stopping at the first obstacle. */
  push(target:string,source:string,cells:number){
    const a=this.actorCell(target),b=this.actorCell(source),dx=Math.sign(a.x-b.x),dy=Math.sign(a.y-b.y);
    if(!dx&&!dy)return;
    const facing=this.facing;
    for(let i=0;i<cells;i++){const at=this.actorCell(target);if(!this.stepActor(target,{x:at.x+dx,y:at.y+dy}))break;}
    if(target===this.playerId)this.facing=facing;
  }
  actorCell(id:string):Point{
    const e=this.sim.entities.find(x=>x.id===id);if(!e)throw Error('Personagem não está neste mapa: '+id);
    return {x:e.x,y:e.y};
  }
  /** Milliseconds per cell of a character walking on its own or by events. */
  stepMs(id:string){const speed=this.speedOf(id)??(id===this.playerId?5.5:undefined);return speed?Math.max(150,Math.round(1000/speed)):300;}
  pathFor(id:string,to:Point):Point[]|null{
    const map=this.map,collision=this.walls(map),me=this.actorCell(id);
    const occupied=new Set(this.sim.entities.filter(e=>e.id!==id).map(key));
    return findPath(me,p=>key(p)===key(to),map.width,map.height,occupied,(a,b)=>collision.canStep(a,b),true);
  }
  /** One scripted cell: a neighbour that can be walked to, or anywhere free when `jump`. */
  stepActor(id:string,to:Point,jump=false):boolean{
    const from=this.actorCell(id),map=this.map,collision=this.walls(map);
    if(to.x<0||to.y<0||to.x>=map.width||to.y>=map.height)return false;
    // A diagonal needs both ways around the corner to be open.
    const reachable=from.x===to.x||from.y===to.y?collision.canStep(from,to):
      collision.passable(to)&&[{x:to.x,y:from.y},{x:from.x,y:to.y}].every(mid=>collision.canStep(from,mid)&&collision.canStep(mid,to));
    if(jump?!collision.passable(to):!reachable)return false;
    if(!this.sim.place(id,to))return false;
    const dx=to.x-from.x,dy=to.y-from.y,side:Direction|undefined=dx?(dx>0?'right':'left'):dy?(dy>0?'down':'up'):undefined;
    if(id===this.playerId){this.offset.cell='';if(side)this.facing=side;}
    else if(side)this.faces.set(this.mapId+':'+id,side);
    return true;
  }
  face(id:string,direction:Direction|'player'){
    const at=this.actorCell(id);let side:Direction;
    if(direction==='player'){const me=this.position,dx=me.x-at.x,dy=me.y-at.y;side=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');}
    else side=direction;
    if(id===this.playerId)this.facing=side;else this.faces.set(this.mapId+':'+id,side);
  }
  // ---- Modo DEV (session tooling; the host confirms before anything
  // that changes the partida, and autosave is paused by default there) ----
  /** Patch the session overrides; one duration re-arms the single expiry. */
  devSetOverrides(patch:Partial<DevOverrides>,durationHours?:number|null){
    this.devOver=patchOverrides(this.devOver,patch,absHour(this.day,this.hour),durationHours);
    this.windCache=undefined;this.tideLow=undefined;
    return this.devOverrides;
  }
  devClearOverrides(){this.devOver={};this.windCache=undefined;this.tideLow=undefined;}
  /** Freeze only the clock; residents keep simulating. */
  devFreezeClock(on:boolean){this.devClockFrozen=on;}
  get devDayLengthMs(){return this.clock?.dayLengthMs??(this.project.routine??defaultRoutine).dayLengthMs;}
  /** Jump the hour without simulating the hours in between. */
  devSetHour(hour:number){
    const h=((hour%24)+24)%24;
    if(this.clock)this.clock.hour=h;else this.routineHour=h;
    this.lastHour=h;this.tideLow=undefined;
    if(this.dark(h))this.nightfall(true);
  }
  devMoney(currency:string,mode:'set'|'add',value:number){
    if(!this.store)throw Error('Este jogo não tem economia.');
    if(!this.project.economy?.currencies.some(c=>c.id===currency))
      throw Error('Moeda desconhecida: '+currency);
    return devMoney(this.store.money,currency,mode,value);
  }
  devGiveItem(item:string,count:number,side:Side='inventory'){
    if(!this.store)throw Error('Este jogo não tem economia.');
    if(!this.project.economy?.items.some(i=>i.id===item))
      throw Error('Item desconhecido: '+item);
    const n=devItems(this.store[side],item,count);
    if(count>0)this.found('item:'+item,count);
    return n;
  }
  /** Market shelf straight to full, or emptied, on every market site. */
  devMarket(fill:boolean){
    if(!this.store)throw Error('Este jogo não tem economia.');
    let touched=0;
    for(const {site,market} of this.marketSites()){
      const shelf=(this.store.market??={})[site]??={};
      for(const product of market.products){
        shelf[product.item]=fill?(product.capacity??99):0;touched++;
      }
    }
    return touched;
  }
  /** Tools: mend every worn tool, or wear them all out at once. */
  devTools(mend:boolean){
    let touched=0;
    for(const c of this.characters()){
      const wear=this.sim.wearCounts(c.id);
      if(mend){const worn=Object.keys(wear);this.sim.mendTools(c.id,worn);touched+=worn.length;}
      else{
        const agent=this.sim.agentState(c.id);if(!agent)continue;
        agent.wear??={};
        for(const item of Object.values(this.rules.tools??{}))
          if(agent.inventory[item]>0){agent.wear[item]=999999;touched++;}
        this.sim.setAgent(c.id,agent);
      }
    }
    return touched;
  }
  /** Learn every recipe and discover the whole collection book. */
  devLearnAll(){
    let learned=0;this.metricsMuted++;
    try{
      for(const r of this.rules.pot?.recipes??[])if(this.learnRecipe(r.id))learned++;
      for(const entry of this.collectionBook())
        if(!entry.known){this.found(entry.key);learned++;}
    }finally{this.metricsMuted--;}
    return learned;
  }
  /** Advance one milestone by hand (goals ignored), or all of them. */
  devMilestone(all=false){
    const rules=this.milestoneRules;
    if(!rules)throw Error('Este jogo não tem marcos.');
    const before=this.milestones.reached;
    this.milestones.reached=all?rules.list.length+1
      :Math.min(rules.list.length+1,before+1);
    if(this.milestones.reached>before){this.milestones.news=Math.min(this.milestones.reached,rules.list.length);
      this.grantMilestones(this.milestones.news);}
    return this.milestones.reached;
  }
  /** Primeiros passos: learn them all, or start them over. */
  devFirstSteps(learn:boolean){
    if(learn){
      for(const id of FIRST_STEPS)this.learnStep(id);
      for(const part of FIRST_STEP_PARTS)this.learnPart(part);
    }else this.firstSteps=newFirstSteps();
    return this.firstStepHint();
  }
  /** Force a visitor now, choosing who when asked. */
  devVisitor(who?:string){
    const rules=this.project.settings?.visitors;
    if(!rules)throw Error('Este jogo não tem visitantes.');
    const pick=who&&this.away.includes(who)?who:this.away[0];
    if(!pick)throw Error('Ninguém esperando para visitar.');
    const early=rules.spots.filter(s=>s.early);
    const spots=this.visits.joined||!early.length?rules.spots:early;
    const asks=visitAsks(rules);
    this.visits.now={who:pick,spot:spots[0].id,day:this.day,
      ...(asks?visitAsk(rules,0):{})};
    this.rebuild();
    return this.visitor;
  }
  devAway(){return [...this.away].map(id=>({id,
    name:this.names[id]??this.definition(id)?.name??id}));}
  /** Put a bottle on the shore now, wherever the dawn would put it. */
  devBottle(){
    const rules=this.project.settings?.bottles;
    if(!rules)throw Error('Este jogo não tem garrafas.');
    if(this.bottle.at)throw Error('Já há uma garrafa na praia.');
    const [pack,prop]=rules.prop.split(':');
    const mapId=this.project.scene.id,{free,width}=this.freeGround(mapId,rules.on);
    const [cell]=pickCells(this.project.id+':bottle:dev:'+this.day+':'+this.bottle.count,free,1);
    if(cell===undefined)throw Error('Sem praia livre para a garrafa.');
    const at={mapId,x:cell%width,y:Math.floor(cell/width)};
    (this.changesOf(mapId).addedProps??=[]).push(
      {id:'bottle-'+this.day+'-dev',pack,prop,x:at.x,y:at.y});
    this.bottle.at=at;this.bottle.day=this.day;this.remap();
    this.bottleNews.push({type:'arrived',first:!this.bottle.count});
    return at;
  }
  /** Encontro: bring two residents together for a chat right now. */
  devEncounter(a:string,b:string){
    const cellA=this.actorCell(a),cellB=this.actorCell(b);
    const near={x:cellA.x+1,y:cellA.y};
    if(this.canWalk(near))this.sim.place(b,near);
    else this.sim.place(a,{x:cellB.x+1,y:cellB.y});
    this.face(a,'player');this.face(b,'player');
    const fight=this.chatted(a,b,0.5,true);
    this.daily?.express(a,'👋');this.daily?.express(b,'👋');
    return {fight};
  }
  /** Real fog reveal (permanent, confirmed by the host) for one area. */
  devRevealFog(id?:string){
    const closed=this.fogClosed();
    const fog=id?closed.find(f=>f.id===id):closed[0];
    if(!fog)throw Error('Nenhuma névoa fechada neste mapa.');
    (this.fogState.revealed??=[]).push(fog.id);
    this.fogPending.push({id:fog.id,guest:this.playerId});
    this.remap();
    return fog.id;
  }
  devFogAreas(){return (this.project.settings?.fog??[]).map(f=>({id:f.id,
    closed:this.fogClosed(f.map??this.project.scene.id).some(c=>c.id===f.id)}));}
  /** Finish every unfinished build on this map, paid or not. */
  devFinishBuilds(){
    let done=0;
    for(const b of this.builds)if(b.mapId===this.mapId&&!b.done){
      b.progress=b.total;b.paid=true;b.done=true;done++;
    }
    if(done){this.finished=true;this.remap();}
    return done;
  }
  /** Grow every planted crop to its last stage. */
  devGrowCrops(){
    let grown=0;
    for(const p of this.planted){
      const stages=this.project.economy?.items.find(i=>i.id===p.item)
        ?.placement?.stages;
      if(!stages||stages.length<2)continue;
      if(p.stage<stages.length-1||p.remaining!==undefined){
        p.stage=stages.length-1;delete p.remaining;grown++;
      }
    }
    if(grown)this.remap();
    return grown;
  }
  /** Renewal now: forget the waiting days and run the dawn renewal. */
  devRenew(){
    for(const key of Object.keys(this.taken))this.taken[key]=this.day-9999;
    for(const f of this.felled){f.day=this.day-9999;if(f.young)f.young.day=this.day-9999;}
    this.renew();
    return true;
  }
  /** A farm animal of the chosen species, on free ground near the player. */
  devFarmAnimal(speciesId:string){
    const def=this.farmSpeciesOf(speciesId);
    if(!def)throw Error('Espécie desconhecida: '+speciesId);
    const at=this.animalSpot(def);
    if(!at)throw Error('Sem lugar livre perto para o animal.');
    return this.addFarmAnimal(speciesId,at);
  }
  devFarmSpecies(){return farmSpecies(this.project.settings?.farmAnimals)
    .map(s=>({id:s.id,name:s.name}));}
  /** Resident presets and adjustments. Ability choices are never reset:
   * points and XP can grow, a chosen ability stays chosen. */
  devResident(id:string,preset:'descansado'|'faminto'|'cansado'|'feliz'|'triste'|'rico'){
    this.actorCell(id);
    const needs=this.rules.needs;
    if(needs){
      const set=(attr:string,share:number)=>{
        const rule=this.rules.attributes.find(a=>a.id===attr);
        if(rule)this.sim.changeAttribute(id,attr,Math.round(rule.max*share),false);
      };
      if(preset==='descansado'){set(needs.energy,1);set(needs.food,1);}
      if(preset==='faminto')set(needs.food,0.05);
      if(preset==='cansado')set(needs.energy,0.05);
    }
    if(preset==='feliz'){this.sim.feel(id,'cheer',500);this.sim.bonusTrust(id,50);}
    if(preset==='triste')this.sim.feel(id,'upset',500);
    if(preset==='rico')this.purses[id]=(this.purses[id]??0)+500;
    return this.sim.condition(id);
  }
  devResidentAdjust(id:string,what:'energia'|'comida'|'humor'|'confianca'|'bolsa'|'pontos',delta:number){
    this.actorCell(id);
    const needs=this.rules.needs;
    if(what==='energia'&&needs)this.sim.changeAttribute(id,needs.energy,delta,true);
    else if(what==='comida'&&needs)this.sim.changeAttribute(id,needs.food,delta,true);
    else if(what==='humor')this.sim.feel(id,delta>=0?'cheer':'upset',Math.abs(delta));
    else if(what==='confianca')this.sim.bonusTrust(id,delta);
    else if(what==='bolsa')this.purses[id]=Math.max(0,(this.purses[id]??0)+delta);
    else if(what==='pontos'){
      const agent=this.sim.agentState(id);
      if(agent){agent.train??=newTraining();
        agent.train.points=Math.max(0,agent.train.points+delta);
        this.sim.setAgent(id,agent);}
    }
    return this.sim.condition(id);
  }
  /** Relationship between two residents, by points and/or bond label. */
  devRelation(a:string,b:string,points:number){
    const key=this.pairKey(a,b);
    const now=this.friends[key]??{points:0,day:this.day,talks:0};
    this.friends[key]={...now,points:Math.max(-100,Math.min(100,points))};
    return this.heartsBetween(a,b);
  }
  /** Force the resident's next request/present/scene to be ready now. */
  devResidentScene(id:string,kind:'pedido'|'presente'|'conversa'){
    this.actorCell(id);
    const model=this.modelOf(id)?.id??id;
    if(kind==='pedido'){
      const list=this.project.daily?.requests?.[model]??[];
      const q=list[0];
      if(!q)throw Error('Este morador não tem pedidos configurados.');
      const prize=q.reward;
      this.sim.setState(id,'r',[q.item,q.count,prize?0:q.money??0,
        prize?.item??'',prize?.count??0].join('|'));
      this.daily?.express(id,'❗');
    }else if(kind==='presente'){
      const lists=this.project.daily?.presents;
      const gift=(lists?.[model]??lists?.todos)?.[0];
      if(!gift)throw Error('Este morador não tem presente configurado.');
      this.sim.setState(id,'p',gift.item+'|'+gift.count);
      this.daily?.express(id,'🎁 Tenho uma coisa pra você!');
    }else{
      this.daily?.express(id,'💬');
    }
    return true;
  }
  /** Bring a resident to a free cell beside the camera focus (the player). */
  devBring(id:string){
    this.actorCell(id);
    const here=this.position;
    for(let r=1;r<=6;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
      if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
      const at={x:here.x+dx,y:here.y+dy};
      if(this.canWalk(at)&&this.sim.place(id,at))return at;
    }
    throw Error('Sem lugar livre perto para trazer o morador.');
  }
  /** What the Diagnóstico tab reads: state, save size, run log tail. */
  devState(){
    const save=this.save();
    return {day:this.day,hour:this.hour,mapId:this.mapId,
      residents:this.characters().length,weather:this.weather,
      cloudy:this.cloudy,heatwave:this.heatwave,tide:this.tide,
      fullMoon:this.fullMoon,meteors:this.meteorShower,
      overrides:this.devOverrides,frozenClock:this.devClockFrozen,
      money:{...(this.store?.money??{})},
      saveBytes:JSON.stringify(save).length,
      log:this.run.summary()};
  }
  save(events?:EventState):GameSave{this.stash();const gatherings=this.gatherings?.save();return {schemaVersion:1,metrics:this.metrics.toSave(),...(gatherings?{gatherings}:{}),...(this.project.settings?.visitors?{visits:structuredClone(this.visits)}:{}),...(this.invite?{invite:[...this.invite]}:{}),...(this.project.settings?.fog&&(this.fogState.warned||this.fogState.revealed)?{fog:structuredClone(this.fogState)}:{}),...(this.storm.count?{storm:{...this.storm}}:{}),...(this.marks.length?{pins:structuredClone(this.marks)}:{}),...(this.progress.xp||Object.keys(this.progress.done).length?{progress:structuredClone(this.progress)}:{}),...(Object.keys(this.collection).length?{collection:structuredClone(this.collection)}:{}),...(this.project.settings?.bottles&&(this.bottle.day!==undefined||this.bottle.at||this.bottle.map)?{bottle:structuredClone(this.bottle)}:{}),...(this.project.settings?.milestones?{milestones:structuredClone(this.milestones)}:{}),...(Object.keys(this.firstSteps.learnt).length||Object.keys(this.firstSteps.parts??{}).length?{firstSteps:structuredClone(this.firstSteps)}:{}),...(this.daily&&(Object.keys(this.daily.save().produced).length||Object.keys(this.daily.save().camps).length||Object.keys(this.daily.save().coldSaid).length||this.daily.save().meetings.length)?{dailyState:this.daily.save()}:{}),...(Object.keys(this.duties).length?{tasks:structuredClone(this.duties)}:{}),...(Object.keys(this.breaks).length?{breaks:structuredClone(this.breaks)}:{}),...(this.away.length?{away:[...this.away]}:{}),...(this.starter?{starter:this.starter}:{}),...(this.starterGift?{starterGift:true}:{}),...(Object.keys(this.houses.homes).length?{houses:structuredClone(this.houses)}:{}),...(Object.keys(this.recycling).length?{recycling:structuredClone(this.recycling)}:{}),...(this.project.settings?.waste?{waste:structuredClone(this.waste)}:{}),...(Object.keys(this.bonds).length?{bonds:{...this.bonds}}:{}),...(Object.keys(this.friends).length?{friends:structuredClone(this.friends)}:{}),...(this.sceneLog.day?{scenes:structuredClone(this.sceneLog)}:{}),...(Object.keys(this.gifted).length?{known:structuredClone(this.gifted)}:{}),...(Object.keys(this.purses).length?{purses:structuredClone(this.purses)}:{}),...(Object.keys(this.names).length?{names:structuredClone(this.names)}:{}),...(this.heldLampSaid.size?{heldLampSaid:[...this.heldLampSaid].slice(-64)}:{}),orchard:this.orchard.save(),...(Object.keys(this.cleared).length?{cleared:structuredClone(this.cleared)}:{}),...(Object.keys(this.clearedProps).length?{clearedProps:structuredClone(this.clearedProps)}:{}),...(Object.keys(this.painted).length?{painted:structuredClone(this.painted)}:{}),...(Object.keys(this.taken).length?{renewal:{...this.taken}}:{}),...(this.felled.length?{felled:structuredClone(this.felled)}:{}),...(this.nature.day>=0?{nature:structuredClone(this.nature)}:{}),...(this.planted.length?{placements:structuredClone(this.planted)}:{}),...(this.builds.length?{builds:structuredClone(this.builds)}:{}),...(this.farm.length?{farmAnimals:structuredClone(this.farm)}:{}),...(this.offset.cell===this.mapId+':'+key(this.position)?{footOffset:{x:this.offset.x,y:this.offset.y}}:{}),...(this.store?{store:structuredClone(this.store)}:{}),...(this.residents().length?{residents:structuredClone(this.carried)}:{}),/* An event's clock keeps its own hour. */...(this.clock?{}:{hour:this.hour}),mapId:this.mapId,player:this.playerId,world:structuredClone(this.changes),sims:Object.fromEntries([...this.sims].map(([id,s])=>[id,s.snapshot()])),...(events?{events}:{}),...(this.clock?{clock:{...this.clock}}:{})};}
}

