/** Event operations on the running world: who is on the map, items, health, timers, NPCs. Shared by every host. */
import type {Game} from './game.ts';
import type {EventPort} from './events.ts';
export type WorldHost={
  /** Redraw: characters or objects appeared, disappeared or changed. */
  changed():void;
  /** Side-by-side events may not push the player around. */
  parallel?:boolean;
};
export type WorldPort=Pick<EventPort,'rand'|'worldValues'|'setVisible'|'createInScene'|'removeFromScene'|'changeItem'|'changeAttribute'|'startTimer'|'stopTimer'|'freezeNpcs'|'setBehavior'|'pushActor'|'controlActor'>;
export function worldPort(game:Game,host:WorldHost):Required<WorldPort>{
  const done=async()=>{host.changed();};
  return {
    rand:()=>game.nextRandom(),
    worldValues:()=>game.worldValues(),
    setVisible:(id,visible)=>{game.setVisible(id,visible);return done();},
    createInScene:spec=>{game.create(spec);return done();},
    removeFromScene:id=>{game.remove(id);return done();},
    changeItem:async(id,item,delta)=>game.changeItem(id??game.playerId,item,delta),
    changeAttribute:async(id,attribute,value,relative)=>game.changeAttribute(id??game.playerId,attribute,value,relative),
    startTimer:async(id,seconds,eventId,repeat)=>game.startTimer(id,seconds,eventId,repeat),
    stopTimer:async id=>game.stopTimer(id),
    freezeNpcs:async(frozen,id)=>game.freeze(frozen,id),
    setBehavior:(id,behavior)=>{game.setBehavior(id,behavior);return done();},
    controlActor:async id=>{if(host.parallel)throw Error('Evento em paralelo não troca o controle.');game.control(id);host.changed();},
    pushActor:async(target,source,cells)=>{if(host.parallel&&target===game.playerId)throw Error('Evento em paralelo não move o jogador.');game.push(target,source,cells);host.changed();}
  };
}
/** Little acting animations, computed the same way by the game and the Studio. `t` goes from 0 to 1. */
export const actorAnimations=['shake','bounce','spin','pulse','fall','march','wave','celebrate','carry','talk','surprise'] as const;
export type ActorAnimation=typeof actorAnimations[number];
export const actorSpriteMotion=(name:ActorAnimation|undefined):import('./characters.ts').Motion|undefined=>name==='bounce'?'celebrate':name==='wave'||name==='celebrate'||name==='carry'||name==='talk'||name==='surprise'?name:undefined;
export function animationPose(name:ActorAnimation,t:number){
  const pose={dx:0,dy:0,scale:1,angle:0};
  if(name==='shake')pose.dx=Math.sin(t*Math.PI*14)*.09;
  else if(name==='bounce')pose.dy=-Math.abs(Math.sin(t*Math.PI*3))*.3;
  else if(name==='spin')pose.angle=t*720;
  else if(name==='pulse')pose.scale=1+Math.sin(t*Math.PI*4)*.15;
  else if(name==='fall'){pose.angle=Math.min(1,t*3)*90;pose.dy=Math.min(1,t*3)*.2;}
  return pose;
}
export const emotes={exclamation:'❗',question:'❓',dots:'💬',heart:'❤️',music:'🎵',angry:'💢',sweat:'💧',sleep:'💤',idea:'💡',happy:'😊',sad:'😢'} as const;
export type Emote=keyof typeof emotes;
