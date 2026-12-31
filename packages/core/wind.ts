/** Shared wind over the map: one deterministic field of direction, strength and gusts that every
 *  wind-sensitive effect reads — leaves, petals, pollen, dust, tall grass, trees, boats, the slant of
 *  the rain and the drifting clouds. The sky already decides how hard it blows (a calm clear day, a
 *  strong storm); this turns that into a smooth, repeatable wind for a place and a game hour. It runs
 *  on the simulation clock only — no wall clock — so pausing stops it and a loaded save sees the same
 *  breeze. Presentation only: nothing here touches gameplay, resources or rules.
 *  Opt-in: a project without `settings.sky.weather.wind` keeps exactly the behaviour it had. */
import {fbm,valueNoise} from './noise.ts';
import {weatherAt,cloudyAt,weatherPeriodHours} from './weather.ts';
import type {Sky,WeatherRules} from './weather.ts';

/** One sky's wind: how hard it blows (0 calm, 1 gale) and how far gusts lift it above that. */
export type SkyWind={strength?:number;/** How much a gust adds over the sky's own strength, 0 to 1. */gust?:number;/** Gusts per game hour. */gustRate?:number};
/** How one material or profile answers the wind. */
export type MaterialWind={/** Share of the wind it takes, 1 is full. */strength?:number;/** Pace of its sway, 1 is the usual beat. */frequency?:number;/** 0 answers the wind at once, 1 is heavy and takes gusts muffled. */inertia?:number;/** How far a gust swings it, 1 is usual. */gust?:number;/** Largest lean of its top at full wind, in radians. */amplitude?:number};
export type WindRules={/** Overall switch and ceiling, 0 to 1. */strength?:number;/** Game hours the wind takes to ease from one sky to the next. */transitionHours?:number;/** Size of the drifting patches, in cells: how far apart a calm and a gusty corner are. */patchCells?:number;skies?:Partial<Record<Sky,SkyWind>>;materials?:Record<string,MaterialWind>};
/** Direction is a unit vector over the map (x grows east, y grows south); speed runs 0 calm to 1 gale, gusts included. */
export type WindSample={x:number;y:number;speed:number;gust:number};
/** Approved defaults: a clear day is calm with a light breeze, rain blows, a storm is a gale. */
export const WIND_DEFAULTS={strength:1,transitionHours:.6,patchCells:20,
  skies:{clear:{strength:.1,gust:.1,gustRate:.7},cloudy:{strength:.2,gust:.15,gustRate:.9},rain:{strength:.42,gust:.28,gustRate:1.2},storm:{strength:.82,gust:.34,gustRate:1.8}} as Record<Sky,Required<SkyWind>>};
export const WIND_MATERIAL_DEFAULTS={strength:1,frequency:1,inertia:.5,gust:1,amplitude:.12} as const;
const clamp01=(n:number)=>n<0?0:n>1?1:n;
const CALM:WindSample={x:0,y:0,speed:0,gust:0};
/** The project's wind rules, or undefined when the game has not opted in (absent or false): a project
 *  without them behaves exactly as before. */
export function windRulesOf(project:{settings?:{sky?:{weather?:unknown}}}):WindRules|undefined{
  const weather=project.settings?.sky?.weather,wind=weather&&typeof weather==='object'?(weather as {wind?:WindRules|false}).wind:undefined;
  return wind&&typeof wind==='object'?wind:undefined;
}
const phaseOf=(seed:string)=>{let h=2166136261;for(let i=0;i<seed.length;i++)h=Math.imul(h^seed.charCodeAt(i),16777619);h^=h>>>15;h=Math.imul(h,2246822507);h^=h>>>13;return (h>>>0)/4294967296;};
/** The sky over the map at a game hour (day*24+hour), including the dry overcast. */
function skyAt(seed:string,absHour:number,weather:WeatherRules,season?:string):Sky{
  const day=Math.floor(absHour/24),hour=absHour-day*24,sky=weatherAt(seed,day,hour,weather,season);
  return sky==='clear'&&cloudyAt(seed,day,hour,weather,season)?'cloudy':sky;
}
/** One sky's wind, with the engine defaults filled in. */
export function skyWind(rules:WindRules,sky:Sky):Required<SkyWind>{
  const own=rules.skies?.[sky]??{},base=WIND_DEFAULTS.skies[sky];
  return {strength:own.strength??base.strength,gust:own.gust??base.gust,gustRate:own.gustRate??base.gustRate};
}
/** The sky's wind around an hour: the stretch in force and, near a change, the one it eases from or to,
 *  so the boundary is a ramp instead of a jump. Weather picks whole stretches (half a day at least),
 *  so at most two of them ever meet here. */
