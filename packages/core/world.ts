import { key, validPoint, validateProject } from './model.ts';
import type { Project, WorldState, Command, WorldEvent } from './model.ts';
import {collisionOf} from './collision.ts';
import type {Collision} from './collision.ts';
/** The sole world-state authority. Runtime adapters issue semantic commands. */
export class World {
  private project: Project;
  private state: WorldState;
  private blocked: Set<string>;
  private collision: Collision;
  constructor(project: unknown, saved?: unknown, options?: {validated?: boolean}) {
    if (!options?.validated) validateProject(project);
    /* No copy of the whole project: the map layers (ground, water, props) are read only and stay
     * shared, and the world keeps its own of what moves (blocked cells, entities). Copying the
     * whole project here cost hundreds of milliseconds every time a map was rebuilt. */
    const p = project as Project;
    this.project = {...p, scene: {...p.scene, blocked: p.scene.blocked.map(b=>({x:b.x,y:b.y})), entities: p.scene.entities.map(e=>({...e}))}};
    this.blocked = new Set(p.scene.blocked.map(key));
    this.collision = collisionOf(this.project);
    this.state = {schemaVersion:1,projectId:p.id,sceneId:p.scene.id,tick:0,entities:structuredClone(p.scene.entities)};
    if (saved !== undefined) this.restore(saved, options?.validated === true);
  }
  snapshot(): WorldState { return structuredClone(this.state); }
  /** The tick and the entities as they are, read only: no copy. For whoever only looks (the
   *  painter asks for them many times per frame); `snapshot()` stays for whoever keeps them. */
  get tick(): number { return this.state.tick; }
  get entities(): readonly {id:string;x:number;y:number}[] { return this.state.entities; }
  private walls='';
  /** Moves one entity and takes the current solid cells, without rebuilding the world: a step
   * must not revalidate the whole project, which is large on a big map. */
  relocate(entityId:string,to:{x:number;y:number},solid:readonly {x:number;y:number}[]){
    const e=this.state.entities.find(x=>x.id===entityId);if(!e)throw Error('Unknown entity');
    e.x=to.x;e.y=to.y;
    const walls=solid.map(key).join(';');
    if(walls===this.walls)return;
    this.walls=walls;this.project={...this.project,scene:{...this.project.scene,blocked:solid.map(p=>({x:p.x,y:p.y}))}};
    this.blocked=new Set(solid.map(key));this.collision=collisionOf(this.project);
  }
  scene() { return structuredClone(this.project.scene); }
  step(commands: readonly Command[] = []): WorldEvent[] {
    const next = structuredClone(this.state);
    next.tick++;
    const events: WorldEvent[] = [];
    for (const c of commands) {
      if (c.type !== 'move') throw Error('Unknown command');
      const e = next.entities.find(e=>e.id===c.entityId);
      if (!e) throw Error('Unknown entity');
      const {width,height}=this.project.scene;
      if (!validPoint(c.to,width,height)) throw Error('Invalid destination');
      // Deliberately only one orthogonal grid cell per command in milestone 1.
      if (Math.abs(e.x-c.to.x)+Math.abs(e.y-c.to.y)!==1 || this.blocked.has(key(c.to)) || !this.collision.canStep(e,c.to) || next.entities.some(o=>o.id!==e.id&&key(o)===key(c.to))) continue;
      const from={x:e.x,y:e.y}; e.x=c.to.x; e.y=c.to.y;
      events.push({type:'entity.moved',entityId:e.id,from,to:{...c.to},tick:next.tick});
    }
    this.state=next;
    return events;
  }
  private restore(saved: unknown, validated = false) {
    if (!saved || typeof saved!=='object') throw Error('Invalid save');
    const s = saved as WorldState;
    if (s.schemaVersion!==1 || s.projectId!==this.project.id || s.sceneId!==this.project.scene.id || !Number.isSafeInteger(s.tick) || s.tick<0 || !Array.isArray(s.entities)) throw Error('Incompatible save');
    const original = this.project.scene.entities.map(e=>e.id).sort();
    const restored = s.entities.map(e=>e?.id).sort();
    if (JSON.stringify(original)!==JSON.stringify(restored)) throw Error('Save entity IDs differ');
    /* A save coming from outside is checked whole; a snapshot taken by the game itself is not
     * validated again (that check of the entire project is what froze the map rebuild). */
    if (!validated) validateProject({...this.project,scene:{...this.project.scene,entities:s.entities}});
    this.state=structuredClone(s);
  }
}
