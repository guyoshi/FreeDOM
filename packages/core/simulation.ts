/** Deterministic tick simulation: attributes, inventory, skills, movement and orders.
 * World stays the only authority over positions. */
import {beside} from './construction.ts';
import type {Present} from './social.ts';
import {earnTrust,noteDay} from './trust.ts';
import type {Area} from './construction.ts';
import {usesArtCollision} from './tags.ts';
import {CONTENT,UPSET} from './mood.ts';
import {COLD,LOW,PECKISH,RESTED,addFeeling,addTrust,moodOf,spend,trustOf} from './needs.ts';
import {BAG_SLOTS,biting,CAST_TICKS,FISH_SKILL,MAX_CASTS,REEL_TICKS,castTicks,catches,catchSpecies,weighJunk,weighSome} from './fishing.ts';
import type {FishingPhase,Surroundings} from './fishing.ts';
import * as z from 'zod';
import {World} from './world.ts';
import {TICKS_PER_SECOND} from './characters.ts';
import {key,validateProject,enteredRegions} from './model.ts';
import type {Project,Point,SceneObject,WorldState,Command} from './model.ts';
import {findPath} from './pathfinding.ts';
import {perf} from './perf.ts';
import {collisionOf,blockedKeys} from './collision.ts';
import {footBox} from './movement.ts';
import type {Collision} from './collision.ts';
import {findChance,rulesSchema,toolSteps} from './rules.ts';
import {interactionOf,mixItems} from './pot.ts';
import type {Worth} from './pot.ts';
import type {Rules,Interaction} from './rules.ts';
import {TaskQueue,orderSchema} from './tasks.ts';
import type {Order,OrderInput} from './tasks.ts';
import type {Stock} from './storage.ts';
import {BUILD_TICKS,earn,extraChance,levelOfTrade,newTraining,paceOf,tradeOf,walkBoost} from './training.ts';
import {HEAT_ENERGY,HEAT_WORK,heatFishing} from './weather.ts';
import {tideFishing} from './wet-sand.ts';
import type {Training} from './training.ts';
import {abilityMods} from './abilities.ts';
const counts=z.record(z.string(),z.number().int());
const saveSchema=z.strictObject({
  schemaVersion:z.literal(2),world:z.unknown(),
  agents:z.record(z.string(),z.strictObject({attributes:counts,inventory:counts,skills:counts,train:z.strictObject({xp:z.number().int().min(0),bars:z.number().int().min(0),points:z.number().int().min(0),spent:counts,done:counts,seen:z.array(z.string()),abilities:z.record(z.string(),z.strictObject({'2':z.string().optional(),'4':z.string().optional()})).optional()}).optional(),states:z.record(z.string(),z.string()),locked:counts.optional(),wear:counts.optional(),eating:z.strictObject({item:z.string(),ticks:z.number().int().min(0),effects:z.array(z.strictObject({attribute:z.string(),delta:z.number().int()}))}).optional()})),
  cooldowns:counts,orders:z.array(orderSchema),nextSeq:z.number().int().min(1)
});
/** Older saves are upgraded in memory; the original is never modified. */
export function migrateSave(saved:unknown):unknown{
  const s=saved as {schemaVersion?:number;agents?:Record<string,object>};
  if(!s||s.schemaVersion!==1||!s.agents)return saved;
  return {...s,schemaVersion:2,agents:Object.fromEntries(Object.entries(s.agents).map(([k,a])=>[k,{...a,states:{}}]))};
}
export type Agent={attributes:Record<string,number>;inventory:Record<string,number>;skills:Record<string,number>;/** Experience, points and practice. */ train?:Training;states:Record<string,string>;/** How many of each food are kept for the player: hunger leaves them alone. */ locked?:Record<string,number>;/** Jobs done with each tool since it was new or mended. */ wear?:Record<string,number>;eating?:{item:string;ticks:number;effects:{attribute:string;delta:number}[]}};
/** Ticks a meal takes. */
export const EAT_TICKS=8;
/** What was missing when an order was dropped after waiting, who was waiting and how many orders
 *  left with it. Only player-given orders report it; routine work stays silent. */
export type UnmetOrder={entityId:string;items:{item:string;count:number}[];dropped:number};
export type SimEvent=
  |{type:'order.done'|'order.failed';seq:number;reason:string;
    /** An order the player gave that was dropped after waiting for something missing: who gave up,
     *  what was lacking and how many orders left with it (the equal step waiting behind leaves at
     *  the same instant). Routine work the character chose itself stays silent. */
    unmet?:UnmetOrder}
  |{type:'region.entered';regionId:string;entityId:string;eventId?:string}
  |{type:'action.effect';effectId:string;entityId:string}
  |{type:'walk.long';entityId:string;tiles:number}
  |{type:'train.points';entityId:string}
  |{type:'train.xp';entityId:string;at?:Point}
  /** A character put something in its own bag; `at` is where it was picked up. */
  |{type:'items.collected';entityId:string;at:Point;items:{item:string;count:number}[];from?:Point}
  |{type:'fish.missed';entityId:string;/** The fish that got away from a marked place. */ item?:string}
  |{type:'cook.burnt';entityId:string}
  |{type:'tool.worn';entityId:string;item:string}
  /** Why an order was refused: what the character lacks. Shown as a balloon over its head. */
  |{type:'items.missing';entityId:string;items:{item:string;count:number}[]};
export type SimSave=z.infer<typeof saveSchema>;
/** Work sites of this map, owned by the game. */
export type Sites={
  area:(id:string)=>Area|undefined;
  /** `arrived` stand beside the site; `team` is everyone assigned. Materials come out of their bags. */
  work:(id:string,arrived:{id:string;agent:Agent}[],team:{id:string;agent:Agent}[])=>'done'|'working'|'missing';
  progress:(id:string)=>number;name:(id:string)=>string;visual?:Interaction['workVisual'];
};
const STUCK_LIMIT=20;
/** Turns before looking again for a way to the warehouse. */
const LOOK_AGAIN=40;
/** Repeatable roll from 0 to 99 for one attempt. */
export const roll=(text:string)=>{let h=2166136261;for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>15;h=Math.imul(h,0x2c1b3c6d);h^=h>>>12;return (h>>>0)%100;};
/** Blocked waiting for a tool or ingredients: 100 ticks, 30s at the normal
    300ms tick, for the player to bring what is missing. Then the order expires
    and the next task (or the routine) takes over. */