function easedSky(seed:string,absHour:number,rules:WindRules,weather:WeatherRules,season?:string){
  const hours=weatherPeriodHours(weather),period=absHour/hours,index=Math.floor(period),frac=period-index;
  const span=Math.max(0,Math.min(rules.transitionHours??WIND_DEFAULTS.transitionHours,hours/2)),half=span/hours/2;
  const side=(i:number)=>({index:i,sky:skyWind(rules,skyAt(seed,i*hours,weather,season))});
  const ease=(u:number)=>{const t=clamp01(u);return t*t*(3-2*t);};
  if(half>0&&frac<half)return {a:side(index-1),b:side(index),u:ease(.5+frac/(2*half))};
  if(half>0&&frac>1-half)return {a:side(index),b:side(index+1),u:ease((frac-1+half)/(2*half))};
  const one=side(index);return {a:one,b:one,u:0};
}
export type WindQuery={/** Project id: the stable seed of the weather and of this wind. */seed:string;rules:WindRules;weather:WeatherRules;season?:string;/** Day*24+hour on the simulation clock. */absHour:number;/** Place on the map, in cells. */x:number;y:number;/** The sky to blow by when the caller already knows it (a rainy-bell day is rain now, not the clear sky behind it); absent reads it from the weather. */sky?:Sky};
/** The wind at a place and a game hour: direction (unit vector), strength (0 calm to 1 gale) and how far
 *  into a gust it is (0 to 1). Pure and repeatable: same query, same wind. */
export function windAt(q:WindQuery):WindSample{
  const {seed,rules,weather,season,absHour,x,y}=q,ceiling=rules.strength??WIND_DEFAULTS.strength;
  if(ceiling<=0)return CALM;
  const patch=Math.max(1,rules.patchCells??WIND_DEFAULTS.patchCells),phase=phaseOf(seed),hours=weatherPeriodHours(weather);
  const forced=q.sky?skyWind(rules,q.sky):undefined,{a,b,u}=forced?{a:{index:0,sky:forced},b:{index:0,sky:forced},u:0}:easedSky(seed,absHour,rules,weather,season);
  // The direction swings slowly over the hours and bends a little from one corner of the map to the next.
  const angle=fbm(absHour*.07+phase*17,phase*5+1)*Math.PI*2+(fbm(x/patch+phase*9,y/patch-phase*3)-.5)*.8;
  // Gusts rise and fall in smooth passes: each stretch of sky keeps its own clock, and a change of sky
  // blends the two passes like the strength above, so nothing snaps.
  const wave=(side:{index:number;sky:Required<SkyWind>})=>{const v=valueNoise((absHour-side.index*hours)*side.sky.gustRate+phase*13.7+side.index*7.31,y/patch*.6+phase*3.1+side.index*2.17),w=clamp01((v-.42)/.42);return w*w*(3-2*w);};
  const gust=wave(a)*(1-u)+wave(b)*u;
  const strength=a.sky.strength+(b.sky.strength-a.sky.strength)*u,share=a.sky.gust+(b.sky.gust-a.sky.gust)*u;
  // Patches of stronger and calmer air drift across the map.
  const gain=.72+.55*fbm(x/patch*1.7+phase*5+absHour*.12,y/patch*1.7+absHour*.1);
  const speed=clamp01(strength*(1+gust*share*1.5)*gain*ceiling);
  return {x:Math.cos(angle),y:Math.sin(angle),speed,gust};
}
/** How a material or profile answers a wind sample: the push it takes (unit direction scaled by the
 *  share of the wind, never over 1.5), the lean of its top and the pace of its sway. */
export function windAnswer(rules:WindRules|undefined,material:string|undefined,sample:WindSample){
  const m=rules?.materials?.[material??'']??{},d=WIND_MATERIAL_DEFAULTS,gust=m.gust??d.gust,inertia=m.inertia??d.inertia;
  const amount=Math.min(1.5,sample.speed*(m.strength??d.strength)*(1+sample.gust*(gust-1)*(1-inertia*.65)));
  return {x:sample.x*amount,y:sample.y*amount,lean:amount*(m.amplitude??d.amplitude),sway:Math.max(.05,m.frequency??d.frequency)};
}
