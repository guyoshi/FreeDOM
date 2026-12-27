/** A playable session: player movement, interaction, regions and map links, shared by Studio and runtime. */
import {Simulation} from './simulation.ts';
import type {SimEvent} from './simulation.ts';
import {enteredRegions,key} from './model.ts';
import type {Project,Scene,Point} from './model.ts';
import type {Rules} from './rules.ts';
import {collisionOf} from './collision.ts';
import {findPath} from './pathfinding.ts';
export type Direction='up'|'down'|'left'|'right';
const delta:Record<Direction,Point>={up:{x:0,y:-1},down:{x:0,y:1},left:{x:-1,y:0},right:{x:1,y:0}};
export type GameEvent=SimEvent|{type:'region.entered';entityId:string;regionId:string;eventId?:string}|{type:'map.entered';mapId:string};
export type Interaction={kind:'event';eventId:string}|{kind:'order';label:string}|{kind:'none';reason:string};
export type GameSave={schemaVersion:1;mapId:string;sims:Record<string,unknown>};
export class Game{
  private project:Project;private rules:Rules;private sims=new Map<string,Simulation>();private crossing=false;private wading=false;
  readonly playerId:string;
  mapId:string;facing:Direction='down';
  constructor(project:Project,rules:Rules,saved?:GameSave){
    this.project=structuredClone(project);this.rules=structuredClone(rules);
    const first=project.scene.entities.find(e=>e.id==='player')??project.scene.entities[0];
    if(!first)throw Error('Coloque um personagem no mapa inicial para jogar.');
    this.playerId=first.id;
    this.mapId=project.scene.id;
    if(saved){
      if(saved.schemaVersion!==1||!this.allMaps().some(m=>m.id===saved.mapId))throw Error('Save incompatível com este projeto.');
      this.mapId=saved.mapId;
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
    const names=new Map(this.allMaps().flatMap(m=>m.entities.map(e=>[e.id,e.name] as const)));
    return this.sim.state().world.entities.map(e=>{const a=this.sim.activity(e.id);return {id:e.id,name:names.get(e.id)??e.id,x:e.x,y:e.y,label:a.label,progress:a.progress};});
  }
  private arrivals(before:Point,after:Point):GameEvent[]{
    return enteredRegions(this.map.regions??[],before,after).map(r=>({type:'region.entered' as const,entityId:this.playerId,regionId:r.id,eventId:r.eventId}));
  }
  /** One grid step from player input. Returns what happened because of it. */
  move(direction:Direction):GameEvent[]{
    this.facing=direction;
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
  travelTo(mapId:string):GameEvent[]{
    const target=this.allMaps().find(m=>m.id===mapId);
    if(!target||mapId===this.mapId)throw Error('Mapa de destino inválido: '+mapId);
    const pos=this.position,link=target.links?.find(l=>l.toScene===this.mapId);
    return this.travel(mapId,link??{x:Math.min(pos.x,target.width-1),y:Math.min(pos.y,target.height-1)});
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
    const path=findPath(me,target?beside:p=>key(p)===key(cell),map.width,map.height,occupied,(a,b)=>collision.canStep(a,b));
    if(!path)return null;
    if(!target)return {path};
    const end=path.at(-1)??me;
    const face=(Object.keys(delta) as Direction[]).find(d=>end.x+delta[d].x===cell.x&&end.y+delta[d].y===cell.y);
    return {path,face};
  }
  /** What the player is facing, or anything else next to them. */
  interact():Interaction{
    const me=this.position,f=delta[this.facing];
    const around=[f,...Object.values(delta).filter(d=>d!==f)].map(d=>({x:me.x+d.x,y:me.y+d.y}));
    const state=this.sim.state();
    for(const cell of around){
      const other=state.world.entities.find(e=>e.id!==this.playerId&&key(e)===key(cell));
      if(other){const eventId=this.map.entities.find(e=>e.id===other.id)?.eventId;if(eventId)return {kind:'event',eventId};}
      const object=this.map.objects?.find(o=>key(o)===key(cell));
      if(!object)continue;
      if(object.eventId)return {kind:'event',eventId:object.eventId};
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
    const after=this.position;
    if(key(before)!==key(after)){
      const link=this.map.links?.find(l=>key(l)===key(after));
      if(link)events.push(...this.travel(link.toScene,{x:link.toX,y:link.toY}));
    }
    return events;
  }
  save():GameSave{return {schemaVersion:1,mapId:this.mapId,sims:Object.fromEntries([...this.sims].map(([id,s])=>[id,s.snapshot()]))};}
}
