/** Movement ordered by events. One implementation for the game and every preview. */
import type {Game} from './game.ts';
import type {EventPort} from './events.ts';
import type {Point} from './model.ts';
export const routeSteps={up:{x:0,y:-1},down:{x:0,y:1},left:{x:-1,y:0},right:{x:1,y:0},'up-left':{x:-1,y:-1},'up-right':{x:1,y:-1},'down-left':{x:-1,y:1},'down-right':{x:1,y:1}} as const;
export type RouteStep=keyof typeof routeSteps;
export type MovementHost={
  sleep(ms:number,signal?:AbortSignal):Promise<void>;
  /** Redraw after the simulation changed; `jump` asks for a hop. */
  changed(entityId:string,jump?:boolean):void;
  /** Side-by-side events may not push the player around. */
  parallel?:boolean;
};
export type MovementPort=Pick<EventPort,'moveTo'|'moveRoute'|'faceActor'|'jumpActor'|'teleportActor'>;
export function movementPort(game:Game,host:MovementHost):Required<MovementPort>{
  const guard=(id:string)=>{if(host.parallel&&id===game.playerId)throw Error('Evento em paralelo não move o jogador.');return id;};
  const walk=async(id:string,path:Point[],signal?:AbortSignal)=>{
    const map=game.mapId;
    for(const cell of path){
      signal?.throwIfAborted();
      if(game.mapId!==map)return;
      if(!game.stepActor(id,cell))throw Error('Caminho bloqueado para '+id);
      host.changed(id);await host.sleep(game.stepMs(id),signal);
    }
  };
  // Without `wait` the event goes on while the character is still walking.
  const run=async(promise:Promise<void>,wait:boolean)=>{if(wait)await promise;else promise.catch(()=>{});};
  return {
    moveTo:(id,x,y,wait,signal)=>{const path=game.pathFor(guard(id),{x,y});if(!path)return Promise.reject(Error(`Sem caminho até ${x},${y}`));return run(walk(id,path,signal),wait);},
    moveRoute:(id,steps,wait,signal)=>{
      let at=game.actorCell(guard(id));
      const path=steps.map(s=>at={x:at.x+routeSteps[s].x,y:at.y+routeSteps[s].y});
      return run(walk(id,path,signal),wait);
    },
    faceActor:async(id,direction)=>{game.face(guard(id),direction);host.changed(id);},
    jumpActor:async(id,signal)=>{game.actorCell(guard(id));host.changed(id,true);await host.sleep(360,signal);},
    teleportActor:async(id,x,y)=>{if(!game.stepActor(guard(id),{x,y},true))throw Error(`Destino ocupado: ${x},${y}`);host.changed(id);}
  };
}
