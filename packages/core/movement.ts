/** The world position is the bottom-centre of the actor's feet, not the sprite centre.
 * The upper body can overlap scenery. All dimensions are in map-tile units. */
import type {Collision} from './collision.ts';
import type {Point} from './model.ts';
export const HALF={x:.22,y:.09};
export const FOOT_DEPTH=HALF.y*2;
export const footBox=(at:Point):[number,number,number,number]=>[at.x-HALF.x,at.y-FOOT_DEPTH,at.x+HALF.x,at.y];
export const gridFoot=(cell:Point):Point=>({x:cell.x+.5,y:cell.y+.5});
export function canStand(collision:Collision,from:Point,to:Point,others:readonly Point[]):boolean{
  if(!collision.boxFree(...footBox(to)))return false;
  const overlaps=(a:Point,b:Point)=>Math.abs(a.x-b.x)<2*HALF.x&&Math.abs(a.y-b.y)<FOOT_DEPTH;
  const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
  return !others.some(o=>{const b=gridFoot(o);return overlaps(to,b)&&dist(to,b)<dist(from,b);});
}
