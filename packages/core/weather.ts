/** Sky of a living map: the weather of each stretch of the day, drawn from the project's chances.
 * Pure and repeatable: the same day and hour always give the same weather. */
import {daylight} from './lighting.ts';
import type {SunHours} from './lighting.ts';
export type Weather='clear'|'rain'|'storm';
/** Chances in percent; what is left over is a clear sky. */
export type Chances={rain:number;storm:number};
export type WeatherRules={periodHours:number;/** First day it may rain; before it the sky is always clear. */ from?:number;day:Chances;night:Chances};
/** Rain or storm, once it starts, lasts at least half a game day. Scripted
    weather (effects, the opening storm) is separate and keeps its own timing. */
export const MIN_WEATHER_HOURS=12;
export const weatherPeriodHours=(rules:WeatherRules)=>Math.max(rules.periodHours,MIN_WEATHER_HOURS);
export const isNight=(hour:number,sun?:SunHours)=>hour<(sun?.dawn??6)||hour>=(sun?.dusk??19);
function roll(text:string){
  let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);
  h^=h>>>15;h=Math.imul(h,2246822507);h^=h>>>13;
  return (h>>>0)/4294967296*100;
}
export function weatherAt(seed:string,day:number,hour:number,rules:WeatherRules):Weather{
  if(day<(rules.from??1))return 'clear';
  const hours=weatherPeriodHours(rules),period=Math.floor(hour/hours),{rain,storm}=isNight(period*hours)?rules.night:rules.day,n=roll(seed+':'+day+':'+period);
  return n<storm?'storm':n<storm+rain?'rain':'clear';
}
const tints:Record<Weather,[number,number,number]>={clear:[1,1,1],rain:[.74,.79,.88],storm:[.52,.57,.72]};
/** Colour multiplied over the world for an hour and a weather. */
export function skyColor(hour:number,weather:Weather='clear',sun?:SunHours){
  // Nights stay readable: every hour is lifted a little towards white.
  const c='#'+[1,3,5].map(k=>{const v=parseInt(daylight(hour,sun).slice(k,k+2),16);return Math.round(v+(255-v)*.2).toString(16).padStart(2,'0');}).join(''),tint=tints[weather];
  return '#'+[1,3,5].map((k,i)=>Math.round(parseInt(c.slice(k,k+2),16)*tint[i]).toString(16).padStart(2,'0')).join('');
}
