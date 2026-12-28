/** What a character does on its own when nobody gave it an order. Deterministic. */
import {findPath} from './pathfinding.ts';
import {key} from './model.ts';
import type {Point} from './model.ts';
import type {Collision} from './collision.ts';
export {behaviorSchema,behaviorNames} from './behavior-schema.ts';
import type {Behavior} from './behavior-schema.ts';
export type {Behavior};
/** Ticks per step: a tick is 300 ms. */
export const ticksPerStep=(tilesPerSecond=2)=>Math.max(1,Math.round(1000/300/tilesPerSecond));
export type Mind={wait:number;goal?:Point;next:number;turns:number;clock:number};
export const newMind=():Mind=>({wait:0,next:0,turns:0,clock:0});
export type Senses={me:Point;home:Point;player:Point;collision:Collision;occupied:ReadonlySet<string>;width:number;height:number};
const hash=(text:string)=>{let h=2166136261;for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;return (h>>>0)/4294967296;};
/** The cell to step to on this tick, or undefined to stay. */
export function think(id:string,b:Behavior,mind:Mind,s:Senses,speed?:number):Point|undefined{
  if(b.type==='fixed'||b.type==='look')return;
  if(++mind.clock<ticksPerStep(speed))return;
  const {me,width,height,collision,occupied}=s,radius=b.radius??3,pause=Math.round((b.pauseMs??1500)/300);
  const near=(a:Point,c:Point)=>Math.max(Math.abs(a.x-c.x),Math.abs(a.y-c.y));
  const step=(goal:(p:Point)=>boolean)=>findPath(me,goal,width,height,occupied,collision.canStep,true);
  const go=(cell?:Point)=>{if(cell){mind.clock=0;}return cell;};
  if(b.type==='follow')return near(me,s.player)<=1?undefined:go(step(p=>near(p,s.player)<=1)?.[0]);
  if(b.type==='flee'){
    if(near(me,s.player)>radius)return;
    const away=(p:Point)=>Math.hypot(p.x-s.player.x,p.y-s.player.y);
    const options=[-1,0,1].flatMap(dx=>[-1,0,1].map(dy=>({x:me.x+dx,y:me.y+dy}))).filter(p=>!occupied.has(key(p))&&away(p)>away(me)&&step(q=>q.x===p.x&&q.y===p.y)?.length===1);
    return go(options.sort((a,c)=>away(c)-away(a))[0]);
  }
  if(mind.wait>0){mind.wait--;return;}
  if(!mind.goal){
    if(b.type==='patrol'){const points=b.points?.length?[...b.points,s.home]:[];if(!points.length)return;mind.goal=points[mind.next++%points.length];}
    else{
      const spread=radius*2+1;
      mind.goal={x:s.home.x+Math.floor(hash(`${id}:x:${mind.turns}`)*spread)-radius,y:s.home.y+Math.floor(hash(`${id}:y:${mind.turns}`)*spread)-radius};
      mind.turns++;
    }
  }
  const goal=mind.goal,path=step(p=>p.x===goal.x&&p.y===goal.y);
  if(!path?.length){mind.goal=undefined;mind.wait=pause;return;}
  if(path.length===1){mind.goal=undefined;mind.wait=pause;}
  return go(path[0]);
}
