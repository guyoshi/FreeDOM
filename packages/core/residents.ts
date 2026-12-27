/** Global NPCs: one identity in the whole game, placed on a map by the hour of day.
 * Map entities stay local (extras). Data and pure functions only. */
import * as z from 'zod';
import {behaviorSchema} from './behavior-schema.ts';
import {pagesSchema} from './pages.ts';
import {speedSchema} from './characters.ts';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/),int=z.number().int();
/** From `hour` on, the resident belongs to this cell of this map, until the next slot. */
export const slotSchema=z.strictObject({hour:z.number().min(0).lt(24),mapId:id,x:int.min(0),y:int.min(0),behavior:behaviorSchema.optional()});
export const residentSchema=z.strictObject({id,name:z.string().min(1),model:id.optional(),speed:speedSchema.optional(),eventId:id.optional(),pages:pagesSchema.optional(),schedule:z.array(slotSchema).min(1).max(24)});
/** Time of day used by schedules while no day/night cycle is running. */
export const routineSchema=z.strictObject({startHour:z.number().min(0).lt(24),dayLengthMs:int.min(1000)});
export type Slot=z.infer<typeof slotSchema>;
export type Resident=z.infer<typeof residentSchema>;
export const defaultRoutine={startHour:8,dayLengthMs:24*60000};
/** The last slot that has started; before the first one, yesterday's last still holds. */
export function activeSlot(r:Resident,hour:number):Slot{
  const sorted=[...r.schedule].sort((a,b)=>a.hour-b.hour);
  return sorted.filter(s=>s.hour<=hour).at(-1)??sorted.at(-1)!;
}
/** The resident as a map entity standing at `at`. */
export function residentEntity(r:Resident,slot:Slot,at:{x:number;y:number}=slot){
  const {schedule:_,...who}=r;
  return {...structuredClone(who),x:at.x,y:at.y,...(slot.behavior?{behavior:slot.behavior}:{})};
}
