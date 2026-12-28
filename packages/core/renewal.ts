/** Raw material that comes back: removed scenery grows again after some days, and new pieces
 * turn up each day on chosen ground. Which ones, where and how often is project data. */
import * as z from 'zod';
import {Random} from './random.ts';
const ref=z.string().regex(/^[\w-]+:[\w-]+$/);
export const renewalSchema=z.strictObject({
  /** Scenery (pack:prop) that returns to its own spot `days` after being taken. */
  regrow:z.array(z.strictObject({props:z.array(ref).min(1).max(32),days:z.number().int().min(1).max(60)})).max(16).optional(),
  /** New pieces each day on cells of this ground material, never more than `max` lying around. */
  drops:z.array(z.strictObject({prop:ref,on:ref,perDay:z.number().int().min(1).max(64),max:z.number().int().min(1).max(256),
    /** Percent of mornings on which any turns up; 100 when left out. */ chance:z.number().int().min(1).max(100).optional()})).max(16).optional()
});
export type Renewal=z.infer<typeof renewalSchema>;
/** Same seed, same spots: a reloaded day is not a new roll. */
/** Whether an occasional drop happens today. Same seed, same answer. */
export const happens=(seed:string,chance=100)=>new Random(0,seed+':chance').nextUint32()%100<chance;
export function pickCells(seed:string,free:readonly number[],count:number):number[]{
  const stream=new Random(0,seed),pool=[...free],out:number[]=[];
  while(out.length<count&&pool.length){const i=stream.nextUint32()%pool.length;out.push(pool[i]);pool[i]=pool[pool.length-1];pool.pop();}
  return out;
}
