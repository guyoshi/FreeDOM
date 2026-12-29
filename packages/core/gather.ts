/** Gathering jobs: scenery taken one piece at a time, from a marked list or from around a spot.
 * Pure data and choices; the game turns each step into a normal order. */
export const GATHER_RADIUS=12;
export const GATHER_KINDS=[
  {id:'coletar',label:'Coletar tudo',keep:'Continuar coletando',uses:['coletavel','recolher']},
  /** No open-ended cutting: a character must not fell a whole forest on its own. */
  {id:'cortar',label:'Cortar',keep:'',uses:['cortavel']},
  {id:'minerar',label:'Minerar',keep:'Continuar minerando',uses:['mineravel']}
] as const;
export type GatherKind=typeof GATHER_KINDS[number]['id'];
export const gatherKind=(interaction:string)=>GATHER_KINDS.find(k=>(k.uses as readonly string[]).includes(interaction));
export const around=(job:{x:number;y:number},at:{x:number;y:number})=>Math.max(Math.abs(at.x-job.x),Math.abs(at.y-job.y))<=GATHER_RADIUS;
