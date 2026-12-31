/** Pressing on the map: when a press is a click and when it is dragging the view.
 *
 *  The middle button always drags, even while an order is being given or a piece is being
 *  placed. The left button drags the view too, except when something else owns that press:
 *  choosing an area for an order, placing a building or an item, decorating a yard. In those
 *  cases the press keeps its old meaning and the map stays still.
 *
 *  A press only becomes a drag after the hand really moves: a small shake is still a click,
 *  so nobody picks a resident or gives an order by accident while looking around.
 *  Pure: no DOM, no clock, no camera. */

/** How far, in screen pixels, the hand has to move before a press is a drag and not a click. */
export const PRESS_SLOP=6;
/** How long the pointer rests on a thing before its name shows up. */
export const NAME_DELAY_MS=400;

export type MapPress={
  /** Pointer that owns the press, so a second finger or a lost pointer is ignored. */
  id:number;
  /** Mouse button: 0 left, 1 middle. */
  button:number;
  /** Where the press started, in screen pixels, and where the hand is now. */
  x:number;y:number;lx:number;ly:number;
  /** Moved past the slop: it drags the view and will never be a click. */
  dragging:boolean;
};

export type PressStart={
  id:number;button:number;x:number;y:number;
  /** Something else owns a left press: an order being chosen, a building or item being placed. */
  busy?:boolean;
};

/** The press the map itself follows, if any. Right button and a busy left press are not ours. */
export function pressStart(s:PressStart):MapPress|undefined{
  const pans=s.button===1||(s.button===0&&!s.busy);
  return pans?{id:s.id,button:s.button,x:s.x,y:s.y,lx:s.x,ly:s.y,dragging:false}:undefined;
}

/** The step to pan the view by, once the hand really moved. Nothing before the slop. */
export function pressMove(p:MapPress,x:number,y:number,slop=PRESS_SLOP):{dx:number;dy:number;began:boolean}|undefined{
  if(!p.dragging&&Math.hypot(x-p.x,y-p.y)<slop)return undefined;
  const began=!p.dragging,dx=x-p.lx,dy=y-p.ly;
  p.dragging=true;p.lx=x;p.ly=y;
  return dx||dy?{dx,dy,began}:undefined;
}

/** A press ends as a pan when the hand moved, and as a click only when it did not. */
export const pressEnd=(p:MapPress)=>p.dragging?'pan' as const:'click' as const;

/** The one thing being named on the map: what was picked is named at once, what is only
 *  pointed gets its name after the dwell. Nothing else, so two names never disagree. */
export function namedThing<T extends {id:string}>(now:number,state:{picked?:T;pointed?:T;since:number;delay?:number}):T|undefined{
  if(state.picked)return state.picked;
  return state.pointed&&now-state.since>=(state.delay??NAME_DELAY_MS)?state.pointed:undefined;
}
