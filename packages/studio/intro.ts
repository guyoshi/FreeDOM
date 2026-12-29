/** Opening scene of a new game: a small boat comes in from the sea, the newcomer steps ashore,
 *  the screen fades and they are already at the camp. Pure timeline: the view only draws it. */
type Point={x:number;y:number};
export type IntroPlan={from:Point;shore:Point;land:Point;walk:Point};
/* dim→black: fade out while the storm dies down. black→camp: held black and silent,
 * long enough for the storm transition (~3s) to reach zero. camp→clear: fade in, clear day. */
export const INTRO={sail:7000,step:7600,walk:9800,dim:10300,black:11800,camp:15200,clear:16600,end:19000};
const mix=(a:Point,b:Point,t:number)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
export function introFrame(plan:IntroPlan,ms:number){
  const camp=ms>=INTRO.camp,sailed=1-(1-clamp(ms/INTRO.sail))**2,ashore=clamp((ms-INTRO.step)/(INTRO.walk-INTRO.step));
  const bob=ms<INTRO.sail?Math.sin(ms/260)*.08:0;
  const boat={x:mix(plan.from,plan.shore,sailed).x,y:mix(plan.from,plan.shore,sailed).y+bob};
  // Seated in the middle of the boat until it touches the sand.
  const actor=ms<INTRO.step?boat:mix(plan.shore,plan.land,ashore);
  const black=ms<900?1-ms/900:camp?1-clamp((ms-INTRO.camp)/(INTRO.clear-INTRO.camp)):clamp((ms-INTRO.dim)/(INTRO.black-INTRO.dim));
  return {camp,done:ms>=INTRO.end,boat,actor,black,moving:ashore>0&&ashore<1,facing:(plan.land.y<plan.shore.y?'up':'down') as 'up'|'down'};
}
