/** The DOM side of balloons unfolding and crumpling (see balloon-motion.css
 *  and core/balloons.ts for the shared timing). Every DOM balloon — head
 *  icons, dots, alert, work ring, spoken dialogue, missing-material bubble —
 *  enters through balloonIn and leaves through balloonOut, so none of them
 *  pops in or vanishes flat. Reduced motion, from the system or the player's
 *  own setting, means no animation and no waiting. */
import {BALLOON_IN_MS,BALLOON_OUT_MS} from '../core/balloons.ts';
import {playerPrefs} from './prefs.ts';

export {BALLOON_IN_MS,BALLOON_OUT_MS};
export type BalloonElement={classList:{add(...names:string[]):void;remove(...names:string[]):void;contains(name:string):boolean;toggle?(name:string,force?:boolean):boolean};offsetWidth?:number};
type Options={/** The balloon hangs below the head, tail on top. */ below?:boolean;reduced?:boolean;
  /** How to wait; tests hand in their own clock. */ sleep?:(ms:number)=>Promise<void>};
const leaving=new WeakMap<BalloonElement,Promise<boolean>>();
const wait=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));

export function balloonReduced(){
  return !playerPrefs().motion||(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
}
/** Rises flattened from the head and unfolds. Restarts cleanly when the same
 *  element swaps its contents for a new balloon. True when it animated. */
export function balloonIn(el:BalloonElement,options:Options={}):boolean{
  leaving.delete(el);el.classList.remove('balloon-out');
  el.classList.toggle?.('balloon-below',!!options.below);
  if(!options.below)el.classList.remove('balloon-below');
  if(options.reduced??balloonReduced()){el.classList.remove('balloon-in');return false;}
  el.classList.remove('balloon-in');
  void el.offsetWidth; // restart the animation on a reused element
  el.classList.add('balloon-in');
  (options.sleep??wait)(BALLOON_IN_MS).then(()=>el.classList.remove('balloon-in'));
  return true;
}
/** Crumples back down into the head; resolves when the element may be hidden
 *  or closed. The element stays visible the whole way. Asking twice is the
 *  same leaving, so a double click cannot close anything twice. */
export function balloonOut(el:BalloonElement,options:Options={}):Promise<boolean>{
  const already=leaving.get(el);if(already&&el.classList.contains('balloon-out'))return already;
  if(options.reduced??balloonReduced()){el.classList.remove('balloon-in','balloon-out');return Promise.resolve(false);}
  el.classList.remove('balloon-in');
  if(options.below)el.classList.add('balloon-below');
  el.classList.add('balloon-out');
  const done=(options.sleep??wait)(BALLOON_OUT_MS).then(()=>{leaving.delete(el);el.classList.remove('balloon-out');return true;});
  leaving.set(el,done);return done;
}