export const BLOCKED_WAIT_TICKS=100;
/** How much faster one runs from bees. */
export const RUN=1.9;
export const skillLevel=(xp:number)=>Math.floor(xp/5);
export const WALK_SKILL='caminhada',LONG_WALK=60;
/** How cross one stays while there is nowhere to rest. */
const CROSS=300;
/** Ticks a character stays at the destination of a player's go-there order before returning to its routine (~5s at 300ms/tick). */
export const MOVE_LINGER_TICKS=17;
export class Simulation{
  readonly rules:Rules;
  private project:Project;private world:World;private queue:TaskQueue;
  private agents:Record<string,Agent>={};private cooldowns:Record<string,number>={};
  private blocked:Set<string>;private collision:Collision;/** Player-controlled characters never decide on their own. */ readonly manual=new Set<string>();/** Asleep: hunger almost stops. */ readonly asleep=new Set<string>();/** Out in the night with no roof and no fire. */ readonly cold=new Set<string>();/** In a heat wave, outdoors and in the sun (not shade, roof or water); set by the game. */ readonly heatExposed=new Set<string>();/** Heat wave today and the hour, for fishing; set by the game. */ heat=false;heatHour=12;/** Tide level 0..1 for fishing; set by the game. */ tide=1;/** What rain, work and nights add to or take from the mood. */ readonly moodShift=new Map<string,{shift:number;causes:readonly string[]}>();/** Trade each one worked at since last asked. */ readonly doing=new Map<string,string>();/** Better or worse at this time of day: tenths of pace. */ readonly hourPace=new Map<string,number>();/** Just woken: walks slowly. */ readonly sleepy=new Set<string>();/** Waiting for someone: orders are kept and resume later. */ readonly held=new Set<string>();/** Has tasks from the player: works on without stopping to eat or rest. */ readonly onDuty=new Set<string>();private objects:Map<string,SceneObject>;
  /** Shared stock (a warehouse): what is produced goes there, and recipes may take from it. */
  private stock?:Stock;
  /** What an item costs and feeds, for free mixes; set by the game that owns the item list. */ worth:Worth=()=>({price:0,food:0});
  /** Coins for a work (mending), paid by the game that owns the money; absent when the game has no coins. */
  wallet?:{coins:()=>number;pay:(coins:number)=>void};
  /** Has the player made this recipe before? The first time never burns. */ made:(recipe:string)=>boolean=()=>true;
  private actions=new Map<string,Interaction>();
  /** What each edible item restores; set by the game that owns the item list. */ foods:Record<string,{attribute:string;delta:number}[]>={};
  /** Renewable prop harvest owned by the session; commit only after bag capacity is confirmed. */
  fruit?: (id:string,commit:boolean)=>{item:string;from:Point}[];
  private sites?:Sites;
  constructor(project:unknown,rules:unknown,saved?:unknown,stock?:Stock,sites?:Sites,options?:{validated?:boolean}){
    this.stock=stock;this.sites=sites;
    if(!options?.validated)validateProject(project);
    /* No copy of the whole map: the layers (ground, water, props) are read only and stay shared;
     * this simulator keeps its own of what it moves (blocked cells, entities, objects). Cloning
     * the project and checking it whole was what made rebuilding a map cost seconds. */
    const p=project as Project;
    this.project={...p,scene:{...p.scene,blocked:p.scene.blocked.map(b=>({x:b.x,y:b.y})),entities:p.scene.entities.map(e=>({...e})),objects:(p.scene.objects??[]).map(o=>({...o}))}};
    this.rules=options?.validated?rules as Rules:rulesSchema.parse(rules);
    const s=this.project.scene;
    this.objects=new Map((s.objects??[]).map(o=>[o.id,o]));
    for(const o of this.objects.values())if(!this.type(o))throw Error('Unknown object type: '+o.type);
    // Objects are solid: agents work from an adjacent cell.
    const solid=new Map([...s.blocked,...[...this.objects.values()].filter(o=>!usesArtCollision(this.project.scene,o))].map(p=>[key(p),{x:p.x,y:p.y}]));
    this.collision=collisionOf(this.project,s,[...this.objects.values()]);
    this.blocked=blockedKeys(this.collision,s.width,s.height);
    const physical:Project={...this.project,scene:{...s,blocked:[...solid.values()]}};
    const data=saved===undefined?undefined:saveSchema.parse(migrateSave(saved));
    this.world=new World(physical,data?.world,options);
    this.queue=new TaskQueue(structuredClone(data?.orders??[]),data?.nextSeq??1);
    for(const e of s.entities){
      const old=data?.agents[e.id];
      this.agents[e.id]=old?structuredClone(old):{attributes:Object.fromEntries(this.rules.attributes.map(a=>[a.id,a.initial])),inventory:{},skills:{},states:{}};
    }
    this.cooldowns={...data?.cooldowns};
  }
  private type(o:SceneObject){return this.rules.objectTypes.find(t=>t.id===o.type);}
  private interaction(objectId:string,interaction:string):Interaction|undefined{
    const o=this.objects.get(objectId);if(!o)return;
    if(!this.rules.pot)return this.type(o)?.interactions.find(i=>i.id===interaction);
    const at=o.type+' '+interaction;let found=this.actions.get(at);
    if(!found){found=interactionOf(this.rules,o.type,interaction,this.worth);if(found)this.actions.set(at,found);}
    return found;
  }
  state():{world:WorldState;agents:Record<string,Agent>;orders:Order[];cooldowns:Record<string,number>}{
    perf.simCopies++;
    return structuredClone({world:this.world.snapshot(),agents:this.agents,orders:this.queue.orders,cooldowns:this.cooldowns});
  }
  snapshot():SimSave{perf.simCopies++;return structuredClone({schemaVersion:2 as const,world:this.world.snapshot(),agents:this.agents,cooldowns:this.cooldowns,orders:this.queue.orders,nextSeq:this.queue.nextSeq});}
  /** What the game sees, read only and without a copy: the painter asks for these many times per
   *  frame, and a copy of the whole state for each question was the most expensive thing it did.
   *  Whoever needs to keep or change the state uses `state()` or `snapshot()`. */
  get entities():readonly {id:string;x:number;y:number}[] {return this.world.entities;}
  get ordersView():readonly Order[] {return this.queue.orders;}
  get cooldownsView():Readonly<Record<string,number>> {return this.cooldowns;}
  /** One character's own record as it is, read only. */
  agent(id:string):Readonly<Agent>|undefined {return this.agents[id];}
  /** The tick the simulation is on, read only and without a copy: the game asks for it every tick. */
  get tickNow():number {return this.world.tick;}
  /** Every character's record as it is, read only: the whole state copied for each question was
   *  the most expensive thing the game did every tick. Whoever needs to keep or change it uses
   *  `state()` or `snapshot()`. */
  get agentsView():Readonly<Record<string,Agent>> {return this.agents;}
  private share(a:Agent,id:string){const r=this.rules.attributes.find(x=>x.id===id)!;return (a.attributes[id]??r.initial)/r.max;}
  private isRest(input:OrderInput){const n=this.rules.needs;return !!n&&input.kind==='interact'&&input.interaction===n.rest.interaction;}
  /** Each resident's own house, as a rest spot: agent id to object id. Only its owner rests there. */ homes:Record<string,string>={};
  private open(o:{id:string},agentId:string){return !o.id.startsWith('casa-')||this.homes[agentId]===o.id;}
  /** The rest spot a character is using right now. */
  restingAt(id:string):string|undefined{const o=this.queue.activeFor(id);return o&&o.progress>0&&this.isRest(o.input)&&o.input.kind==='interact'?o.input.objectId:undefined;}
  /** Benches, and anything else that offers the rest action (the campfire). */
  private restSpot(o:{type:string}){const n=this.rules.needs!;return o.type===n.rest.objectType||!!this.rules.objectTypes.find(t=>t.id===o.type)?.interactions.some(i=>i.id===n.rest.interaction);}
  private slow(a:Agent){const n=this.rules.needs;return !!n&&(this.share(a,n.energy)<LOW||this.share(a,n.food)<LOW);}
  /** Why this character will not take on work now; empty when it will. */
  refusal(id:string){
    const a=this.agents[id];if(a.states.starving)return 'com muita fome. Dê comida primeiro.';
    if(!a.states.exhausted)return this.homeless(id)?'cansado e sem lugar para descansar. Construa um banco ou uma cama.':'';
    const places=this.rules.needs?this.restPlaces(id):[];
    return !places.length?'exausto e sem lugar para descansar. Construa um banco ou uma cama.':
      places.some(o=>this.freeToRest(o,id))?'exausto. Deixe descansar primeiro.':'exausto, e os lugares de descanso estão ocupados.';
  }
  /** Tired, and there is nothing at all on the map for it to rest on. */
  private homeless(id:string){const n=this.rules.needs;return !!n&&this.share(this.agents[id],n.energy)<LOW&&!this.restPlaces(id).length;}
  /** There is something it may rest on, taken or not. */
  canRest(id:string){return !this.rules.needs||this.restPlaces(id).length>0;}
  /** Where this character may rest, taken or not. */
  private restPlaces(id:string){return [...this.objects.values()].filter(o=>this.restSpot(o)&&this.open(o,id));}
  /** Nobody else is on it or on the way to it. */
  private freeToRest(o:{id:string},id:string){const by=this.queue.reservedBy(o.id);return !by||by.assignee===id;}
  /** Needs, mood and trust of a character, for the screens. Shares go from 0 to 1. */
  condition(id:string){
    const n=this.rules.needs,a=this.agents[id];if(!n||!a)return undefined;
    const energy=this.share(a,n.energy),food=this.share(a,n.food),o=this.queue.activeFor(id);
    return {energy,food,mood:this.moodNow(id)/1000,why:[...(this.cold.has(id)?['cold']:[]),...this.moodShift.get(id)?.causes??[]],trust:trustOf(a.attributes)/1000,
      cold:this.cold.has(id),working:!!o&&!this.isRest(o.input)&&o.progress>0&&o.input.kind!=='move',
      hungry:food<LOW,tired:energy<LOW,starving:!!a.states.starving,exhausted:!!a.states.exhausted,resting:!!o&&this.isRest(o.input)&&o.progress>0,
      /* Tired with no bench, bed, campfire or home to rest in: the screens ask the player to build one. */
      nowhereToRest:energy<LOW&&!this.restPlaces(id).some(o=>this.freeToRest(o,id))};
  }
  /** Mood from 0 to 1000, with everything that weighs on it. */
  moodNow(id:string){const n=this.rules.needs,a=this.agents[id];if(!n||!a)return 0;
    return Math.max(0,Math.min(1000,moodOf(a.attributes,this.share(a,n.energy),this.share(a,n.food))+(this.moodShift.get(id)?.shift??0)-(this.cold.has(id)?COLD:0)));}
  /** The day on the calendar, for what counts once a day. */ day=1;
  earnTrust(id:string,key:string,points:number){const a=this.agents[id];return a&&this.rules.needs?earnTrust(a.states,a.attributes,this.day,key,points):0;}
  /** What the end of the day will be judged by. */
  noteDay(id:string,working:boolean){const a=this.agents[id],n=this.rules.needs;if(a&&n)noteDay(a.states,a.attributes,this.day,{hungry:this.share(a,n.food)<LOW,limit:!!a.states.starving||!!a.states.exhausted,working});}
  /** Trust that counts apart from the daily ceiling. */
  bonusTrust(id:string,points:number){const a=this.agents[id];if(a&&this.rules.needs)addTrust(a.attributes,points);}
  /** A passing feeling from daily life. */
  feel(id:string,name:'cheer'|'upset',n:number){const a=this.agents[id];if(a&&this.rules.needs)addFeeling(a.attributes,name,n);}
  /** A meal is eaten on the spot; anything else is a present. Both are remembered. The caller takes the item. */
  give(id:string,item:string,meal?:{attribute:string;delta:number}[],taste:Present='neutral'){
    const n=this.rules.needs,a=this.agents[id];if(!n||!a)throw Error('Este projeto não usa necessidades.');
    if(meal){
      if(a.eating)throw Error('Já está comendo.');
      if(this.share(a,n.food)>.95)throw Error('Não está com fome agora.');
      // Rescuing someone who is starving counts; feeding is otherwise just care.
      if(a.states.starving)earnTrust(a.states,a.attributes,this.day,'meal',20);
      a.eating={item,ticks:0,effects:structuredClone(meal)};delete a.states.starving;addFeeling(a.attributes,'cheer',80);
    }else if(taste==='disliked'||taste==='junk'){addFeeling(a.attributes,'upset',200);}
    else if(taste==='dull'){addFeeling(a.attributes,'upset',60);}
    else{earnTrust(a.states,a.attributes,this.day,'gift',{favorite:20,liked:15,neutral:5}[taste]);addFeeling(a.attributes,'cheer',{favorite:400,liked:200,neutral:120}[taste]);}
  }
  /** Pot recipes without a number of their own tire as "cozinhar". */
  private effortOf(input:OrderInput){
    const effort=this.rules.needs?.effort,kind=input.kind==='fish'?'pescar':input.kind==='build'?'construir':input.kind==='interact'?input.interaction:'';
    return effort?.[kind]??(this.rules.pot&&(mixItems(kind)||this.rules.pot.recipes.some(r=>r.id===kind))?effort?.cozinhar:undefined)??1;
  }
  /** One turn of hunger and tiredness. Working costs most, walking half, standing a quarter. */
  private needsTick(){
    const n=this.rules.needs!,tick=this.world.tick;
    const rule=(id:string)=>this.rules.attributes.find(r=>r.id===id)!,energy=rule(n.energy),food=rule(n.food);
    for(const [id,a] of Object.entries(this.agents)){
      const change=(r:typeof energy,by:number)=>{a.attributes[r.id]=Math.max(0,Math.min(r.max,(a.attributes[r.id]??r.initial)+by));};
      const o=this.queue.activeFor(id),resting=!!o&&this.isRest(o.input),working=!!o&&!resting&&o.progress>0&&o.input.kind!=='move',walking=!!o&&!resting&&!working&&!o.waited&&!(o.input.kind==='move'&&o.progress>0);
      const trait=n.traits?.[id];
      const effort=working?this.effortOf(o!.input):1;
      // Hard work also makes hungrier, a quarter as much as it tires.
      change(food,spend(tick,(trait?.food??100)/100*(this.asleep.has(id)?.25:1)*(1+Math.max(0,effort-1)*.25))*food.perTick);
      // The bar stops while the character is on the way to rest, so a far bench costs nothing.
      if(!resting)change(energy,spend(tick,(working?effort:walking?.5:.25)*(trait?.energy??100)/100*(this.heatExposed.has(id)&&!this.asleep.has(id)?HEAT_ENERGY:1))*energy.perTick);
      // Tired with nothing to rest on: stays on its feet and gets no better, only crosser, until there is something.
      if(this.homeless(id))a.attributes.upset=Math.max(a.attributes.upset??0,CROSS);
      // Good spirits last: a favourite present is felt for about eight minutes, a hurt for two.
      if(a.attributes.cheer)a.attributes.cheer=Math.max(0,a.attributes.cheer-spend(tick,.25));
      if(a.attributes.upset)a.attributes.upset--;
      const stop=(state:'starving'|'exhausted',trust:number,upset:number)=>{
        a.states[state]='1';addTrust(a.attributes,trust);addFeeling(a.attributes,'upset',upset);
        for(const q of [...this.queue.orders])if((q.assignee??q.input.agentId)===id&&q.input.kind!=='move'&&!this.isRest(q.input))this.queue.cancel(q.seq);
      };
      if(this.share(a,n.food)<=0&&!a.states.starving&&!a.eating)stop('starving',this.atWork(id)?-60:0,300);
      if(a.states.starving&&this.share(a,n.food)>0)delete a.states.starving;
      if(this.share(a,n.energy)<=0&&!a.states.exhausted)stop('exhausted',this.atWork(id)?-60:0,400);
      if(a.states.exhausted&&this.share(a,n.energy)>=LOW)delete a.states.exhausted;
    }
  }
  /** How much faster than usual this character walks. */
  boost(agentId:string):number{return (walkBoost(this.level(agentId,WALK_SKILL))+abilityMods(this.agents[agentId]?.train).walk)*(this.running(agentId)?RUN:1);}
  /** Permanent ability effects of a resident. */
  mods(agentId:string){return abilityMods(this.agents[agentId]?.train);}
  /** Until which turn each one is running for it. Lasts seconds, so it is not saved. */
  private fright=new Map<string,number>();
  scare(agentId:string,ticks:number){this.fright.set(agentId,this.world.tick+ticks);}
  running(agentId:string){const until=this.fright.get(agentId);return until!==undefined&&this.world.tick<until;}
  /** What each resident is good at from the start. */ talents:Record<string,string>={};
  level(agentId:string,trade:string):number{return levelOfTrade(this.agents[agentId]?.train,trade,this.talents[agentId]);}
  private full:string[]=[];private gained:{entityId:string;at?:Point}[]=[];
  /** Counts work done; `key` names the thing, so its first time is worth more. */
  practise(agentId:string,trade:string,key:string,xp:number,at?:Point){
    const a=this.agents[agentId];if(!a)return;
    this.gained.push({entityId:agentId,...(at?{at:{x:at.x,y:at.y}}:{})});
    const t=a.train??=newTraining();t.done[trade]=(t.done[trade]??0)+1;
    if(earn(t,key,xp))this.full.push(agentId);
  }
  /** A moment on a building site. */
  building(agentId:string){const a=this.agents[agentId];if(!a)return;const t=a.train??=newTraining();t.done.construir=(t.done.construir??0)+1;}
  built(agentId:string,key:string){const a=this.agents[agentId];if(!a)return;this.gained.push({entityId:agentId});if(earn(a.train??=newTraining(),key,20))this.full.push(agentId);}
  private walked(agentId:string){
    const a=this.agents[agentId];if(!a)return;
    const t=a.train??=newTraining();t.done[WALK_SKILL]=(t.done[WALK_SKILL]??0)+1;
  }
  private far:{entityId:string;tiles:number}[]=[];
  /** Tiles in a straight line to where the order happens, when that is a long way. */
  private warnFar(input:OrderInput){
    const id=input.agentId;if(!id)return;
    const me=this.world.entities.find(e=>e.id===id);
    const to:Point|undefined=input.kind==='move'?input:input.kind==='fish'?input:input.kind==='interact'?this.objects.get(input.objectId):this.sites?.area(input.siteId);
    if(!me||!to)return;
    const tiles=Math.round(Math.hypot(to.x-me.x,to.y-me.y));
    if(tiles>LONG_WALK){this.far=this.far.filter(f=>f.entityId!==id);this.far.push({entityId:id,tiles});}
  }
  /** Set by the game: may send an order somewhere else, or refuse it (rain over an open fire). */
  gate?:(input:OrderInput)=>OrderInput;
  /** Set by the game: why an order already given can no longer be done. */
  halt?:(input:OrderInput)=>string|undefined;
  /** What a character is doing right now at a thing of the map. */
  workingOn(id:string){const o=this.queue.activeFor(id);return o&&o.progress>0&&o.input.kind==='interact'?o.input:undefined;}
  /** Turns left before this object can be used again. */
  recovering(objectId:string){return this.cooldowns[objectId]??0;}
  usedAt(x:number,y:number){return Object.keys(this.agents).some(id=>{const i=this.workingOn(id),t=i&&this.objects.get(i.objectId);return !!t&&t.x===x&&t.y===y;});}
  anyoneNear(x:number,y:number,reach:number){return this.world.entities.some(e=>this.agents[e.id]&&Math.max(Math.abs(e.x-x),Math.abs(e.y-y))<=reach);}
  order(input:OrderInput,notBefore?:number,auto=false):number{
    if(this.gate)input=this.gate(input);
    if(input.agentId&&!this.agents[input.agentId])throw Error('Unknown agent: '+input.agentId);
    const worker=input.agentId?this.agents[input.agentId]:undefined;
    if(worker&&input.kind!=='move'&&!this.isRest(input)&&this.refusal(input.agentId!))throw Error('Não vai agora: está '+this.refusal(input.agentId!));
    if(input.kind==='interact'&&input.agentId&&!this.open({id:input.objectId},input.agentId))throw Error('Esta não é a casa dele.');
    // Being asked for something else ends a rest taken on its own.
    if(worker)for(const o of [...this.queue.orders])if(o.auto&&(o.assignee??o.input.agentId)===input.agentId&&this.isRest(o.input)&&!worker.states.exhausted)this.queue.cancel(o.seq);
    if(input.kind==='interact'&&!this.interaction(input.objectId,input.interaction))throw Error('Unknown interaction: '+input.objectId+'.'+input.interaction);
    // A new order interrupts staying at a go-there destination at once.
    if(input.agentId)for(const o of [...this.queue.orders])if(o.status==='active'&&o.input.kind==='move'&&o.progress>0&&(o.assignee??o.input.agentId)===input.agentId)this.queue.cancel(o.seq);
    // A new order replaces one the character was only waiting on, and frees the object for others.
    for(const o of [...this.queue.orders])if(o.waited&&((o.assignee??o.input.agentId)===input.agentId&&input.agentId||o.input.kind==='interact'&&input.kind==='interact'&&o.input.objectId===input.objectId))this.queue.cancel(o.seq);
    const seq=this.queue.add(input,auto,notBefore).seq;
    this.warnFar(input);
    return seq;
  }
  cancel(seq:number){return this.queue.cancel(seq);}
  /** The resident's own flags, without copying the whole of it; read only. */
  statesOf(id:string):Readonly<Record<string,string>>|undefined{return this.agents[id]?.states;}
  agentState(id:string):Agent|undefined{return this.agents[id]&&structuredClone(this.agents[id]);}
  /** Carries a character's inventory, needs and states across maps. */
  setAgent(id:string,agent:Agent){if(!this.agents[id])throw Error('Unknown agent: '+id);this.agents[id]=structuredClone(agent);}
  setState(id:string,name:string,value:string){
    const a=this.agents[id];if(!a)throw Error('Unknown agent: '+id);
    if(value)a.states[name]=value;else delete a.states[name];
  }
  /** Adds or removes items; never below zero. Returns the new amount. */
  changeItem(id:string,item:string,delta:number):number{
    const a=this.agents[id];if(!a)throw Error('Unknown agent: '+id);
    return a.inventory[item]=Math.max(0,(a.inventory[item]??0)+delta);
  }
  changeAttribute(id:string,attribute:string,value:number,relative:boolean):number{
    const a=this.agents[id];if(!a)throw Error('Unknown agent: '+id);
    const rule=this.rules.attributes.find(r=>r.id===attribute);if(!rule)throw Error('O projeto não tem o atributo "'+attribute+'". Crie-o nas regras.');
    return a.attributes[attribute]=Math.max(0,Math.min(rule.max,Math.round(relative?(a.attributes[attribute]??rule.initial)+value:value)));
  }
  /** What a character is doing now, for indicators. */
  activity(agentId:string):{state:'idle'|'walking'|'working';progress:number;label:string;visual?:Interaction['workVisual'];target?:Point;needs?:{item:string;count:number}[];/** Footprint of the building being worked on. */ site?:{x:number;y:number;w:number;h:number};/** What a recipe is making. */ product?:string}{
    if(this.agents[agentId]?.eating)return {state:'working',progress:this.eating(agentId)!.progress,label:'Comendo'};
    const o=this.queue.activeFor(agentId);
    if(!o){const states=this.agents[agentId]?.states;return {state:'idle',progress:0,label:states?.starving?'Pedindo comida':states?.exhausted?(this.condition(agentId)?.nowhereToRest?'Exausto, sem lugar para descansar':'Exausto'):''};}
    if(this.isRest(o.input))return o.progress?{state:'idle',progress:this.share(this.agents[agentId],this.rules.needs!.energy),label:'Descansando'}:{state:'walking',progress:0,label:'Indo descansar'};
    const want=this.toolOf(o),from=o.input.kind==='interact'?this.interaction(o.input.objectId,o.input.interaction)?.toolFrom:undefined;
    const missing=this.needsOf(this.agents[agentId],o),tool=want&&this.lacksTool(this.agents[agentId],want,from);
    if(tool&&missing.length){
      const stored=(this.stock?.count(tool)??0)>0&&!!this.stock?.spots?.().length,full=stored&&!this.fits(this.agents[agentId],tool);
      const fetching=stored&&!full&&!this.cutOff.has(agentId);
      return {state:fetching?'walking':'idle',progress:0,label:fetching?'Buscando ferramenta no armazém':full?'Mochila cheia, sem espaço para a ferramenta':
        stored?'Sem caminho até o armazém':'Esperando ferramenta',needs:missing};
    }
    if(o.waited&&missing.length)return {state:'idle',progress:0,label:'Esperando ingredientes',needs:missing};
    if(o.input.kind==='move')return o.progress>0?{state:'idle',progress:0,label:'Ficando por aqui'}:{state:'walking',progress:0,label:'indo'};
    if(o.input.kind==='build'){
      const site=o.input.siteId,area=this.sites?.area(site),name=this.sites?.name(site)??'';
      if(!area)return {state:'idle',progress:0,label:''};
      if(o.progress<2)return {state:o.progress?'idle':'walking',progress:0,label:o.progress?'Sem material':'Indo construir'};
      return {state:'working',progress:this.sites!.progress(site),label:'Construindo '+name,site:{x:area.x,y:area.y,w:area.w,h:area.h},...(this.sites!.visual?{visual:this.sites!.visual,target:{x:area.x+(area.w-1)/2,y:area.y+(area.h-1)/2}}:{})};
    }
    if(o.input.kind==='fish')return o.progress?{state:'working',progress:Math.min(1,o.progress/castTicks(o.seq,o.completed,agentId)),label:'Pescando'}:{state:'walking',progress:0,label:'Indo pescar'};
    const a=this.interaction(o.input.objectId,o.input.interaction),hidden=!!mixItems(o.input.interaction)&&!!a&&!this.made(a.id);
    return {state:o.progress?'working':'walking',progress:a?Math.min(1,o.progress/(a.work*10)):0,label:hidden?'Cozinhando':a?.label??'',...(a?.recipe&&!hidden?{product:a.gives[0]?.item}:{}),...(o.progress&&a?.workVisual?{visual:a.workVisual,target:this.objects.get(o.input.objectId)}:{})};
  }
  /** The item leaves the bag now; its effects arrive when the meal ends. */
  eat(agentId:string,item:string,effects:{attribute:string;delta:number}[]){
    const a=this.agents[agentId];
    if(!a||!(a.inventory[item]>0))throw Error('Este item não está na mochila.');
    if(a.eating)throw Error('Já está comendo.');
    if(a.inventory[item]===1)delete a.inventory[item];else a.inventory[item]--;
    a.eating={item,ticks:0,effects:structuredClone(effects)};delete a.states.starving;
    this.clampLocks(a);
  }
  /** Keeps `count` of an item in the bag (0 frees it). */
  lock(agentId:string,item:string,count:number){const a=this.agents[agentId];if(!a)return;(a.locked??={})[item]=Math.max(0,count);this.clampLocks(a);}
  private clampLocks(a:Agent){
    for(const [item,n] of Object.entries(a.locked??{})){const most=Math.min(n,a.inventory[item]??0);if(most>0)a.locked![item]=most;else delete a.locked![item];}
    if(a.locked&&!Object.keys(a.locked).length)delete a.locked;
  }
  /** The attribute a character is short of and could restore by eating. */
  private appetite(a:Agent){
    return this.rules.attributes.find(r=>{
      if(!Object.values(this.foods).some(list=>list.some(e=>e.attribute===r.id&&e.delta>0)))return false;
      const below=this.rules.needs?.food===r.id?Math.round(r.max*PECKISH):this.rules.autonomy.find(x=>x.attribute===r.id)?.below??Math.round(r.max*.3);
      return (a.attributes[r.id]??r.initial)<below;
    })?.id;
  }
  /** A friend's company shortens a bad spell. */
  soothe(id:string){const a=this.agents[id];if(a?.attributes.upset)a.attributes.upset=Math.floor(a.attributes.upset/4);}
  /** A food this one could hand over: something beyond what is kept. */
  spareFood(id:string){const n=this.rules.needs,a=this.agents[id];if(!n||!a)return;return this.meals(a,n.food).find(m=>m.free>0)?.item;}
  /** A routine meal: eats real free food from the bag, or nothing. No food, no recovery. */
  eatSpare(id:string):boolean{const n=this.rules.needs,a=this.agents[id];
    if(!n||!a||a.eating||this.share(a,n.food)>=.8)return false;
    const item=this.spareFood(id);if(!item)return false;
    this.eat(id,item,this.foods[item]);return true;}
  pass(from:string,to:string,item:string){const a=this.agents[from],b=this.agents[to];if(!a||!b||!(a.inventory[item]>0))return false;
    if(!--a.inventory[item])delete a.inventory[item];b.inventory[item]=(b.inventory[item]??0)+1;return true;}
  private meals(a:Agent,attribute:string){
    return Object.entries(a.inventory).filter(([item,n])=>n>0&&this.foods[item]?.some(e=>e.attribute===attribute&&e.delta>0))
      .map(([item,count])=>({item,free:count-(a.locked?.[item]??0),delta:this.foods[item].find(e=>e.attribute===attribute)!.delta}));
  }
  /** Doing what the player asked. Seeing to its needs waits until that is over. */
  private atWork(id:string){return this.onDuty.has(id)||this.queue.orders.some(o=>!o.auto&&(o.status==='active'||o.status==='queued')&&(o.assignee??o.input.agentId)===id&&o.input.kind!=='move'&&!this.isRest(o.input));}
  /** A hungry character eats its own free food, the simplest first; never in the middle of a task. */
  private snack(){
    for(const [agentId,a] of Object.entries(this.agents)){
      this.clampLocks(a);
      if(a.eating||this.manual.has(agentId)||this.held.has(agentId)||this.atWork(agentId))continue;
      const need=this.appetite(a);if(!need)continue;
      const meal=this.meals(a,need).filter(m=>m.free>0).sort((x,y)=>x.delta-y.delta||(x.item<y.item?-1:1))[0];
      if(meal)this.eat(agentId,meal.item,this.foods[meal.item]);
    }
  }
  eating(agentId:string){const e=this.agents[agentId]?.eating;return e&&{item:e.item,progress:e.ticks/EAT_TICKS};}
  private chew(){
    for(const a of Object.values(this.agents)){
      if(!a.eating||++a.eating.ticks<EAT_TICKS)continue;
      for(const e of a.eating.effects){const rule=this.rules.attributes.find(r=>r.id===e.attribute);if(rule)a.attributes[e.attribute]=Math.max(0,Math.min(rule.max,(a.attributes[e.attribute]??rule.initial)+e.delta));}
      delete a.eating;
    }
  }
  /** Whether a water cell has fish marked on it today; set by the game that knows the day. */ hotspot?:(water:Point)=>boolean;
  /** Whether this catch may get away even at a marked place. */ slippery?:(item:string)=>boolean;
  /** How rare a catch is, for the better bait. */ rarityOf?:(item:string)=>string|undefined;
  /** What bites more often in a water cell because a rare shoal is passing there. */ shoal?:(water:Point)=>ReadonlySet<string>|undefined;
  /** What lives in a water cell and at what hour it bites; set by the game that knows the map and the clock. */ waters?:(water:Point)=>{water?:string;hour:number}&Surroundings;
  /** The catch table of a cast: the marked places have their own. */
  private water(o:Order){
    const hot=o.input.kind==='fish'&&!!this.rules.fishingSpots&&!!this.hotspot?.({x:o.input.waterX,y:o.input.waterY});
    const all=hot?this.rules.fishingSpots!.species:this.rules.fishing,at=o.input.kind==='fish'?this.waters?.({x:o.input.waterX,y:o.input.waterY}):undefined;
    const base=at?biting(all,at.water,at.hour,at):all;
    // A water in its rare state brings up its rare catch on the first casts (guaranteed), then rarer and rarer.
    const cfg=at?.rare&&at.area?this.rules.waters?.find(w=>w.id===at.area)?.rare:undefined;
    const species=cfg?base?.map(s=>{
      if(!s.rare)return s;
      const n=o.completed??0,g=cfg.guarantee??0;
      const weight=n<g?100000:s.weight*Math.pow((cfg.decay??100)/100,n-g+1);
      return {...s,weight:Math.max(1,Math.round(weight))};
    }):base;
    const rare=hot&&o.input.kind==='fish'?this.shoal?.({x:o.input.waterX,y:o.input.waterY}):undefined,boost=this.rules.fishingSpots?.shoals?.boost??1;
    return {hot,species:rare?species?.map(s=>rare.has(s.item)?{...s,weight:s.weight*boost}:s):species};
  }
  /** What a better bait in the bag brings up here; nothing without one, or where nothing rare enough bites. */
  private lured(agentId:string,species:Rules['fishing']){
    const lure=this.rules.lure;if(!lure||!this.agents[agentId]?.inventory[lure.item])return;
    for(const rarity of lure.rarities){const best=species?.filter(s=>this.rarityOf?.(s.item)===rarity);if(best?.length)return best;}
    return;
  }
  /** What bites: bait in the bag gives a common catch a second try; a better rod makes junk lighter and rare fish likelier. */
  private bite(o:Order,agentId:string,species:Rules['fishing']){
    const a=this.agents[agentId],step=a?this.bestStep(a,'pescar'):undefined;
    const light=weighJunk(species,step?.trash),lighter=step?.rare?weighSome(light,step.rare,s=>['raro','lendario'].includes(this.rarityOf?.(s.item)??'')):light;
    const best=this.lured(agentId,lighter);if(best)return catchSpecies(o.seq,o.completed,agentId,best);
    const item=catchSpecies(o.seq,o.completed,agentId,lighter),bait=this.rules.bait;
    return bait&&a?.inventory[bait.item]&&bait.common.includes(item)?catchSpecies(o.seq+7919,o.completed,agentId,lighter):item;
  }
  /** Where in the cast a fishing character is, for the animation. */
  fishing(agentId:string):FishingPhase|undefined{
    const o=this.queue.activeFor(agentId);if(!o||o.input.kind!=='fish'||!o.progress)return undefined;
    const item=this.bite(o,agentId,this.water(o).species),water={x:o.input.waterX,y:o.input.waterY},total=this.castTotal(o,agentId),p=o.progress;
    if(p<=CAST_TICKS)return {phase:'cast',t:p/CAST_TICKS,water,item};
    if(p<=total-REEL_TICKS)return {phase:'wait',t:(p-CAST_TICKS)/(total-REEL_TICKS-CAST_TICKS),water,item};
    return {phase:'reel',t:(p-(total-REEL_TICKS))/REEL_TICKS,water,item};
  }
  private castTotal(o:Order,id:string){const base=castTicks(o.seq,o.completed,id),wait=Math.max(1,Math.round((base-CAST_TICKS-REEL_TICKS)*heatFishing(this.heatHour,this.heat).wait*tideFishing(this.tide).wait));
    // Pescador paciente (pace) and the trade level shorten the wait, never the cast or the reel.
    const pace=(abilityMods(this.agents[id]?.train).pace.pesca??0)+this.level(id,FISH_SKILL);
    return CAST_TICKS+Math.max(1,Math.round(wait*10/(10+pace)))+REEL_TICKS;}
  /** A character's own bag holds nine kinds of item. */
  private fits(a:Agent,item:string){return (a.inventory[item]??0)>0||Object.values(a.inventory).filter(n=>n>0).length<BAG_SLOTS+abilityMods(a.train).bag;}
  private fish(o:Order,agent:Agent,close:(o:Order,s:'done'|'failed',reason?:string)=>void,events:SimEvent[]){
    const id=o.assignee!,{hot,species}=this.water(o),item=this.bite(o,id,species);
    if(!this.fits(agent,item)){close(o,'failed','mochila cheia');return;}
    // A worn rod loses a beat now and then.
    if(this.worn(agent,'pescar')&&o.progress<this.castTotal(o,id)-REEL_TICKS-1&&o.progress>CAST_TICKS&&this.world.tick%10*10>=this.rules.wear!.pace)return;
    if(++o.progress<this.castTotal(o,id))return;
    this.toolUse(id,agent,'pescar',events);

    if(hot&&!this.slippery?.(item)||catches(o.seq,o.completed,id,this.level(id,FISH_SKILL)*2,heatFishing(this.heatHour,this.heat).chance+tideFishing(this.tide).chance+abilityMods(agent.train).catchFish/100)){
      const bait=this.lured(id,species)?this.rules.lure!.item:this.rules.bait?.item;if(bait&&agent.inventory[bait])agent.inventory[bait]--;
      // Mãos de pescador: now and then a second one comes with it.
      const extra=roll('extra-fish:'+o.seq+':'+o.completed+':'+id)<(abilityMods(agent.train).extra.pesca??0)?1:0;
      // A rod's gift: the catch may come doubled, but a legendary one never does.
      const rod=this.bestStep(agent,'pescar'),twin=rod?.double&&this.rarityOf?.(item)!=='lendario'&&roll('twins:'+o.seq+':'+o.completed+':'+id)<rod.double?1:0;
      const count=1+extra+twin;
      agent.inventory[item]=(agent.inventory[item]??0)+count;this.practise(id,FISH_SKILL,'pescar:'+item,20);
      const input=o.input as {waterX:number;waterY:number};
      events.push({type:'items.collected',entityId:id,at:{x:input.waterX,y:input.waterY},items:[{item,count}]});close(o,'done');return;
    }
    events.push({type:'fish.missed',entityId:id,...(hot?{item}:{})});o.completed++;o.progress=0;
    if(o.completed>=MAX_CASTS)close(o,'failed','os peixes escaparam');
  }
  /** Direct control (player input): cancels the character's orders and moves it to a free cell. */
  place(agentId:string,to:Point,preciseFoot?:Point):boolean{
    const world=this.world.snapshot(),me=world.entities.find(e=>e.id===agentId);
    const safe=preciseFoot?Math.floor(preciseFoot.x)===to.x&&Math.floor(preciseFoot.y)===to.y&&this.collision.boxFree(...footBox(preciseFoot)):this.collision.passable(to);
    if(!me||!safe||world.entities.some(e=>e.id!==agentId&&key(e)===key(to)))return false;
    for(const o of [...this.queue.orders])if((o.assignee??o.input.agentId)===agentId)this.queue.cancel(o.seq);
    const step=Math.abs(to.x-me.x)+Math.abs(to.y-me.y);if(step>0&&step<=2)this.walked(agentId);
    this.world.relocate(agentId,to,[...new Map([...this.project.scene.blocked,...[...this.objects.values()].filter(o=>!usesArtCollision(this.project.scene,o))].map(p=>[key(p),{x:p.x,y:p.y}])).values()]);
    return true;
  }
  /** Characters with a speed skip ticks; one cell per tick is the fastest a simulated one walks. */
  private paced(agentId:string):boolean{
    const e=this.project.scene.entities.find(x=>x.id===agentId);
    const speed=e?.speed??this.project.characters?.find(c=>c.id===e?.model)?.speed;
    const agent=this.agents[agentId];
    if(!this.running(agentId)&&(agent&&this.slow(agent)||this.sleepy.has(agentId))&&this.world.tick%2===0)return false;
    // The upset drag their feet a little.
    if(!this.running(agentId)&&this.rules.needs&&this.moodNow(agentId)<UPSET&&this.world.tick%4===1)return false;
    if(speed===undefined)return true;
    const rate=Math.min(1,speed*this.boost(agentId)/TICKS_PER_SECOND),tick=this.world.tick;
    return Math.floor((tick+1)*rate)>Math.floor(tick*rate);
  }
  /** The tool this work needs and the character does not carry. The shared stock does not count. */
  /** All steps of a work's tool (basic first); empty when the work needs no tool. */
  private stepsOf(interaction:string){return toolSteps(this.rules,interaction);}
  /** The best step this character carries for the work: the highest one present in its bag. */
  private bestStep(a:Agent,interaction:string){const steps=this.stepsOf(interaction);for(let i=steps.length-1;i>=0;i--)if(a.inventory[steps[i].item])return steps[i];return undefined;}
  /** The step of the tool a character would work with now, with its gifts; absent when the work needs no tool. */
  toolStepOf(id:string,interaction:string){const a=this.agents[id];return a?this.bestStep(a,interaction):undefined;}
  /** The step of a tool item (for its uses and repair cost). */
  private stepOf(item:string){for(const inter of Object.keys(this.rules.tools??{})){const s=this.stepsOf(inter).find(x=>x.item===item);if(s)return s;}return undefined;}
  /** Which step of the work's tool the character carries, counting from 1; 0 when it carries none. */
  private stepAt(a:Agent,interaction:string){
    const steps=this.stepsOf(interaction);
    for(let i=steps.length-1;i>=0;i--)if(a.inventory[steps[i].item])return i+1;
    return 0;
  }
  /** The tool this work asks for and the character does not carry: the basic one, or from `from` up (1 is the basic tool). */
  private lacksTool(a:Agent,interaction:string,from=1){
    const steps=this.stepsOf(interaction);if(!steps.length)return;
    const need=Math.min(Math.max(1,from),steps.length);
    if(this.stepAt(a,interaction)>=need)return;
    return steps[need-1].item;
  }
  private toolUse(id:string,a:Agent,interaction:string,events:SimEvent[]){
    const rule=this.rules.wear,step=this.bestStep(a,interaction);if(!rule||!step||step.everlasting)return;
    const uses=step.uses??rule.uses,before=a.wear?.[step.item]??0;if(before>=uses)return;
    (a.wear??={})[step.item]=before+1;
    if(before+1===uses)events.push({type:'tool.worn',entityId:id,item:step.item});
  }
  /** Wear of each tool a character carries, from 0 (new) to 1 (worn out). */
  wearOf(id:string):Record<string,number>{
    const a=this.agents[id],rule=this.rules.wear;if(!a||!rule)return {};
    const out:Record<string,number>={};
    for(const inter of Object.keys(this.rules.tools??{}))for(const s of this.stepsOf(inter))if(a.inventory[s.item]&&!s.everlasting&&out[s.item]===undefined)out[s.item]=(a.wear?.[s.item]??0)/(s.uses??rule.uses);
    return out;
  }
  /** The worn tools this character could have mended now. */
  mendable(id:string){const a=this.agents[id];return a?this.toMend(a):[];}
  /** Wear of each tool a character has used, by tool id (0 new, up to `uses`), even one no longer in the bag. */
  wearCounts(id:string):Record<string,number>{return {...(this.agents[id]?.wear??{})};}
  /** Mends the given tools of a character at once: their wear goes back to new. */
  mendTools(id:string,tools:readonly string[]){const a=this.agents[id];if(a?.wear)for(const t of tools)delete a.wear[t];}
  private worn(a:Agent,interaction:string){const rule=this.rules.wear,step=this.bestStep(a,interaction);return !!rule&&!!step&&!step.everlasting&&(a.wear?.[step.item]??0)>=(step.uses??rule.uses);}
  /** Tools worth mending: past half of their life. */
  private toMend(a:Agent){const rule=this.rules.wear;if(!rule)return [];
    const out=new Set<string>();
    for(const inter of Object.keys(this.rules.tools??{}))for(const s of this.stepsOf(inter))if(a.inventory[s.item]&&!s.everlasting&&(a.wear?.[s.item]??0)*2>=(s.uses??rule.uses))out.add(s.item);
    return [...out];
  }
  /** What this action takes from this character; mending costs as much as there is to mend. */
  private costOf(a:Agent,i:Interaction){
    if(!i.repairs)return i.requires;
    const rule=this.rules.wear!,cost:Record<string,number>={};
    // Especialista em reparos: cheaper mending, but never free of material.
    const off=abilityMods(a.train).repair;
    for(const t of this.toMend(a)){const rep=this.stepOf(t)?.repair,item=rep?.item??rule.repair.item,count=rep?.count??rule.repair.count;
      cost[item]=(cost[item]??0)+Math.max(1,Math.ceil(count*(100-off)/100));}
    return [...i.requires,...Object.entries(cost).map(([item,count])=>({item,count}))];
  }
  private toolOf(o:Order){return o.input.kind==='fish'?'pescar':o.input.kind==='interact'?o.input.interaction:'';}
  /** The tool, or for a recipe the ingredients, that keep this order from being done right now. */
  private needsOf(a:Agent,o:Order):{item:string;count:number}[]{
    if(o.input.kind!=='interact'&&o.input.kind!=='fish')return [];
    const action=o.input.kind==='interact'?this.interaction(o.input.objectId,o.input.interaction):undefined;
    const tool=this.lacksTool(a,this.toolOf(o),action?.toolFrom);if(tool)return [{item:tool,count:1}];
    if(o.input.kind!=='interact')return [];
    return action?.recipe?action.requires.map(r=>({item:r.item,count:r.count-(a.inventory[r.item]??0)})).filter(r=>r.count>0):[];
  }
  /** Blocked: balloon up for BLOCKED_WAIT_TICKS, then the order expires. */
  private wait(o:Order,agent:Agent,needs:{item:string;count:number}[],close:(o:Order,s:'failed',reason:string,unmet?:UnmetOrder)=>void,events:SimEvent[]){
    o.progress=0;o.stuck=0;o.waited=(o.waited??0)+1;
    if(o.waited===1)events.push({type:'items.missing',entityId:o.assignee!,items:needs});
    if(o.waited<BLOCKED_WAIT_TICKS)return;
    // Queued orders waiting on the same thing expire with it, at the same instant.
    const twins=this.queue.orders.filter(x=>x!==o&&x.status==='queued'&&(x.assignee??x.input.agentId)===o.assignee&&this.needsOf(agent,x).some(n=>n.item===needs[0].item));
    for(const other of twins)close(other,'failed','espera esgotada');
    /* An order the player gave says who gave up, what was missing and how many orders left with it,
       so the screen can warn about it. Routine work the character chose itself stays silent. */
    close(o,'failed','espera esgotada',o.auto?undefined:{entityId:o.assignee!,items:needs,dropped:1+twins.length});
  }
  /** Coins a mending asks for: per tool mended, when the game's wear says so. */
  private mendCoins(a:Agent,i:Interaction){const rule=this.rules.wear;if(!rule||!i.repairs)return 0;let coins=0;for(const t of this.toMend(a))coins+=this.stepOf(t)?.repair?.coins??rule.repair.coins??0;
    return Math.floor(coins*(100-abilityMods(a.train).repair)/100);}
  private has(a:Agent,i:Interaction){const coins=this.mendCoins(a,i);return this.costOf(a,i).every(r=>(a.inventory[r.item]??0)+(i.recipe?0:this.stock?.count(r.item)??0)>=r.count)&&(!coins||(this.wallet?.coins()??0)>=coins);}
  /** Goes to the nearest thing that gives food for free: ripe fruit, a bush, a ready crop. The snack follows. */
  private forage(agentId:string,a:Agent,from:Point,food:string){
    const feeds=(item:string)=>!!this.foods[item]?.some(e=>e.attribute===food&&e.delta>0);
    const distance=(o:Point)=>Math.abs(o.x-from.x)+Math.abs(o.y-from.y);
    const found=[...this.objects.values()].sort((x,y)=>distance(x)-distance(y)||(x.id<y.id?-1:1));
    for(const o of found){
      if(this.cooldowns[o.id]||!this.open(o,agentId)||this.queue.reservedBy(o.id)||this.queue.orders.some(q=>q.status==='queued'&&q.input.kind==='interact'&&q.input.objectId===o.id))continue;
      const action=this.type(o)?.interactions.find(i=>{
        if(i.recipe||i.requires.length||this.lacksTool(a,i.id,i.toolFrom))return false;
        const got=i.fruitHarvest?this.fruit?.(o.id,false)??[]:i.gives;
        return got.some(g=>feeds(g.item)&&this.fits(a,g.item));
      });
      if(!action)continue;
      this.queue.add({kind:'interact',agentId,objectId:o.id,interaction:action.id,priority:55},true);return true;
    }
    return false;
  }
  private autonomy(){
    // A self-assigned order whose object became busy is dropped, so another object can be chosen.
    for(const o of [...this.queue.orders])
      if(o.auto&&o.status==='queued'&&o.input.kind==='interact'&&(this.cooldowns[o.input.objectId]||this.queue.reservedBy(o.input.objectId)))this.queue.cancel(o.seq);
    for(const [agentId,a] of Object.entries(this.agents).sort(([x],[y])=>x<y?-1:1)){
      if(this.manual.has(agentId)||this.held.has(agentId)||this.onDuty.has(agentId)||this.queue.hasOpenFor(agentId))continue;
      const position=this.world.entities.find(e=>e.id===agentId)!;
      const wants=[...this.rules.autonomy].sort((x,y)=>y.priority-x.priority);
      const n=this.rules.needs;
      if(n&&(a.states.exhausted||this.share(a,n.energy)<LOW)){
        const distance=(o:Point)=>Math.abs(o.x-position.x)+Math.abs(o.y-position.y);
        const bench=[...this.objects.values()].filter(o=>this.restSpot(o)&&this.open(o,agentId)&&!this.queue.reservedBy(o.id)&&!this.queue.orders.some(q=>q.status==='queued'&&q.input.kind==='interact'&&q.input.objectId===o.id))
          .sort((x,y)=>distance(x)-distance(y)||(x.id<y.id?-1:1))[0];
        if(bench){this.queue.add({kind:'interact',agentId,objectId:bench.id,interaction:n.rest.interaction,priority:60},true);continue;}
      }
      if(n&&!a.eating&&!this.asleep.has(agentId)&&!a.states.exhausted&&this.share(a,n.food)<PECKISH&&!this.meals(a,n.food).some(m=>m.free>0)&&this.forage(agentId,a,position,n.food))continue;
      for(const rule of wants){
        // Food is foraged above and rest is the bench.
        if(n&&(rule.attribute===n.food||rule.attribute===n.energy)||this.refusal(agentId))continue;
        if(a.attributes[rule.attribute]>=rule.below)continue;
        const distance=(o:Point)=>Math.abs(o.x-position.x)+Math.abs(o.y-position.y);
        const target=[...this.objects.values()]
          .filter(o=>o.type===rule.objectType&&!this.cooldowns[o.id]&&!this.queue.reservedBy(o.id)&&!this.lacksTool(a,rule.interaction,this.interaction(o.id,rule.interaction)?.toolFrom)&&this.has(a,this.interaction(o.id,rule.interaction)!))
          .sort((x,y)=>distance(x)-distance(y)||(x.id<y.id?-1:1))[0];
        if(!target)continue;
        this.queue.add({kind:'interact',agentId,objectId:target.id,interaction:rule.interaction,priority:rule.priority},true);
        break;
      }
    }
  }
  /** Who found no way to a warehouse, and the turn to look again. */
  private cutOff=new Map<string,number>();
  tick():SimEvent[]{
    const events:SimEvent[]=[];
    const {width,height}=this.project.scene;
    for(const [id,n] of Object.entries(this.cooldowns))if(n<=1)delete this.cooldowns[id];else this.cooldowns[id]=n-1;
    const needs=this.rules.needs;if(needs)this.needsTick();
    for(const a of Object.values(this.agents))for(const rule of this.rules.attributes)if(rule.id!==needs?.energy&&rule.id!==needs?.food)
      a.attributes[rule.id]=Math.max(0,Math.min(rule.max,(a.attributes[rule.id]??rule.initial)+rule.perTick));
    this.chew();
    this.snack();
    this.autonomy();
    this.queue.assign(Object.keys(this.agents),o=>o.input.kind!=='interact'||!this.cooldowns[o.input.objectId]);
    const close=(o:Order,status:'done'|'failed',reason='',unmet?:UnmetOrder)=>{this.queue.finish(o,status,reason);events.push({type:status==='done'?'order.done':'order.failed',seq:o.seq,reason,...unmet?{unmet}:{}});};
    const before=this.world.snapshot().entities;
    const moves:Command[]=[],walking:Order[]=[];
    const claimed=new Set<string>(),arrived=new Map<string,Order[]>();
    for(const agentId of Object.keys(this.agents).sort()){
      const o=this.queue.activeFor(agentId);if(!o||this.held.has(agentId)||this.agents[agentId].eating||(o.notBefore!==undefined&&this.world.tick<o.notBefore))continue;
      const me=before.find(e=>e.id===agentId)!,agent=this.agents[agentId];
      // Staying at a go-there destination: counts down, urgent needs end it early.
      if(o.input.kind==='move'&&o.progress>0){if(agent.states.starving||agent.states.exhausted||--o.progress<=0)close(o,'done');continue;}
      // Missing tool is noticed at once, not at the task: fetch it from the warehouse, or wait where it stands.
      const want=this.toolOf(o),from=o.input.kind==='interact'?this.interaction(o.input.objectId,o.input.interaction)?.toolFrom:undefined;
      const tool=want&&this.lacksTool(agent,want,from);
      if(tool){
        const areas=this.stock?.spots?.()??[],near=(p:Point)=>areas.some(a=>beside(a,p)),now=this.world.tick;
        // With no way to any warehouse, looks again only now and then: a failed search walks the whole map.
        if(areas.length&&(this.stock?.count(tool)??0)>0&&this.fits(agent,tool)&&(this.cutOff.get(agentId)??0)<=now){
          this.cutOff.delete(agentId);
          if(near(me)){this.stock!.add(tool,-1);agent.inventory[tool]=(agent.inventory[tool]??0)+1;o.waited=undefined;continue;}
          const path=findPath(me,near,width,height,new Set([...this.blocked,...before.filter(e=>e.id!==agentId).map(key)]),this.collision.canStep)
            ??findPath(me,near,width,height,this.blocked,this.collision.canStep);
          if(path?.length){o.waited=undefined;if(this.paced(agentId)&&!claimed.has(key(path[0]))){claimed.add(key(path[0]));moves.push({type:'move',entityId:agentId,to:path[0]});walking.push(o);}continue;}
          this.cutOff.set(agentId,now+LOOK_AGAIN);
        }
        this.wait(o,agent,[{item:tool,count:1}],close,events);continue;
      }
      let goal:(p:Point)=>boolean;
      const stop=this.halt?.(o.input);if(stop){close(o,'failed',stop);continue;}
      if(o.input.kind==='move'){
        const to=o.input;goal=p=>p.x===to.x&&p.y===to.y;
        if(to.x>=width||to.y>=height||this.blocked.has(key(to))){close(o,'failed','destination blocked');continue;}
      }else if(o.input.kind==='fish'){
        const to=o.input;goal=p=>p.x===to.x&&p.y===to.y;
      }else if(o.input.kind==='build'){
        const area=this.sites?.area(o.input.siteId);
        if(!area){close(o,'done');continue;}
        goal=p=>beside(area,p);
      }else{
        const target=this.objects.get(o.input.objectId),action=this.interaction(o.input.objectId,o.input.interaction);
        if(!target||!action){close(o,'failed','object no longer exists');continue;}
        if(!action.recipe&&!this.lacksTool(agent,action.id,action.toolFrom)&&!this.has(agent,action)){
          close(o,'failed','missing items');
          events.push({type:'items.missing',entityId:agentId,items:this.costOf(agent,action).map(r=>({item:r.item,count:r.count-(agent.inventory[r.item]??0)-(this.stock?.count(r.item)??0)})).filter(r=>r.count>0)});
          continue;
        }
        if(action.repairs&&!this.toMend(agent).length){close(o,'failed','nada para consertar');continue;}
        if(action.fruitHarvest){
          const ripe=this.fruit?.(target.id,false)??[];
          if(!ripe.length){close(o,'failed','nenhuma fruta madura');continue;}
          if(!this.fits(agent,ripe[0].item)){close(o,'failed','mochila cheia');continue;}
        }
        if(!action.requires.length&&action.gives.some(g=>!this.fits(agent,g.item)&&!this.stock?.accepts(g.item))){close(o,'failed','mochila cheia');continue;}
        // Rest is reached from beside the bench, then sat on: the bench cell itself is
        // solid, so walking straight onto it could never find a path.
        goal=p=>this.isRest(o.input)?Math.abs(p.x-target.x)+Math.abs(p.y-target.y)<=1:Math.abs(p.x-target.x)+Math.abs(p.y-target.y)===1;
      }
      // Route around other characters; if they seal every route, plan through them and wait.
      const occupied=new Set(this.blocked);for(const e of before)if(e.id!==agentId)occupied.add(key(e));
      const step=this.collision.canStep;
      const path=findPath(me,goal,width,height,occupied,step)??findPath(me,goal,width,height,this.blocked,step);
      if(path===null){close(o,'failed','unreachable');continue;}
      const needs=this.needsOf(agent,o);
      if(path.length){
        o.waited=undefined;
        if(!this.paced(agentId))continue;
        // Slow ground: leaving it takes every other tick.
        if(this.collision.slow(me.x,me.y)&&this.world.tick%2===0)continue;
        if(!claimed.has(key(path[0]))){claimed.add(key(path[0]));moves.push({type:'move',entityId:agentId,to:path[0]});}
        walking.push(o);
      }else if(o.input.kind==='move'){if(o.input.linger)o.progress=o.input.linger;else close(o,'done');}
      else if(needs.length)this.wait(o,agent,needs,close,events);
      else if(o.input.kind==='build'){o.stuck=0;const list=arrived.get(o.input.siteId)??[];list.push(o);arrived.set(o.input.siteId,list);}
      else if(o.input.kind==='fish'){o.waited=undefined;this.fish(o,agent,close,events);}
      else this.work(o,agent,this.interaction(o.input.objectId,o.input.interaction)!,o.input.objectId,o.input.repeat,close,events);
    }
    for(const [site,here] of arrived){
      const team=this.queue.orders.filter(o=>(o.status==='active'||o.status==='queued')&&o.input.kind==='build'&&o.input.siteId===site);
      const who=(o:Order)=>({id:o.input.agentId!,agent:this.agents[o.input.agentId!]});
      // Who was assigned first works at full speed.
      const result=this.sites!.work(site,here.sort((a,b)=>a.seq-b.seq).map(who),team.map(who));
      for(const o of here)o.progress=result==='missing'?1:2;
      if(result==='done')for(const o of team)close(o,'done');
    }
    const moved=new Map(this.world.step(moves).map(m=>[m.entityId,m]));
    for(const id of moved.keys())this.walked(id);
    for(const f of this.far.splice(0))events.push({type:'walk.long',...f});
    for(const g of this.gained.splice(0))events.push({type:'train.xp',...g});
    for(const entityId of new Set(this.full.splice(0)))events.push({type:'train.points',entityId});
    for(const o of walking){
      const m=moved.get(o.assignee!);
      if(m){
        o.stuck=0;
        if(o.input.kind==='move'&&m.to.x===o.input.x&&m.to.y===o.input.y){if(o.input.linger)o.progress=o.input.linger;else close(o,'done');}
      }else if(++o.stuck>=STUCK_LIMIT)close(o,'failed','path blocked');
    }
    for(const m of moved.values())for(const r of enteredRegions(this.project.scene.regions??[],m.from,m.to))
      events.push({type:'region.entered',regionId:r.id,entityId:m.entityId,eventId:r.eventId});
    return events;
  }
  private work(o:Order,agent:Agent,action:Interaction,objectId:string,repeat:number,close:(o:Order,s:'done'|'failed',reason?:string)=>void,events:SimEvent[]){
    o.waited=undefined;
    const need=this.rules.needs;
    if(need&&action.id===need.rest.interaction){
      // Sit on it: step onto the bench cell itself, solid or not, and stay there resting.
      const seat=this.objects.get(objectId),me=this.world.entities.find(e=>e.id===o.assignee);
      if(seat&&me&&(me.x!==seat.x||me.y!==seat.y))this.world.relocate(o.assignee!,{x:seat.x,y:seat.y},
        [...new Map([...this.project.scene.blocked,...[...this.objects.values()].filter(x=>!usesArtCollision(this.project.scene,x))].map(q=>[key(q),{x:q.x,y:q.y}])).values()]);
      const r=this.rules.attributes.find(x=>x.id===need.energy)!;
      o.progress=1;agent.attributes[r.id]=Math.min(r.max,(agent.attributes[r.id]??r.initial)+Math.ceil(r.max/200));
      // Sent by the player, it sits for a while even if it was barely tired.
      o.completed++;
      if(this.share(agent,r.id)>=RESTED&&(o.auto||o.completed>=100)){delete agent.states.exhausted;close(o,'done');}
      return;
    }
    // Work without a named skill that yields something is gathering.
    const trade=tradeOf(action.skill)??(!action.recipe&&action.gives.length?tradeOf('gathering'):undefined);
    const level=trade?this.level(o.assignee!,trade.id):0;
    if(trade)this.doing.set(o.assignee!,trade.id);
    // Tired or hungry: half the pace.
    const mods=abilityMods(agent.train),pace=Math.round(10*paceOf(level))+(trade?(mods.pace[trade.id]??0)+(mods.pace['*']??0):0)+(need&&trustOf(agent.attributes)>=800?2:0)+(need&&this.moodNow(o.assignee!)>=CONTENT?1:0)+(need?this.hourPace.get(o.assignee!)??0:0);
    const step=this.bestStep(agent,action.id),faster=step?.speed?pace*step.speed/100:pace;
    const rate=Math.max(1,Math.round((this.worn(agent,action.id)?Math.ceil(faster*this.rules.wear!.pace/100):faster)*(this.heatExposed.has(o.assignee!)?HEAT_WORK:1)));
    o.progress+=this.slow(agent)?Math.ceil(rate/2):rate;
    if(o.progress<action.work*10)return;
    const paid=this.costOf(agent,action);
    for(const r of paid){
      // Own items first, the rest from the shared stock.
      const own=Math.min(agent.inventory[r.item]??0,r.count);
      if(own)agent.inventory[r.item]-=own;
      if(r.count>own)this.stock!.add(r.item,own-r.count);
    }
    // Aproveitamento: sometimes one common material comes back from the work.
    if(action.recipe&&paid.length&&roll('salvage:'+o.seq+':'+o.completed+':'+o.assignee)<mods.salvage)
      agent.inventory[paid[0].item]=(agent.inventory[paid[0].item]??0)+1;
    if(action.repairs){const mended=this.toMend(agent),coins=this.mendCoins(agent,action);for(const tool of mended)delete agent.wear![tool];if(coins)this.wallet?.pay(coins);}
    this.toolUse(o.assignee!,agent,action.id,events);
    // What a character gathers stays with it; what a recipe produces goes to the shared stock.
    const got:{item:string;count:number}[]=[];
    const burnt=!!action.burn&&this.made(action.id)&&roll(o.seq+':'+o.completed+':'+o.assignee)<action.burn-level*14-mods.burn;
    if(burnt)events.push({type:'cook.burnt',entityId:o.assignee!});
    /* Ripe fruit on a felled tree falls and is picked up with the wood, never lost:
       bag first, shared stock when the bag has no room for a new kind. */
    if(action.fruitHarvest||action.removes){
      const ripe=this.fruit?.(objectId,false)??[];
      if(action.fruitHarvest&&(!ripe.length||!this.fits(agent,ripe[0].item))){close(o,'failed',ripe.length?'mochila cheia':'nenhuma fruta madura');return;}
      if(ripe.length){
        const at=this.objects.get(objectId)!;
        for(const fruit of this.fruit!(objectId,true)){
          if(this.fits(agent,fruit.item))agent.inventory[fruit.item]=(agent.inventory[fruit.item]??0)+1;
          else if(this.stock?.accepts(fruit.item))this.stock.add(fruit.item,1);
          else agent.inventory[fruit.item]=(agent.inventory[fruit.item]??0)+1;
          events.push({type:'items.collected',entityId:o.assignee!,at:{x:at.x,y:at.y},from:fruit.from,items:[{item:fruit.item,count:1}]});
        }
      }
    }
    for(const g of burnt?action.burnt?[{item:action.burnt,count:1}]:[]:action.gives){
      const mine=action.givesTo==='agent'||action.givesTo!=='warehouse'&&!action.requires.length&&this.fits(agent,g.item);
      if(!mine&&this.stock?.accepts(g.item)){this.stock.add(g.item,g.count);continue;}
      // The first of a tool is a new one; a spare does not mend the one in use.
      if(!agent.inventory[g.item]&&agent.wear?.[g.item])delete agent.wear[g.item];
      agent.inventory[g.item]=(agent.inventory[g.item]??0)+g.count;got.push({item:g.item,count:g.count});
    }
    // A dish cooked on order stays kept until the player frees it.
    if(action.recipe&&!burnt&&!this.rules.freeBagFood)for(const g of got)if(this.foods[g.item])this.lock(o.assignee!,g.item,(agent.locked?.[g.item]??0)+g.count);
    // A skilled hand now and then brings one more.
    if(got[0]&&roll('extra:'+o.seq+':'+o.completed+':'+o.assignee)<(action.recipe?(trade?mods.extra[trade.id]??0:0):extraChance(level)+(trade?mods.extra[trade.id]??0:0))){
      agent.inventory[got[0].item]++;got[0]={...got[0],count:got[0].count+1};
    }
    for(const [n,f] of (action.finds??[]).entries())if(this.fits(agent,f.item)&&roll('find:'+n+':'+objectId+':'+o.seq+':'+o.completed)<findChance(f.chance,step)){
      agent.inventory[f.item]=(agent.inventory[f.item]??0)+f.count;got.push({item:f.item,count:f.count});
    }
    // The tool's own gift: extra goods on every job, and now and then a gem.
    for(const g of step?.bonus??[])if(this.fits(agent,g.item)){agent.inventory[g.item]=(agent.inventory[g.item]??0)+g.count;got.push({item:g.item,count:g.count});}
    if(step?.gems&&roll('gem:'+objectId+':'+o.seq+':'+o.completed)<step.gems.chance){
      const gem=step.gems.items[roll('gem-pick:'+objectId+':'+o.seq+':'+o.completed)%step.gems.items.length];
      if(this.fits(agent,gem)){agent.inventory[gem]=(agent.inventory[gem]??0)+1;got.push({item:gem,count:1});}
    }
    if(got.length){const at=this.objects.get(objectId)!;events.push({type:'items.collected',entityId:o.assignee!,at:{x:at.x,y:at.y},items:got});}
    for(const e of action.effects){
      const max=this.rules.attributes.find(a=>a.id===e.attribute)!.max;
      agent.attributes[e.attribute]=Math.max(0,Math.min(max,agent.attributes[e.attribute]+e.delta));
    }
    if(trade){
      this.practise(o.assignee!,trade.id,o.input.kind==='interact'?action.id:trade.id,trade.xp,this.objects.get(objectId));
    }
    for(const [name,value] of Object.entries(action.sets??{}))if(value)agent.states[name]=value;else delete agent.states[name];
    if(action.cooldown)this.cooldowns[objectId]=action.cooldown;
    if(action.effectId)events.push({type:'action.effect',effectId:action.effectId,entityId:o.assignee!});
    o.completed++;o.progress=0;
    if(action.removes||o.completed>=repeat){close(o,'done');return;}
    // Free the object while it recovers so the agent can take other orders.
    if(action.cooldown){o.status='queued';o.assignee=undefined;}
  }
}
