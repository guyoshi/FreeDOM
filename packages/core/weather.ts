/** Sky of a living map: the weather of each stretch of the day, drawn from the project's chances.
 * Pure and repeatable: the same day and hour always give the same weather. */
import {daylight} from './lighting.ts';
import type {SunHours} from './lighting.ts';
export type Weather='clear'|'rain'|'storm';
/** Chances in percent; what is left over is a clear sky. */
export type Chances={rain:number;storm:number;/** Overcast: only the look of the sky; nothing gets wet. */ cloudy?:number};
/** The sky as drawn. */
export type Sky=Weather|'cloudy';
export type HeatRules={/** Season ids that can have a heat wave. Default: verao/summer. */ seasons?:string[];peakChance?:number;edgeChance?:number;minDays?:number;maxDays?:number;gapDays?:number;maxPerSeason?:number;fromHour?:number;toHour?:number};
export type WeatherRules={periodHours:number;/** First day it may rain; before it the sky is always clear. */ from?:number;day:Chances;night:Chances;
  /** Heat-wave layer over a clear sky. Absent: the approved summer defaults; false turns it off. */ heat?:HeatRules|false;
  /** Shooting-star night (chuva de estrelas). Absent: approved defaults; false turns it off. */
  meteors?:MeteorRules|false;
  /** Seasonal hook, by calendar season id: partial chances that override day/night while that season lasts.
      Absent or empty (the default) changes nothing: the draw is exactly the unseasoned one. This only
      retunes how often the existing sky happens; no season brings a weather of its own yet. */
  seasons?:Record<string,{day?:Partial<Chances>;night?:Partial<Chances>}>};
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
/** The chances in force for a stretch: the season's partial override over the base, when one is configured. */
export function chancesFor(rules:WeatherRules,night:boolean,season?:string):Chances{
  const base=night?rules.night:rules.day,over=season?rules.seasons?.[season]?.[night?'night':'day']:undefined;
  return over?{...base,...over}:base;
}
export function weatherAt(seed:string,day:number,hour:number,rules:WeatherRules,season?:string):Weather{
  if(day<(rules.from??1))return 'clear';
  const hours=weatherPeriodHours(rules),period=Math.floor(hour/hours),{rain,storm}=chancesFor(rules,isNight(period*hours),season),n=roll(seed+':'+day+':'+period);
  return n<storm?'storm':n<storm+rain?'rain':'clear';
}
/** A dry stretch under clouds. It takes its share from what rain and storm leave, so they fall on the same days as before. */
export function cloudyAt(seed:string,day:number,hour:number,rules:WeatherRules,season?:string):boolean{
  if(day<(rules.from??1))return false;
  const hours=weatherPeriodHours(rules),period=Math.floor(hour/hours),{rain,storm,cloudy=0}=chancesFor(rules,isNight(period*hours),season),n=roll(seed+':'+day+':'+period);
  return n>=storm+rain&&n<storm+rain+cloudy;
}
const tints:Record<Sky,[number,number,number]>={clear:[1,1,1],cloudy:[.82,.84,.88],rain:[.76,.8,.86],storm:[.55,.58,.68]};
/** Colour multiplied over the world for an hour and a weather. */
export function skyColor(hour:number,weather:Sky='clear',sun?:SunHours,heat=false){
  /* A gentle lift towards white by day and dusk, fading out as it gets
   * dark: night stays night, much darker and only slightly blue. The lift
   * backs off as the colour saturates, so the vivid red peak of sunset is
   * not washed back to a pale orange. */
  const raw=[1,3,5].map(k=>parseInt(daylight(hour,sun).slice(k,k+2),16));
  const saturation=(Math.max(...raw)-Math.min(...raw))/Math.max(1,Math.max(...raw));
  const lift=.2*(raw[0]+raw[1]+raw[2])/(3*255)*(1-.65*saturation);
  const c='#'+raw.map(v=>Math.round(v+(255-v)*lift).toString(16).padStart(2,'0')).join(''),tint=tints[weather];
  const base=[1,3,5].map((k,i)=>parseInt(c.slice(k,k+2),16)*tint[i]);
  // Heat-wave sky: a saturated yellow, strongest early afternoon, gone by
  // evening. Only over a clear sky; rain and cloud already cancel the wave.
  // Daytime only, by the project's own sun: a custom early dusk (or a DEV
  // heat override at night) never yellows the sunset or the night.
  if(heat&&weather==='clear'){
    const dawn=sun?.dawn??6,dusk=sun?.dusk??19,h=((hour%24)+24)%24;
    const day=Math.max(0,Math.min(1,(h-(dawn+1))/2))*Math.max(0,Math.min(1,(dusk-.5-h)/1.5));
    const f=Math.max(0,Math.min(1,(h-9.5)/2.5))*Math.max(0,Math.min(1,(18-h)/2))*day;
    const yellow=[1.1,.9,.5];
    for(let i=0;i<3;i++)base[i]*=1+(yellow[i]-1)*f;
  }
  return '#'+base.map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('');
}

