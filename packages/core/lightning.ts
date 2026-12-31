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

/** One thunderclap, planned pure so the order is testable: the flash always
 *  comes first, in two pulses, and the thunder only sounds 650–1300ms after
 *  it — ambient storm and the tree-felling bolt alike. In about one storm
 *  clap in three the bolt itself is drawn falling inside the view, near where
 *  the player is looking (`boltX` is a fraction of the view width, kept away
 *  from the edges); it fells nothing. Reduced weather keeps the thunder and
 *  drops the flash and the drawn bolt. */
export type LightningPlan={
  /** Flash pulses from the strike, strongest first; empty when reduced. */
  pulses:readonly {atMs:number;strength:number}[];
  /** Milliseconds from the flash to the thunder, always 650–1300. */
  thunderDelayMs:number;
  /** Draw the bolt itself falling in view (ambient claps: about one in three). */
  visible:boolean;
  /** Where in the view it lands, as a fraction of the width (0.18–0.82). */
  boltX:number;
};
export const THUNDER_MIN_MS=650,THUNDER_MAX_MS=1300,VISIBLE_BOLT_CHANCE=1/3;
export function lightningPlan(rand:()=>number=Math.random,options:{reduced?:boolean;/** The bolt that fells a tree: always drawn, at the tree. */fellsTree?:boolean}={}):LightningPlan{
  const thunderDelayMs=THUNDER_MIN_MS+Math.floor(rand()*(THUNDER_MAX_MS-THUNDER_MIN_MS+1));
  const visible=!options.reduced&&(options.fellsTree||rand()<VISIBLE_BOLT_CHANCE);
  return {
    pulses:options.reduced?[]:[{atMs:0,strength:1},{atMs:160,strength:.8}],
    thunderDelayMs:Math.min(THUNDER_MAX_MS,thunderDelayMs),
    visible,
    boltX:.18+rand()*.64,
  };
}
/** The jagged bolt itself, from where it lands up into the sky: the same
 *  zigzag for the tree strike (world pixels, `unit` a tile) and the ambient
 *  bolt in view (screen pixels, `unit` a slice of the height). `flicker`
 *  re-rolls the zigzag a few times while it lasts, like real lightning. */
export function boltPoints(x:number,y:number,unit:number,flicker=0):[number,number][]{
  const points:[number,number][]=[[x,y]];
  for(let i=1;i<=9;i++)points.push([x+Math.sin(i*12.9+flicker*4.1)*unit*.55,y-i*unit*1.2]);
  return points;
}
