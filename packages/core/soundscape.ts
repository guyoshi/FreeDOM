/** What the world sounds like at a given moment: pure levels from 0 to 1. */
import type {SunHours} from './lighting.ts';
/** 0 by day, 1 by night, with half an hour of each side of dusk and dawn to cross over. */
export function nightAmount(hour:number,sun?:SunHours){
  const h=((hour%24)+24)%24,dawn=sun?.dawn??6,dusk=sun?.dusk??19,ramp=(at:number)=>Math.max(0,Math.min(1,h-at+.5));
  return h<(dawn+dusk)/2?1-ramp(dawn):ramp(dusk);
}
export type Near={sea:number;river:number;fire:number;waterfall:number};
export type Soundscape={music:number;crickets:number;nature:number}&Near;
/** At night the music gives way to the crickets; rain hushes them. By day, nature sounds
 *  (birds and leaves) sit under the music; rain hushes those too. */
/** Inside a house or shelter the music drops right down and the outside world is
 *  shut out; rain itself is muffled where it is played (weather-fx). */
export function soundscape(night:number,raining:boolean,near:Near,inside=false):Soundscape{
  if(inside)return {music:(1-night)*.22,crickets:0,nature:0,sea:0,river:0,fire:0,waterfall:0};
  return {music:1-night,crickets:night*(raining?.25:1),nature:(1-night)*(raining?.3:1),...near};
}
