/** Gathering jobs: scenery taken one piece at a time, from a marked list or from around a spot.
 * Pure data and choices; the game turns each step into a normal order. */
export const GATHER_RADIUS=6;
/** One around order takes at most this many targets, then stops on its own. */
export const GATHER_MAX=10;
export const GATHER_KINDS=[
  {id:'coletar',label:'Coletar tudo',keep:'Coletar ao redor',uses:['coletavel','recolher','recolher-pedra','recolher-madeira']},
  /** Around the spot only, within GATHER_RADIUS: never the whole forest on its own. */
  {id:'cortar',label:'Cortar',keep:'Cortar ao redor',uses:['cortavel']},
  {id:'minerar',label:'Minerar',keep:'Minerar ao redor',uses:['mineravel']}
] as const;
export type GatherKind=typeof GATHER_KINDS[number]['id'];
export const gatherKind=(interaction:string)=>GATHER_KINDS.find(k=>(k.uses as readonly string[]).includes(interaction));
export const around=(job:{x:number;y:number},at:{x:number;y:number})=>Math.max(Math.abs(at.x-job.x),Math.abs(at.y-job.y))<=GATHER_RADIUS;
