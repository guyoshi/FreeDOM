/** Deterministic breadth-first search (all steps cost 1); diagonals are optional and never cut a corner. */
import {key} from './model.ts';
import type {Point} from './model.ts';
import {perf} from './perf.ts';
const directions=[[0,-1],[1,0],[0,1],[-1,0]] as const;
const diagonals=[...directions,[1,-1],[1,1],[-1,1],[-1,-1]] as const;
/** Returns the steps after `from` up to the first goal cell, [] if already there, null if unreachable. */
export function findPath(from:Point,isGoal:(p:Point)=>boolean,width:number,height:number,blocked:ReadonlySet<string>,canStep?:(from:Point,to:Point)=>boolean,diagonal=false):Point[]|null{
  const open=(a:Point,b:Point)=>!blocked.has(key(b))&&(!canStep||canStep(a,b));
  // A diagonal needs both ways around the corner to be free.
  const allowed=(a:Point,b:Point)=>a.x===b.x||a.y===b.y?open(a,b):!blocked.has(key(b))&&[{x:b.x,y:a.y},{x:a.x,y:b.y}].every(mid=>open(a,mid)&&open(mid,b));
  if(isGoal(from))return [];
  const previous=new Map<string,Point|null>([[key(from),null]]);
  const queue:Point[]=[{x:from.x,y:from.y}];
  perf.pathCalls++;
  for(let head=0;head<queue.length;head++){
    const p=queue[head];perf.pathCells++;
    for(const [dx,dy] of diagonal?diagonals:directions){
      const n={x:p.x+dx,y:p.y+dy},k=key(n);
      if(n.x<0||n.y<0||n.x>=width||n.y>=height||previous.has(k)||!allowed(p,n))continue;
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