/** Puddle cells are stable by place: the same low spots fill every rain. Shared by the
 * world drawing (rings only there and on open water) and the wet footstep sound. */
export const puddleCell=(x:number,y:number)=>{const n=Math.sin(x*127.1+y*311.7+41*74.7)*43758.5453;return n-Math.floor(n)<.02;};
const dewSmooth=(a:number,b:number,x:number)=>{const f=Math.max(0,Math.min(1,(x-a)/(b-a)));return f*f*(3-2*f);};
/** How much dew sits on the grass and leaves (0 none): comes with the first light, strongest around
 *  dawn, and is gone once the morning warms up. Presentation only: the caller gives the weather. */
export function dewLevel(hour:number,sun?:SunHours){
  let h=hour%24;if(h<0)h+=24;
  const dawn=sun?.dawn??6;
  return dewSmooth(dawn-.4,dawn+.1,h)*(1-dewSmooth(dawn+1.2,dawn+2.2,h));
}

/** Approved heat-wave defaults: one, sometimes two, per summer; never routine. */
export const HEAT_DEFAULTS={seasons:['verao','summer'],peakChance:8,edgeChance:3,minDays:2,maxDays:3,gapDays:7,maxPerSeason:2,fromHour:10,toHour:17} as const;
export const HEAT_ENERGY=1.25,HEAT_WORK=.85;
/** Deterministic schedule inside one season. `dayIndex` is 0-based within the season. */
export function heatwaveAt(seed:string,year:number,season:string|undefined,dayIndex:number,seasonDays:number,daysPerMonth:number,rules?:HeatRules|false):boolean{
  if(rules===false||!season)return false;
  const r={...HEAT_DEFAULTS,...rules,seasons:(rules?.seasons??HEAT_DEFAULTS.seasons) as readonly string[]};if(!r.seasons.includes(season)||dayIndex<0||dayIndex>=seasonDays)return false;
  let waves=0,next=0;
  for(let start=0;start<=dayIndex&&waves<r.maxPerSeason;start++){
    if(start<next)continue;
    const month=Math.floor(start/Math.max(1,daysPerMonth)),months=Math.max(1,Math.ceil(seasonDays/Math.max(1,daysPerMonth)));
    const chance=months>=3&&month>0&&month<months-1?r.peakChance:r.edgeChance;
    if(roll(`${seed}:heat:${year}:${season}:${start}`)>=chance)continue;
    const span=Math.max(0,r.maxDays-r.minDays),days=r.minDays+(span?Math.floor(roll(`${seed}:heat-days:${year}:${season}:${start}`)/100*(span+1)):0);
    if(dayIndex>=start&&dayIndex<start+days)return true;
    waves++;next=start+days+r.gapDays;start=next-1;
  }
  return false;
}
export const heatSunHour=(hour:number,rules?:HeatRules|false)=>rules!==false&&hour>=(rules?.fromHour??HEAT_DEFAULTS.fromHour)&&hour<(rules?.toHour??HEAT_DEFAULTS.toHour);
/** Fishing in a heat wave: dawn and late afternoon bite a little better, midday worse. */
export function heatFishing(hour:number,heat:boolean){return !heat?{chance:0,wait:1}:hour>=5&&hour<9||hour>=17&&hour<20?{chance:.05,wait:.9}:hour>=10&&hour<17?{chance:-.10,wait:1.2}:{chance:0,wait:1};}

