/** Free movement inside the grid: a small box at the character's centre slides along walls. No renderer imports. */
import type {Collision} from './collision.ts';
import type {Point} from './model.ts';
export const HALF={x:.28,y:.24};
const touching=.6;
/** True when the centre may go to `to`; other characters only stop a move that gets closer to them. */
export function canStand(collision:Collision,from:Point,to:Point,others:readonly Point[]):boolean{
  if(!collision.boxFree(to.x-HALF.x,to.y-HALF.y,to.x+HALF.x,to.y+HALF.y))return false;
  const far=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
  return !others.some(o=>Math.abs(to.x-o.x-.5)<touching&&Math.abs(to.y-o.y-.5)<touching&&far(to,{x:o.x+.5,y:o.y+.5})<far(from,{x:o.x+.5,y:o.y+.5}));
}
