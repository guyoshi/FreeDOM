/** One stroke of a tool: raised slowly, brought down fast, held a moment on the target. The tool, the
 *  body of whoever holds it and the bits that fly all follow this same beat (the sound's: 600 ms). */
export const STROKE_MS=600,IMPACT=.62;
const mix=(a:number,b:number,q:number)=>a+(b-a)*q;
export function swing(now:number){
  const p=(now%STROKE_MS)/STROKE_MS;
  /** Where the head points, in degrees, facing right: -90 is straight up. */
  const aim=p<.45?mix(-5,-120,Math.sin(p/.45*Math.PI/2)):p<IMPACT?mix(-120,30,((p-.45)/(IMPACT-.45))**2):p<.8?30:mix(30,-5,(p-.8)/.2);
  /** How hard the body is squashed by the blow, 0 to 1. */
  const squash=p>=IMPACT&&p<.9?Math.sin((p-IMPACT)/(.9-IMPACT)*Math.PI):0;
  /** Body tilt in degrees, towards the target when positive. */
  const lean=p<.45?-7*Math.sin(p/.45*Math.PI/2):p<IMPACT?mix(-7,11,(p-.45)/(IMPACT-.45)):mix(11,0,(p-IMPACT)/(1-IMPACT));
  return {aim,squash,lean};
}
