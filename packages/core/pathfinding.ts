/** Deterministic 4-way breadth-first search (all steps cost 1). */
import {key} from './model.ts';
import type {Point} from './model.ts';
const directions=[[0,-1],[1,0],[0,1],[-1,0]] as const;
/** Returns the steps after `from` up to the first goal cell, [] if already there, null if unreachable. */
export function findPath(from:Point,isGoal:(p:Point)=>boolean,width:number,height:number,blocked:ReadonlySet<string>,canStep?:(from:Point,to:Point)=>boolean):Point[]|null{
  if(isGoal(from))return [];
  const previous=new Map<string,Point|null>([[key(from),null]]);
  const queue:Point[]=[{x:from.x,y:from.y}];
  for(let head=0;head<queue.length;head++){
    const p=queue[head];
    for(const [dx,dy] of directions){
      const n={x:p.x+dx,y:p.y+dy},k=key(n);
      if(n.x<0||n.y<0||n.x>=width||n.y>=height||previous.has(k)||blocked.has(k)||(canStep&&!canStep(p,n)))continue;
      previous.set(k,p);
      if(isGoal(n)){
        const path:Point[]=[];
        for(let c:Point=n;previous.get(key(c));c=previous.get(key(c))!)path.unshift(c);
        return path;
      }
      queue.push(n);
    }
  }
  return null;
}
