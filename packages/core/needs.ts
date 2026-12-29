/** Hunger, tiredness, mood and trust. Pure rules; the simulation applies them when a project sets `rules.needs`. */
type Attributes=Record<string,number>;
/** Below this share of the bar a character warns and slows down. */
export const LOW=.25;
/** With this much food left a character goes after a meal by itself, before the warning shows. */
export const PECKISH=.4;
/** Rest ends at this share; an exhausted character takes orders again above LOW. */
export const RESTED=.9;
export const TRUST_START=200,SCALE=1000;
/** Spreads a rate below one point per turn evenly over the turns (rate 0.5 = every other one). */
export const spend=(tick:number,rate:number)=>Math.floor((tick+1)*rate)-Math.floor(tick*rate);
const clamp=(n:number)=>Math.max(0,Math.min(SCALE,Math.round(n)));
export const trustOf=(a:Attributes)=>a.trust??TRUST_START;
export const addTrust=(a:Attributes,n:number)=>{a.trust=clamp(trustOf(a)+n);};
/** 'cheer' (gifts, food) and 'upset' (pushed too far) are passing feelings that fade with time. */
export const addFeeling=(a:Attributes,name:'cheer'|'upset',n:number)=>{a[name]=clamp((a[name]??0)+n);};
/** Mood from 0 to 1000: what happens to the character, on top of how much it trusts the player. */
/** What a night in the cold takes from the mood; it never touches trust. */
export const COLD=200;
export function moodOf(a:Attributes,energy:number,food:number):number{
  const lack=(share:number)=>share<LOW?(LOW-share)/LOW:0;
  return clamp(650+(trustOf(a)-TRUST_START)*.15+(a.cheer??0)-(a.upset??0)-lack(energy)*250-lack(food)*350);
}