/** Shooting-star shower (chuva de estrelas): a rare clear night when stars fall across the sky. */
export type MeteorRules={/** Percent chance per night that it happens. Default 6 (about four a year). */ chance?:number;/** First day a shower may happen. */ from?:number;/** Fewest residents the island must have; the player does not count. Default 3. */ minResidents?:number;/** Key in settings.musicLibrary: the shower's own track, played once per night with no loop. Absent: no event music. */ music?:string};
export const METEOR_DEFAULTS={chance:6,minResidents:3} as const;
/** The shower palette, in uneven shares so the sky never reads as a flat rainbow. White leads. */
export const METEOR_COLORS=[{color:'#ffffff',weight:34},{color:'#bfe0ff',weight:20},{color:'#ffe08a',weight:18},{color:'#ffb3d1',weight:11},{color:'#c9a8ff',weight:9},{color:'#9ff3dd',weight:8}] as const;
/** Is tonight a star-shower night? Pure and repeated: the same seed and day give the same answer.
 *  Only the schedule is decided here; rain, clouds and darkness are checked by the caller. */
export function meteorShowerDay(seed:string,day:number,residents:number,rules?:MeteorRules|false){
  if(rules===false)return false;
  const r={...METEOR_DEFAULTS,...rules};
  if(day<(r.from??1)||residents<r.minResidents)return false;
  return roll(`${seed}:meteor:${day}`)<r.chance;
}

/** Falling stars at once, hard cap: a shower, never a screen full of streaks. */
export const METEOR_CAP=16;
/** One falling star's whole flight, planned pure: it is born above the screen
 *  with its landing point already chosen in the lower part of the view, and
 *  falls to exactly there — it never fades out in mid-air. The screen only
 *  draws `meteorPoint(flight, age/duration)` and, at progress 1, the impact
 *  (short flash, ring opening on the ground, sparks of the star's colour). */
export type MeteorFlight={startX:number;startY:number;landX:number;landY:number;
  /** Seconds from birth to landing. */duration:number;big:boolean;
  /** Head size in screen pixels at this height. */size:number;
  /** Tail length, in seconds of travel behind the head. */tail:number};
export function meteorFlight(width:number,height:number,rand:()=>number=Math.random):MeteorFlight{
  const big=rand()<.07;
  const landX=width*(.06+rand()*.82),landY=height*(.66+rand()*.28);
  const angle=(27+rand()*17)*Math.PI/180;
  const startY=-30-rand()*50,rise=landY-startY;
  const startX=landX+rise/Math.tan(angle);
  const speed=(big?360:500+rand()*360)*Math.max(.4,height/720);
  return {startX,startY,landX,landY,duration:rise/Math.sin(angle)/speed,big,
    size:(big?3.4:1.3+rand()*1.2)*Math.max(.4,height/720),tail:big?.42:.26+rand()*.16};
}
/** Where the star is at `progress` of its flight (0 born, 1 landed). */
export function meteorPoint(flight:MeteorFlight,progress:number){
  const p=Math.max(0,Math.min(1,progress));
  if(p>=1)return {x:flight.landX,y:flight.landY};
  return {x:flight.startX+(flight.landX-flight.startX)*p,
    y:flight.startY+(flight.landY-flight.startY)*p};
}
/** Star-shower night light: the ambient itself gets brighter, every channel,
 *  like the sky is lit by the falling stars — not just a cooler tint. The
 *  camera bloom rises with it (lightGrade's `meteors`), so lamps, fireflies
 *  and the stars themselves glow against a night that is truly lighter. */
export function meteorAmbient(color:string){
  const lift=[30,36,46];
  return '#'+[1,3,5].map((k,i)=>Math.min(255,parseInt(color.slice(k,k+2),16)+lift[i]).toString(16).padStart(2,'0')).join('');
}

/** After a daytime rain, a rainbow lingers on the screen now and then: one rain ending in three. */
export const RAINBOW_CHANCE=33;
export function rainbowAfterRain(seed:string,day:number,chance=RAINBOW_CHANCE){return roll(`${seed}:rainbow:${day}`)<chance;}
