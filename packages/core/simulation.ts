/** Deterministic tick simulation: attributes, inventory, skills, movement and orders.
 * World stays the only authority over positions. */
import {beside} from './construction.ts';
import type {Area} from './construction.ts';
import {usesArtCollision} from './tags.ts';
import {BAG_SLOTS,CAST_TICKS,FISH_ITEM,FISH_SKILL,MAX_CASTS,REEL_TICKS,castTicks,catches} from './fishing.ts';
import type {FishingPhase} from './fishing.ts';
import * as z from 'zod';
import {World} from './world.ts';
import {TICKS_PER_SECOND} from './characters.ts';
import {key,validateProject,enteredRegions} from './model.ts';
import type {Project,Point,SceneObject,WorldState,Command} from './model.ts';
import {findPath} from './pathfinding.ts';
import {collisionOf,blockedKeys} from './collision.ts';
import {footBox} from './movement.ts';
import type {Collision} from './collision.ts';
import {rulesSchema} from './rules.ts';
import type {Rules,Interaction} from './rules.ts';
import {TaskQueue,orderSchema} from './tasks.ts';
import type {Order,OrderInput} from './tasks.ts';
import type {Stock} from './storage.ts';
const counts=z.record(z.string(),z.number().int());
const saveSchema=z.strictObject({
  schemaVersion:z.literal(2),world:z.unknown(),
  agents:z.record(z.string(),z.strictObject({attributes:counts,inventory:counts,skills:counts,states:z.record(z.string(),z.string())})),
  cooldowns:counts,orders:z.array(orderSchema),nextSeq:z.number().int().min(1)
});
/** Older saves are upgraded in memory; the original is never modified. */
export function migrateSave(saved:unknown):unknown{
  const s=saved as {schemaVersion?:number;agents?:Record<string,object>};
  if(!s||s.schemaVersion!==1||!s.agents)return saved;
  return {...s,schemaVersion:2,agents:Object.fromEntries(Object.entries(s.agents).map(([k,a])=>[k,{...a,states:{}}]))};
}
export type Agent={attributes:Record<string,number>;inventory:Record<string,number>;skills:Record<string,number>;states:Record<string,string>};
export type SimEvent=
  |{type:'order.done'|'order.failed';seq:number;reason:string}
  |{type:'region.entered';regionId:string;entityId:string;eventId?:string}
  |{type:'action.effect';effectId:string;entityId:string}
  /** A character put something in its own bag; `at` is where it was picked up. */
  |{type:'items.collected';entityId:string;at:Point;items:{item:string;count:number}[]}
  |{type:'fish.missed';entityId:string}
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
export const skillLevel=(xp:number)=>Math.floor(xp/5);
export class Simulation{
  readonly rules:Rules;
  private project:Project;private world:World;private queue:TaskQueue;
  private agents:Record<string,Agent>={};private cooldowns:Record<string,number>={};
  private blocked:Set<string>;private collision:Collision;/** Player-controlled characters never decide on their own. */ readonly manual=new Set<string>();/** Waiting for someone: orders are kept and resume later. */ readonly held=new Set<string>();private objects:Map<string,SceneObject>;
  /** Shared stock (a warehouse): what is produced goes there, and recipes may take from it. */
  private stock?:Stock;
  private sites?:Sites;
  constructor(project:unknown,rules:unknown,saved?:unknown,stock?:Stock,sites?:Sites){
    this.stock=stock;this.sites=sites;
    validateProject(project);
    this.project=structuredClone(project);this.rules=rulesSchema.parse(rules);
    const s=this.project.scene;
    this.objects=new Map((s.objects??[]).map(o=>[o.id,o]));
    for(const o of this.objects.values())if(!this.type(o))throw Error('Unknown object type: '+o.type);
    // Objects are solid: agents work from an adjacent cell.
    const solid=new Map([...s.blocked,...[...this.objects.values()].filter(o=>!usesArtCollision(this.project.scene,o))].map(p=>[key(p),{x:p.x,y:p.y}]));
    this.collision=collisionOf(this.project,s,[...this.objects.values()]);
    this.blocked=blockedKeys(this.collision,s.width,s.height);
    const physical:Project={...this.project,scene:{...s,blocked:[...solid.values()]}};
    const data=saved===undefined?undefined:saveSchema.parse(migrateSave(saved));
    this.world=new World(physical,data?.world);
    this.queue=new TaskQueue(structuredClone(data?.orders??[]),data?.nextSeq??1);
    for(const e of s.entities){
      const old=data?.agents[e.id];
      this.agents[e.id]=old?structuredClone(old):{attributes:Object.fromEntries(this.rules.attributes.map(a=>[a.id,a.initial])),inventory:{},skills:{},states:{}};
    }
    this.cooldowns={...data?.cooldowns};
  }
  private type(o:SceneObject){return this.rules.objectTypes.find(t=>t.id===o.type);}
  private interaction(objectId:string,interaction:string):Interaction|undefined{
    const o=this.objects.get(objectId);return o&&this.type(o)?.interactions.find(i=>i.id===interaction);
  }
  state():{world:WorldState;agents:Record<string,Agent>;orders:Order[];cooldowns:Record<string,number>}{
    return structuredClone({world:this.world.snapshot(),agents:this.agents,orders:this.queue.orders,cooldowns:this.cooldowns});
  }
  snapshot():SimSave{return structuredClone({schemaVersion:2 as const,world:this.world.snapshot(),agents:this.agents,cooldowns:this.cooldowns,orders:this.queue.orders,nextSeq:this.queue.nextSeq});}
  order(input:OrderInput,notBefore?:number):number{
    if(input.agentId&&!this.agents[input.agentId])throw Error('Unknown agent: '+input.agentId);
    if(input.kind==='interact'&&!this.interaction(input.objectId,input.interaction))throw Error('Unknown interaction: '+input.objectId+'.'+input.interaction);
    return this.queue.add(input,false,notBefore).seq;
  }
  cancel(seq:number){return this.queue.cancel(seq);}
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
  activity(agentId:string):{state:'idle'|'walking'|'working';progress:number;label:string;visual?:Interaction['workVisual'];target?:Point}{
    const o=this.queue.activeFor(agentId);
    if(!o)return {state:'idle',progress:0,label:''};
    if(o.input.kind==='move')return {state:'walking',progress:0,label:'indo'};
    if(o.input.kind==='build'){
      const site=o.input.siteId,area=this.sites?.area(site),name=this.sites?.name(site)??'';
      if(!area)return {state:'idle',progress:0,label:''};
      if(o.progress<2)return {state:o.progress?'idle':'walking',progress:0,label:o.progress?'Sem material':'Indo construir'};
      return {state:'working',progress:this.sites!.progress(site),label:'Construindo '+name,...(this.sites!.visual?{visual:this.sites!.visual,target:{x:area.x+(area.w-1)/2,y:area.y+(area.h-1)/2}}:{})};
    }
    if(o.input.kind==='fish')return o.progress?{state:'working',progress:Math.min(1,o.progress/castTicks(o.seq,o.completed,agentId)),label:'Pescando'}:{state:'walking',progress:0,label:'Indo pescar'};
    const a=this.interaction(o.input.objectId,o.input.interaction);
    return {state:o.progress?'working':'walking',progress:a?Math.min(1,o.progress/(a.work*10)):0,label:a?.label??'',...(o.progress&&a?.workVisual?{visual:a.workVisual,target:this.objects.get(o.input.objectId)}:{})};
  }
  /** Where in the cast a fishing character is, for the animation. */
  fishing(agentId:string):FishingPhase|undefined{
    const o=this.queue.activeFor(agentId);if(!o||o.input.kind!=='fish'||!o.progress)return undefined;
    const water={x:o.input.waterX,y:o.input.waterY},total=castTicks(o.seq,o.completed,agentId),p=o.progress;
    if(p<=CAST_TICKS)return {phase:'cast',t:p/CAST_TICKS,water};
    if(p<=total-REEL_TICKS)return {phase:'wait',t:(p-CAST_TICKS)/(total-REEL_TICKS-CAST_TICKS),water};
    return {phase:'reel',t:(p-(total-REEL_TICKS))/REEL_TICKS,water};
  }
  /** A character's own bag holds nine kinds of item. */
  private fits(a:Agent,item:string){return (a.inventory[item]??0)>0||Object.values(a.inventory).filter(n=>n>0).length<BAG_SLOTS;}
  private fish(o:Order,agent:Agent,close:(o:Order,s:'done'|'failed',reason?:string)=>void,events:SimEvent[]){
    const id=o.assignee!;
    if(!this.fits(agent,FISH_ITEM)){close(o,'failed','mochila cheia');return;}
    if(++o.progress<castTicks(o.seq,o.completed,id))return;
    const xp=agent.skills[FISH_SKILL]??0;
    if(catches(o.seq,o.completed,id,skillLevel(xp))){
      agent.inventory[FISH_ITEM]=(agent.inventory[FISH_ITEM]??0)+1;agent.skills[FISH_SKILL]=xp+1;
      const input=o.input as {waterX:number;waterY:number};
      events.push({type:'items.collected',entityId:id,at:{x:input.waterX,y:input.waterY},items:[{item:FISH_ITEM,count:1}]});close(o,'done');return;
    }
    events.push({type:'fish.missed',entityId:id});o.completed++;o.progress=0;
    if(o.completed>=MAX_CASTS)close(o,'failed','os peixes escaparam');
  }
  /** Direct control (player input): cancels the character's orders and moves it to a free cell. */
  place(agentId:string,to:Point,preciseFoot?:Point):boolean{
    const world=this.world.snapshot(),me=world.entities.find(e=>e.id===agentId);
    const safe=preciseFoot?Math.floor(preciseFoot.x)===to.x&&Math.floor(preciseFoot.y)===to.y&&this.collision.boxFree(...footBox(preciseFoot)):this.collision.passable(to);
    if(!me||!safe||world.entities.some(e=>e.id!==agentId&&key(e)===key(to)))return false;
    for(const o of [...this.queue.orders])if((o.assignee??o.input.agentId)===agentId)this.queue.cancel(o.seq);
    me.x=to.x;me.y=to.y;
    this.world=new World({...this.project,scene:{...this.project.scene,blocked:[...new Map([...this.project.scene.blocked,...[...this.objects.values()].filter(o=>!usesArtCollision(this.project.scene,o))].map(p=>[key(p),{x:p.x,y:p.y}])).values()]}},world);
    return true;
  }
  /** Characters with a speed skip ticks; one cell per tick is the fastest a simulated one walks. */
  private paced(agentId:string):boolean{
    const e=this.project.scene.entities.find(x=>x.id===agentId);
    const speed=e?.speed??this.project.characters?.find(c=>c.id===e?.model)?.speed;
    if(speed===undefined)return true;
    const rate=Math.min(1,speed/TICKS_PER_SECOND),tick=this.world.snapshot().tick;
    return Math.floor((tick+1)*rate)>Math.floor(tick*rate);
  }
  /** The tool this work needs and the character does not carry. The shared stock does not count. */
  private lacksTool(a:Agent,interaction:string){const tool=this.rules.tools?.[interaction];return tool&&!a.inventory[tool]?tool:undefined;}
  /** Drops every order of this character that needs the same tool, so it asks only once. */
  private refuse(agentId:string,interaction:string,close:(o:Order,s:'failed',reason:string)=>void,events:SimEvent[]){
    const tool=this.rules.tools![interaction],action=(o:Order)=>o.input.kind==='fish'?'pescar':o.input.kind==='interact'?o.input.interaction:'';
    for(const o of this.queue.orders.filter(o=>(o.status==='active'||o.status==='queued')&&(o.assignee??o.input.agentId)===agentId&&this.rules.tools![action(o)]===tool))close(o,'failed','sem ferramenta');
    events.push({type:'items.missing',entityId:agentId,items:[{item:tool,count:1}]});
  }
  private has(a:Agent,i:Interaction){return i.requires.every(r=>(a.inventory[r.item]??0)+(this.stock?.count(r.item)??0)>=r.count);}
  private autonomy(){
    // A self-assigned order whose object became busy is dropped, so another object can be chosen.
    for(const o of [...this.queue.orders])
      if(o.auto&&o.status==='queued'&&o.input.kind==='interact'&&(this.cooldowns[o.input.objectId]||this.queue.reservedBy(o.input.objectId)))this.queue.cancel(o.seq);
    for(const [agentId,a] of Object.entries(this.agents).sort(([x],[y])=>x<y?-1:1)){
      if(this.manual.has(agentId)||this.held.has(agentId)||this.queue.hasOpenFor(agentId))continue;
      const position=this.world.snapshot().entities.find(e=>e.id===agentId)!;
      const wants=[...this.rules.autonomy].sort((x,y)=>y.priority-x.priority);
      for(const rule of wants){
        if(a.attributes[rule.attribute]>=rule.below)continue;
        const distance=(o:Point)=>Math.abs(o.x-position.x)+Math.abs(o.y-position.y);
        const target=[...this.objects.values()]
          .filter(o=>o.type===rule.objectType&&!this.cooldowns[o.id]&&!this.queue.reservedBy(o.id)&&!this.lacksTool(a,rule.interaction)&&this.has(a,this.interaction(o.id,rule.interaction)!))
          .sort((x,y)=>distance(x)-distance(y)||(x.id<y.id?-1:1))[0];
        if(!target)continue;
        this.queue.add({kind:'interact',agentId,objectId:target.id,interaction:rule.interaction,priority:rule.priority},true);
        break;
      }
    }
  }
  tick():SimEvent[]{
    const events:SimEvent[]=[];
    const {width,height}=this.project.scene;
    for(const [id,n] of Object.entries(this.cooldowns))if(n<=1)delete this.cooldowns[id];else this.cooldowns[id]=n-1;
    for(const a of Object.values(this.agents))for(const rule of this.rules.attributes)
      a.attributes[rule.id]=Math.max(0,Math.min(rule.max,(a.attributes[rule.id]??rule.initial)+rule.perTick));
    this.autonomy();
    this.queue.assign(Object.keys(this.agents),o=>o.input.kind!=='interact'||!this.cooldowns[o.input.objectId]);
    const close=(o:Order,status:'done'|'failed',reason='')=>{this.queue.finish(o,status,reason);events.push({type:status==='done'?'order.done':'order.failed',seq:o.seq,reason});};
    const before=this.world.snapshot().entities;
    const moves:Command[]=[],walking:Order[]=[];
    const claimed=new Set<string>(),arrived=new Map<string,Order[]>();
    for(const agentId of Object.keys(this.agents).sort()){
      const o=this.queue.activeFor(agentId);if(!o||this.held.has(agentId)||(o.notBefore!==undefined&&this.world.snapshot().tick<o.notBefore))continue;
      const me=before.find(e=>e.id===agentId)!,agent=this.agents[agentId];
      let goal:(p:Point)=>boolean;
      if(o.input.kind==='move'){
        const to=o.input;goal=p=>p.x===to.x&&p.y===to.y;
        if(to.x>=width||to.y>=height||this.blocked.has(key(to))){close(o,'failed','destination blocked');continue;}
      }else if(o.input.kind==='fish'){
        if(this.lacksTool(agent,'pescar')){this.refuse(agentId,'pescar',close,events);continue;}
        const to=o.input;goal=p=>p.x===to.x&&p.y===to.y;
      }else if(o.input.kind==='build'){
        const area=this.sites?.area(o.input.siteId);
        if(!area){close(o,'done');continue;}
        goal=p=>beside(area,p);
      }else{
        const target=this.objects.get(o.input.objectId),action=this.interaction(o.input.objectId,o.input.interaction);
        if(!target||!action){close(o,'failed','object no longer exists');continue;}
        if(this.lacksTool(agent,action.id)){this.refuse(agentId,action.id,close,events);continue;}
        if(!this.has(agent,action)){
          close(o,'failed','missing items');
          events.push({type:'items.missing',entityId:agentId,items:action.requires.map(r=>({item:r.item,count:r.count-(agent.inventory[r.item]??0)-(this.stock?.count(r.item)??0)})).filter(r=>r.count>0)});
          continue;
        }
        if(!action.requires.length&&action.gives.some(g=>!this.fits(agent,g.item)&&!this.stock?.accepts(g.item))){close(o,'failed','mochila cheia');continue;}
        goal=p=>Math.abs(p.x-target.x)+Math.abs(p.y-target.y)===1;
      }
      // Route around other characters; if they seal every route, plan through them and wait.
      const occupied=new Set(this.blocked);for(const e of before)if(e.id!==agentId)occupied.add(key(e));
      const step=this.collision.canStep;
      const path=findPath(me,goal,width,height,occupied,step)??findPath(me,goal,width,height,this.blocked,step);
      if(path===null){close(o,'failed','unreachable');continue;}
      if(path.length){
        if(!this.paced(agentId))continue;
        // Slow ground: leaving it takes every other tick.
        if(this.collision.slow(me.x,me.y)&&this.world.snapshot().tick%2===0)continue;
        if(!claimed.has(key(path[0]))){claimed.add(key(path[0]));moves.push({type:'move',entityId:agentId,to:path[0]});}
        walking.push(o);
      }else if(o.input.kind==='move')close(o,'done');
      else if(o.input.kind==='build'){o.stuck=0;const list=arrived.get(o.input.siteId)??[];list.push(o);arrived.set(o.input.siteId,list);}
      else if(o.input.kind==='fish')this.fish(o,agent,close,events);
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
    for(const o of walking){
      const m=moved.get(o.assignee!);
      if(m){
        o.stuck=0;
        if(o.input.kind==='move'&&m.to.x===o.input.x&&m.to.y===o.input.y)close(o,'done');
      }else if(++o.stuck>=STUCK_LIMIT)close(o,'failed','path blocked');
    }
    for(const m of moved.values())for(const r of enteredRegions(this.project.scene.regions??[],m.from,m.to))
      events.push({type:'region.entered',regionId:r.id,entityId:m.entityId,eventId:r.eventId});
    return events;
  }
  private work(o:Order,agent:Agent,action:Interaction,objectId:string,repeat:number,close:(o:Order,s:'done')=>void,events:SimEvent[]){
    const xp=action.skill?agent.skills[action.skill]??0:0;
    o.progress+=10+skillLevel(xp);
    if(o.progress<action.work*10)return;
    for(const r of action.requires){
      // Own items first, the rest from the shared stock.
      const own=Math.min(agent.inventory[r.item]??0,r.count);
      if(own)agent.inventory[r.item]-=own;
      if(r.count>own)this.stock!.add(r.item,own-r.count);
    }
    // What a character gathers stays with it; what a recipe produces goes to the shared stock.
    const got:{item:string;count:number}[]=[];
    for(const g of action.gives){
      const mine=action.givesTo==='agent'||action.givesTo!=='warehouse'&&!action.requires.length&&this.fits(agent,g.item);
      if(!mine&&this.stock?.accepts(g.item)){this.stock.add(g.item,g.count);continue;}
      agent.inventory[g.item]=(agent.inventory[g.item]??0)+g.count;got.push({item:g.item,count:g.count});
    }
    if(got.length){const at=this.objects.get(objectId)!;events.push({type:'items.collected',entityId:o.assignee!,at:{x:at.x,y:at.y},items:got});}
    for(const e of action.effects){
      const max=this.rules.attributes.find(a=>a.id===e.attribute)!.max;
      agent.attributes[e.attribute]=Math.max(0,Math.min(max,agent.attributes[e.attribute]+e.delta));
    }
    if(action.skill)agent.skills[action.skill]=xp+1;
    for(const [name,value] of Object.entries(action.sets??{}))if(value)agent.states[name]=value;else delete agent.states[name];
    if(action.cooldown)this.cooldowns[objectId]=action.cooldown;
    if(action.effectId)events.push({type:'action.effect',effectId:action.effectId,entityId:o.assignee!});
    o.completed++;o.progress=0;
    if(action.removes||o.completed>=repeat){close(o,'done');return;}
    // Free the object while it recovers so the agent can take other orders.
    if(action.cooldown){o.status='queued';o.assignee=undefined;}
  }
}
