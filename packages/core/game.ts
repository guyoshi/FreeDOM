/** A playable session: player movement, interaction, regions and map links, shared by Studio and runtime. */
import {Simulation} from './simulation.ts';
import type {SimEvent} from './simulation.ts';
import {enteredRegions,key} from './model.ts';
import type {Project,Scene,Point} from './model.ts';
import type {Rules} from './rules.ts';
import {collisionOf} from './collision.ts';
import {findPath} from './pathfinding.ts';
import {advanceHour} from './lighting.ts';
/** Game time advanced by one simulation tick; the player ticks every TICK_MS. */
export const TICK_MS=300;
export type GameClock={hour:number;dayLengthMs:number;enabled:boolean};
import {canStand} from './movement.ts';
import {activePage} from './pages.ts';
import type {ParallelPage} from './parallel.ts';
import type {EventState,EventValue} from './events.ts';
import {think,newMind,ticksPerStep} from './behavior.ts';
import type {Mind} from './behavior.ts';
export type Direction='up'|'down'|'left'|'right';
const delta:Record<Direction,Point>={up:{x:0,y:-1},down:{x:0,y:1},left:{x:-1,y:0},right:{x:1,y:0}};
export type GameEvent=SimEvent|{type:'region.entered';entityId:string;regionId:string;eventId?:string}|{type:'map.entered';mapId:string}
  |{type:'event.trigger';eventId:string;owner:string;trigger:'touch'|'auto'};
