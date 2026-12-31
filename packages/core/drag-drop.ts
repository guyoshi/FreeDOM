/** Dragging an item from one box to another on the HUD (Armazém/Inventário, Mochila/Inventário).
 *  Only the rules: when a press is a drag, which box is under the pointer and how much goes.
 *  No DOM, no clock: the screen asks and the game moves the items. */

/** How far, in screen pixels, the hand has to move before the press is a drag and not a click. */
export const DRAG_SLOP=6;

/** A drop box as the screen sees it: its name and its rectangle, in screen pixels. */
export type DropBox={id:string;left:number;top:number;right:number;bottom:number};

/** Whether the hand already moved far enough to be dragging. */
export const isDrag=(from:{x:number;y:number},x:number,y:number,slop=DRAG_SLOP)=>Math.hypot(x-from.x,y-from.y)>=slop;

/** The box under the pointer, or nothing. The first box holding the point wins. */
export function boxAt(boxes:readonly DropBox[],x:number,y:number):string|undefined{
  return boxes.find(b=>x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom)?.id;
}

/** Where a drag lands: the other box. Dropped back in its own box, or on nothing, it lands nowhere. */
export const dropFrom=(from:string,at:string|undefined)=>at&&at!==from?at:undefined;

/** How many units a drag takes: the amount already marked for that item, or the whole stack.
 *  Never more than what is there, and at least one when there is something to take. */
export function dragged(state:{marked:Readonly<Record<string,number>>;side:string;from:string;id:string;have:number}):number{
  const {marked,side,from,id,have}=state;
  if(!(have>=1))return 0;
  const chosen=side===from?marked[id]:undefined;
  return Math.max(1,Math.min(Math.floor(have),chosen??have));
}
