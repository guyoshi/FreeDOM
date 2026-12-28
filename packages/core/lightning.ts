/** Lightning that fells a tree. The first storm of a game always has one, so the player learns it
 *  happens; after that it is rare. Which trees can be hit and how often is project data. */
import {Random} from './random.ts';

export type StormState={/** Storms seen so far. */ count:number;/** Last stretch of the day that was stormy. */ period:number;/** Ticks left until a bolt that is due. */ wait?:number};
export const newStorm=():StormState=>({count:0,period:-9});
/** Ticks between the storm breaking and the bolt. */
export const BOLT_WAIT=24;

/** Called every tick. `period` counts stretches of the day since the game began. */
export function stormTick(s:StormState,stormy:boolean,period:number,seed:string,chance:number){
  if(!stormy){
    // A bolt the game never delivered (nothing to hit) goes with its storm; the first one stays owed.
    if(s.wait!==undefined&&s.count>1)delete s.wait;
    return;
  }
  if(s.period!==period){
    const fresh=s.period!==period-1;s.period=period;
    if(fresh){s.count++;if(s.count===1||new Random(0,seed+':bolt:'+period).nextUint32()%100<chance)s.wait=BOLT_WAIT;}
  }
  if(s.wait)s.wait--;
}