export type Interaction={kind:'event';eventId:string;owner:string}|{kind:'order';label:string}|{kind:'none';reason:string};
export type GameSave={schemaVersion:1;mapId:string;sims:Record<string,unknown>;events?:EventState;clock?:GameClock};
export class Game{
  private project:Project;private rules:Rules;private sims=new Map<string,Simulation>();private crossing=false;private wading=false;
  readonly playerId:string;
  /** Where the player is inside its cell, measured from the centre. */
  private offset={x:0,y:0,cell:''};private minds=new Map<string,Mind>();
  mapId:string;facing:Direction='down';
  clock?:GameClock;
  /** The host points this at the event variables, so page conditions can see them. */
  variables:()=>ReadonlyMap<string,EventValue>=()=>new Map();
  private faces=new Map<string,Direction>();private touching?:{map:string;ids:Set<string>};private fired=new Set<string>();
  constructor(project:Project,rules:Rules,saved?:GameSave){
    this.project=structuredClone(project);this.rules=structuredClone(rules);
    const first=project.scene.entities.find(e=>e.id==='player')??project.scene.entities[0];
    if(!first)throw Error('Coloque um personagem no mapa inicial para jogar.');
    this.playerId=first.id;
    this.mapId=project.scene.id;
    if(saved){
      if(saved.schemaVersion!==1||!this.allMaps().some(m=>m.id===saved.mapId))throw Error('Save incompatível com este projeto.');
      this.mapId=saved.mapId;
      const c=saved.clock;
      if(c){
        if(!Number.isFinite(c.hour)||c.hour<0||c.hour>=24||!(c.dayLengthMs>=1000)||typeof c.enabled!=='boolean')throw Error('Relógio inválido no save.');
        this.clock={...c};
      }
      for(const [id,data] of Object.entries(saved.sims))this.sims.set(id,this.build(id,data));
    }
    if(!this.sims.has(this.mapId))this.sims.set(this.mapId,this.build(this.mapId));
  }
  private allMaps(){return [this.project.scene,...this.project.maps??[]];}
  /** The project as seen from one map; the player exists only on the map it is in. */
  private view(mapId:string,arrival?:Point):Project{
    const maps=this.allMaps(),scene=structuredClone(maps.find(m=>m.id===mapId)!);
    const player=this.project.scene.entities.find(e=>e.id===this.playerId)!;
    if(mapId!==this.mapId)scene.entities=scene.entities.filter(e=>e.id!==this.playerId);
    else if(!scene.entities.some(e=>e.id===this.playerId)){
      const at=arrival??scene.links?.[0]??player;
      scene.entities.push({...player,x:at.x,y:at.y});
    }else if(arrival)scene.entities=scene.entities.map(e=>e.id===this.playerId?{...e,x:arrival.x,y:arrival.y}:e);
    return {...this.project,scene,maps:maps.filter(m=>m.id!==mapId)};
  }
  private build(mapId:string,saved?:unknown,arrival?:Point){const sim=new Simulation(this.view(mapId,arrival),this.rules,saved);sim.manual.add(this.playerId);return sim;}
  get sim(){return this.sims.get(this.mapId)!;}
  get map():Scene{return this.allMaps().find(m=>m.id===this.mapId)!;}
  /** Tiles per second: the instance wins over its model. */
  speedOf(id:string):number|undefined{const e=this.instance(id);return e?.speed??this.modelOf(id)?.speed;}
  modelOf(id:string){const model=this.instance(id)?.model;return this.project.characters?.find(c=>c.id===model);}
  private instance(id:string){return id===this.playerId?this.project.scene.entities.find(e=>e.id===id):this.map.entities.find(e=>e.id===id);}
  get position():Point{const e=this.sim.state().world.entities.find(x=>x.id===this.playerId)!;return {x:e.x,y:e.y};}
  characters(){
    const all=new Map(this.allMaps().flatMap(m=>m.entities.map(e=>[e.id,e] as const))),player=this.position;
    return this.sim.state().world.entities.map(e=>{
      const a=this.sim.activity(e.id),def=all.get(e.id),b=(def&&activePage(def,this.variables())?.behavior)??def?.behavior;
      // Who only watches turns to the player when close.
      const dx=player.x-e.x,dy=player.y-e.y,watching=b?.type==='look'&&Math.max(Math.abs(dx),Math.abs(dy))<=(b.radius??3)&&(dx||dy);
      return {id:e.id,name:def?.name??e.id,x:e.x,y:e.y,label:a.label,progress:a.progress,
        stepMs:b&&b.type!=='fixed'&&b.type!=='look'?ticksPerStep(this.speedOf(e.id))*300:undefined,
        look:watching?(Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down')) as Direction:this.faces.get(this.mapId+':'+e.id)};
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
    if(!length||!(seconds>0))return {moved:false,events};
    vx/=length;vy/=length;
    this.facing=Math.abs(vx)>Math.abs(vy)+.01?(vx<0?'left':'right'):Math.abs(vy)>Math.abs(vx)+.01?(vy<0?'up':'down'):
      this.facing===(vx<0?'left':'right')||this.facing===(vy<0?'up':'down')?this.facing:(vx<0?'left':'right');
    const collision=collisionOf(this.project,this.map,this.map.objects??[]);
    const others=this.sim.state().world.entities.filter(e=>e.id!==this.playerId);
    // Steering cancels whatever the character was told to do.
    if(this.sim.state().orders.some(o=>(o.assignee??o.input.agentId)===this.playerId&&(o.status==='queued'||o.status==='active')))this.sim.place(this.playerId,this.position);
    const at=this.precise,start=this.position;
    let distance=(this.speedOf(this.playerId)??5.5)*(run?1.8:1)*Math.min(seconds,.1)*(collision.slow(start.x,start.y)?.5:1),moved=false;
    let center={x:at.x+.5,y:at.y+.5};
    const map=this.mapId;
    const tryTo=(to:Point):boolean=>{
      if(!canStand(collision,center,to,others))return false;
      const from=this.position,cell={x:Math.floor(to.x),y:Math.floor(to.y)};
      if(key(cell)!==key(from)){
        if(!collision.canStep(from,cell)||!this.sim.place(this.playerId,cell))return false;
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
    const state=this.sim.state(),map=this.map,collision=collisionOf(this.project,map,map.objects??[]);
    const player=this.position,busy=new Set(state.orders.filter(o=>o.status==='queued'||o.status==='active').map(o=>o.assignee??o.input.agentId));
    const cells=new Map(state.world.entities.map(e=>[e.id,{x:e.x,y:e.y}]));
    for(const [id,me] of cells){
      const e=map.entities.find(x=>x.id===id);
      const behavior=e&&(activePage(e,this.variables())?.behavior??e.behavior);
      if(id===this.playerId||!e||!behavior||busy.has(id))continue;
      const mindKey=map.id+':'+id,mind=this.minds.get(mindKey)??newMind();this.minds.set(mindKey,mind);
      const occupied=new Set([...cells].filter(([other])=>other!==id).map(([,p])=>key(p)));
      for(const o of map.objects??[])occupied.add(key(o));
      for(const l of map.links??[])occupied.add(key(l));
      const to=think(mindKey,behavior,mind,{me,home:{x:e.x,y:e.y},player,collision,occupied,width:map.width,height:map.height},this.speedOf(id));
      if(to&&this.sim.place(id,to)){cells.set(id,to);this.faces.delete(mindKey);}
    }
  }
  private arrivals(before:Point,after:Point):GameEvent[]{
    return enteredRegions(this.map.regions??[],before,after).map(r=>({type:'region.entered' as const,entityId:this.playerId,regionId:r.id,eventId:r.eventId}));
  }
  /** One grid step from player input. Returns what happened because of it. */
  move(direction:Direction):GameEvent[]{
    this.facing=direction;this.offset.cell='';
    const from=this.position,d=delta[direction],to={x:from.x+d.x,y:from.y+d.y};
    const collision=collisionOf(this.project,this.map,this.map.objects??[]);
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
    const collision=collisionOf(this.project,map,map.objects??[]),seen=new Set<string>(),queue=[at];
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
    const agent=this.sim.agentState(this.playerId)!,from=this.mapId;
    const target=this.allMaps().find(m=>m.id===mapId)!,old=this.sims.get(mapId)?.snapshot();
    const world=old?.world as {entities:{id:string;x:number;y:number}[]}|undefined;
    const others=(world?.entities??target.entities).filter(e=>e.id!==this.playerId);
    const arrival=this.landing(target,at,new Set(others.map(key)));
    this.mapId=mapId;
    let next:Simulation;
    try{
      next=this.build(mapId,undefined,arrival);
      if(old&&world){
        const me=next.state().world.entities.find(e=>e.id===this.playerId)!;
        world.entities=[...others,{...me}];
        next=this.build(mapId,old,arrival);
      }
    }catch(e){this.mapId=from;throw e;}
    next.setAgent(this.playerId,agent);
    this.sims.set(mapId,next);
    // The player leaves the previous map, which keeps its own progress.
    if(from!==mapId)this.dropPlayer(from);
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
    const map=this.map,collision=collisionOf(this.project,map,map.objects??[]),me=this.position;
    const others=this.sim.state().world.entities.filter(e=>e.id!==this.playerId),occupied=new Set(others.map(key));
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
    const state=this.sim.state();
    const values=this.variables();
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
  tick():GameEvent[]{
    const before=this.position,events:GameEvent[]=[...this.sim.tick()];
    if(this.clock?.enabled)this.clock.hour=advanceHour(this.clock.hour,TICK_MS,this.clock.dayLengthMs);
    this.behave();
    const after=this.position;
    if(key(before)!==key(after)){
      const link=this.map.links?.find(l=>key(l)===key(after));
      if(link)events.push(...this.travel(link.toScene,{x:link.toX,y:link.toY}));
    }
    return events;
  }
  /** keep: map startup recipes replay on every entry and must not rewind a running clock. */
  setClock(enabled:boolean,hour:number,dayLengthMs:number,keep=false){
    if(keep&&this.clock&&this.clock.dayLengthMs===dayLengthMs&&this.clock.enabled===enabled)return;
    this.clock={enabled,hour:hour%24,dayLengthMs};
  }
  clearClock(){this.clock=undefined;}
  /** Everyone on this map who can have pages, with where they are now. */
  private holders(){
    const cells=new Map(this.sim.state().world.entities.map(e=>[e.id,{x:e.x,y:e.y}]));
    return [...this.map.entities.filter(e=>e.id!==this.playerId&&cells.has(e.id)).map(e=>({def:e,at:cells.get(e.id)!})),...(this.map.objects??[]).map(o=>({def:o,at:{x:o.x,y:o.y}}))];
  }
  /** "Touch" and "automatic" pages that have just become due. Call while no event is running. */
  poll():GameEvent[]{
    const values=this.variables(),me=this.position,near=new Set<string>(),events:GameEvent[]=[],first=this.touching?.map!==this.mapId;
    for(const {def,at} of this.holders()){
      const page=activePage(def,values),auto=this.mapId+':'+def.id+':'+(page&&def.pages?.indexOf(page));
      if(Math.abs(at.x-me.x)+Math.abs(at.y-me.y)===1){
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
    const values=this.variables(),list:ParallelPage[]=[];
    for(const {def} of this.holders()){
      const page=activePage(def,values);
      if(page?.trigger==='parallel'&&page.eventId)list.push({key:this.mapId+':'+def.id+':'+page.eventId,eventId:page.eventId,owner:def.id});
    }
    return list;
  }
  actorCell(id:string):Point{
    const e=this.sim.state().world.entities.find(x=>x.id===id);if(!e)throw Error('Personagem não está neste mapa: '+id);
    return {x:e.x,y:e.y};
  }
  /** Milliseconds per cell of a character walking on its own or by events. */
  stepMs(id:string){const speed=this.speedOf(id)??(id===this.playerId?5.5:undefined);return speed?Math.max(150,Math.round(1000/speed)):300;}
  pathFor(id:string,to:Point):Point[]|null{
    const map=this.map,collision=collisionOf(this.project,map,map.objects??[]),me=this.actorCell(id);
    const occupied=new Set(this.sim.state().world.entities.filter(e=>e.id!==id).map(key));
    return findPath(me,p=>key(p)===key(to),map.width,map.height,occupied,(a,b)=>collision.canStep(a,b),true);
  }
  /** One scripted cell: a neighbour that can be walked to, or anywhere free when `jump`. */
  stepActor(id:string,to:Point,jump=false):boolean{
    const from=this.actorCell(id),map=this.map,collision=collisionOf(this.project,map,map.objects??[]);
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
  save(events?:EventState):GameSave{return {schemaVersion:1,mapId:this.mapId,sims:Object.fromEntries([...this.sims].map(([id,s])=>[id,s.snapshot()])),...(events?{events}:{}),...(this.clock?{clock:{...this.clock}}:{})};}
}
