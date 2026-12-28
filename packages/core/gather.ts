/** Gathering jobs: scenery taken one piece at a time, from a marked list or from around a spot.
 * Pure data and choices; the game turns each step into a normal order. */
import * as z from 'zod';
export const GATHER_RADIUS=12;
export const GATHER_KINDS=[
  {id:'coletar',label:'Coletar tudo',keep:'Continuar coletando',uses:['coletavel','recolher']},
  /** No open-ended cutting: a character must not fell a whole forest on its own. */
  {id:'cortar',label:'Cortar',keep:'',uses:['cortavel']},
  {id:'minerar',label:'Minerar',keep:'Continuar minerando',uses:['mineravel']}
] as const;
export type GatherKind=typeof GATHER_KINDS[number]['id'];
export const gatherKind=(interaction:string)=>GATHER_KINDS.find(k=>(k.uses as readonly string[]).includes(interaction));
const int=z.number().int();
export const gatherSchema=z.record(z.string(),z.strictObject({
  mapId:z.string(),kind:z.enum(['coletar','cortar','minerar']),
  /** Where it started; open-ended jobs never stray from here. */ x:int.min(0),y:int.min(0),
  /** A marked area: only these. Absent: whatever is around the start. */ list:z.array(z.string()).max(256).optional(),
  /** The order under way, and pieces that could not be taken. */ seq:int.min(0),target:z.string(),skip:z.array(z.string()).max(1000)
}));
export type GatherJobs=z.infer<typeof gatherSchema>;
export const around=(job:{x:number;y:number},at:{x:number;y:number})=>Math.max(Math.abs(at.x-job.x),Math.abs(at.y-job.y))<=GATHER_RADIUS;
