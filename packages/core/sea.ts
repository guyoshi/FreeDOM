/** The living look of the sea and its shores: soft caustics on the shallows, an exceptionally
 *  clear sea on some calm sunny days, morning mist on the lakes, storm surf. Pure numbers and
 *  deterministic per day: the ground painter and the particle layer only draw them. Opt-in by
 *  `settings.sea`; a project without it stays exactly as it was. No rule, fish, tide or item
 *  changes here — presentation only. */
import {sunHeight} from './lighting.ts';
import type {SunHours} from './lighting.ts';

export type SeaRules={
  /** Soft caustics on the shallows. `true` is the usual strength. */
  caustics?:boolean|{strength?:number};
  /** Exceptionally clear sea: chosen by the day; absent or false is off. */
  crystal?:false|{chance?:number;from?:number};
  /** Morning mist on lakes: chosen by the day; absent or false is off. */
  lakeMist?:false|{chance?:number;liftWind?:number};
  /** Storm surf: extra foam, spray and stronger waves when the sky is rough. */
  surf?:false|{strength?:number};
  /** Bioluminescent shallows on a clear closed night: cyan living light along
   *  the shore. Part of the sea dressing unless turned off with `false`. */
  bioluminescence?:false|true|{strength?:number};
};
/** Approved, conservative defaults. Crystal: about one day in eight from the second day. Lake
 *  mist: about one calm morning in two. Surf full in a storm. */
export const SEA_DEFAULTS={crystal:{chance:12,from:2},lakeMist:{chance:45,liftWind:.35},surf:{strength:1},caustics:{strength:1},bioluminescence:{strength:1}} as const;
/** The project's sea rules, or undefined when the game has not opted in. */
export function seaRulesOf(project:{settings?:{sea?:unknown}}):SeaRules|undefined{
  const sea=project.settings?.sea;return sea&&typeof sea==='object'?sea as SeaRules:undefined;
}
const roll=(text:string)=>{
  let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);
  h^=h>>>15;h=Math.imul(h,2246822507);h^=h>>>13;
  return (h>>>0)/4294967296*100;
};
const clamp01=(n:number)=>n<0?0:n>1?1:n;
/** One day in about eight (chance 12 %) the sea is exceptionally clear. Pure and repeated: same
 *  seed and day, same answer; no economic event behind it. */
export function crystalDay(seed:string,day:number,rules:SeaRules|undefined){
  const r=rules?.crystal;if(!r)return false;
  const c={...SEA_DEFAULTS.crystal,...r};
  return day>=c.from&&roll(seed+':crystal:'+day)<c.chance;
}
/** How clear the sea looks right now, 0..1: only on a crystal day, under a clear sky and with the
 *  sun up; it eases in after dawn and out before dusk, so night keeps its own look. */
export function crystalLook(options:{rules:SeaRules|undefined;seed:string;day:number;hour:number;sky:string;sun?:SunHours}){
  const {rules,seed,day,hour,sky,sun}=options;
  if(sky!=='clear'||!crystalDay(seed,day,rules))return 0;
  const dawn=sun?.dawn??6,dusk=sun?.dusk??19,h=((hour%24)+24)%24;
  const rise=clamp01((h-dawn)/.8)*(1-clamp01((h-(dusk-.9))/.9));
  return rise;
}
/** One morning in about two (chance 45 %) the lakes get their own mist. */
export function lakeMistDay(seed:string,day:number,rules:SeaRules|undefined){
  const r=rules?.lakeMist;if(!r)return false;
  const c={...SEA_DEFAULTS.lakeMist,...r};
  return roll(seed+':lakemist:'+day)<c.chance;
}
/** Morning mist on the lakes, 0..1: a calm morning after dawn, fading as the morning advances and
 *  gone as soon as the wind blows (above liftWind). None under rain or storm. */
export function lakeMistLevel(options:{rules:SeaRules|undefined;seed:string;day:number;hour:number;sky:string;windSpeed:number;sun?:SunHours}){
  const {rules,seed,day,hour,sky,windSpeed,sun}=options,r=rules?.lakeMist;if(!r||sky!=='clear')return 0;
  const c={...SEA_DEFAULTS.lakeMist,...r};if(!lakeMistDay(seed,day,rules))return 0;
  const dawn=sun?.dawn??6,h=((hour%24)+24)%24;
  const morning=clamp01((h-(dawn-.4))/.7)*(1-clamp01((h-(dawn+1))/1.8));
  const calm=1-clamp01((windSpeed-c.liftWind*.4)/(c.liftWind*.6));
  return clamp01(morning*calm);
}
/** Rough sea surf, 0..1: none in a clear sky, a little under rain, full in a storm. A target: the
 *  particle layer eases in and out of it, so the surf builds and dies down smoothly. */
export function surfTarget(sky:string,rules:SeaRules|undefined){
  const r=rules?.surf;if(!r)return 0;
  const s=clamp01(({...SEA_DEFAULTS.surf,...r}).strength);
  return clamp01((sky==='storm'?1:sky==='rain'?.35:sky==='cloudy'?.1:0)*s);
}
/** Strength of the caustics on the shallows for the project (0 off). */
export function causticsStrength(rules:SeaRules|undefined){
  const c=rules?.caustics;if(!c)return 0;
  return c===true?SEA_DEFAULTS.caustics.strength:clamp01(c.strength??SEA_DEFAULTS.caustics.strength);
}
/** How strongly the shallows glow right now, 0..1: only on a clear closed
 *  night (the caller passes the shared night gate, 0 at dusk to 1 at full
 *  night), never under rain or cloud. A project that opted into the sea
 *  dressing gets it unless it said `bioluminescence:false`. */
export function bioluminescenceLevel(options:{rules:SeaRules|undefined;night:number;sky:string}){
  const {rules,night,sky}=options,r=rules?.bioluminescence;
  if(!rules||r===false||sky!=='clear')return 0;
  const strength=r===true||r===undefined?SEA_DEFAULTS.bioluminescence.strength:clamp01(r.strength??1);
  return clamp01(night)*strength;
}
/** How clear the sea is right now, shared with the ground painter the same way the tide hour is:
 *  the game sets it once per frame from the hour, the sky and the day's draw. */
let seaLook={crystal:0};
export function setSeaLook(look:{crystal:number}){seaLook={crystal:clamp01(look.crystal)};}
export function seaLookNow(){return seaLook;}
/** Height of the sun, re-exported for callers that only import this module's helpers. */
export {sunHeight};
