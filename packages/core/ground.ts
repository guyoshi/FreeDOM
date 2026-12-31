/** The living look of the ground (visual plan, Fase E): damp earth for a while after rain, heat
 *  cracks on bare soil after a dry spell, small stones and the swamp's wider blend. Pure rules and
 *  one shared state read by the ground painter, like the clear-sea day and the tide hour. Nothing
 *  here is saved and no rule of the game reads it. */
import {weatherAt,type WeatherRules} from './weather.ts';

export type GroundRules={
  /** Damp ground after rain. `strength` is how dark it gets, `drySeconds` how long it takes to dry. */
  wet?:false|{strength?:number;drySeconds?:number};
  /** Heat cracks after a dry spell: `strength` how strong, `from` whole dry days in a row to start. */
  cracks?:false|{strength?:number;from?:number};
};
export const GROUND_DEFAULTS={wet:{strength:1,drySeconds:240},cracks:{strength:1,from:2}} as const;
export const groundRulesOf=(project:{settings?:{ground?:unknown}}):GroundRules|undefined=>(project.settings?.ground as GroundRules|undefined)??undefined;

const clamp01=(v:number)=>Math.max(0,Math.min(1,v));
const wetRule=(rules?:GroundRules)=>{const w=rules?.wet;if(!w)return undefined;return {strength:w.strength??GROUND_DEFAULTS.wet.strength,drySeconds:w.drySeconds??GROUND_DEFAULTS.wet.drySeconds};};
const cracksRule=(rules?:GroundRules)=>{const c=rules?.cracks;if(!c)return undefined;return {strength:c.strength??GROUND_DEFAULTS.cracks.strength,from:c.from??GROUND_DEFAULTS.cracks.from};};

/** How damp the ground looks right now, from 0 (dry) to 1 (soaked): 1 while it rains, drying out over `drySeconds`. */
export function wetGroundLevel(options:{raining:boolean;sinceRain:number;rules?:GroundRules}):number{
  const wet=wetRule(options.rules);if(!wet||wet.strength<=0)return 0;
  if(options.raining)return clamp01(wet.strength);
  return clamp01(wet.strength*Math.max(0,1-options.sinceRain/wet.drySeconds));
}

/** One whole day without rain: the weather turns at least every 12 hours, so both halves are checked. */
export function dryDay(options:{seed:string;day:number;rules:WeatherRules;season?:string}):boolean{
  return [1,13].every(hour=>weatherAt(options.seed,options.day,hour,options.rules,options.season)==='clear');
}
/** Whole days in a row with no rain, ending yesterday: today is not counted while it lasts. */
export function dryDaysBefore(options:{seed:string;day:number;rules?:WeatherRules;season?:string;limit?:number}):number{
  const {seed,season}=options,rules=options.rules;if(!rules)return 0;
  let days=0;const limit=options.limit??7;
  for(let day=options.day-1;days<limit&&day>=0;day--){
    if(!dryDay({seed,day,rules,season}))break;
    days++;
  }
  return days;
}

/** Strength of the heat cracks right now: 0 before the dry spell is long enough or when it is not hot. */
export function crackLevel(options:{dryDays:number;hot:boolean;rules?:GroundRules}):number{
  const cracks=cracksRule(options.rules);if(!cracks||cracks.strength<=0||!options.hot)return 0;
  if(options.dryDays<cracks.from)return 0;
  return clamp01(cracks.strength*Math.min(1,(options.dryDays-cracks.from+1)/3));
}

/** State shared with the ground painter. Rounded into steps so a piece repaints only a few times while drying. */
let look={wet:0,cracks:0};
export function setGroundLook(next:{wet?:number;cracks?:number}){
  const step=(v:number,steps:number)=>Math.round(clamp01(v)*steps)/steps;
  look={wet:next.wet===undefined?look.wet:step(next.wet,4),cracks:next.cracks===undefined?look.cracks:step(next.cracks,3)};
}
export function groundLookNow(){return look;}

/** Dampness darkens the existing texels instead of painting a blurred cell
 * mask over them. Brightness is quantized for the swatch cache. */
export function wetGroundBrightness(wet:number,materialWet:number=0){
  return Math.round((1-.36*clamp01(wet*materialWet))*100)/100;
}
