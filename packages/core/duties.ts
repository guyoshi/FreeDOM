/** The player's tasks for each resident: a short list done in order, one after the other.
 * Pure data; the game turns each step of the first task into a normal order. */
import * as z from 'zod';
/** Most tasks a resident can hold at once (the full queue). */
export const TASK_SLOTS=3;
/** Task-queue spaces of a project: everyone starts with `base` and earns more with the
 *  first finished building (the bench) and with a milestone. Absent: the full TASK_SLOTS from the start. */
export const taskSlotsSchema=z.strictObject({
  /** Spaces every resident starts with. Default 1. */
  base:z.number().int().min(1).max(9).optional(),
  /** Total spaces reached once a building of this id is finished. */
  buildings:z.array(z.strictObject({building:z.string().min(1).max(80),slots:z.number().int().min(1).max(9)})).max(20).optional(),
  /** Total spaces reached from this milestone on. */
  milestone:z.strictObject({from:z.number().int().min(1).max(30),slots:z.number().int().min(1).max(9)}).optional(),
  /** Continuous gathering around a spot opens once this building is finished. */
  continuous:z.strictObject({building:z.string().min(1).max(80)}).optional()});
export type TaskSlots=z.infer<typeof taskSlotsSchema>;
/** Spaces one resident has in its queue: the base, raised by a finished building and by a
 *  milestone, plus the individual ability bonus (Trabalhador nato). Testing (open) gives the
 *  full queue; a project without rules keeps the full queue from the start. */
export function residentTaskSlots(rules:TaskSlots|undefined,ctx:{done:ReadonlySet<string>;reached:number;soon?:(n:number)=>boolean;bonus?:number;open?:boolean}):number{
  const bonus=ctx.bonus??0;
  if(!rules||ctx.open)return TASK_SLOTS+bonus;
  let slots=rules.base??1;
  for(const b of rules.buildings??[])if(ctx.done.has(b.building))slots=Math.max(slots,b.slots);
  if(rules.milestone&&ctx.reached>=rules.milestone.from&&!ctx.soon?.(rules.milestone.from))slots=Math.max(slots,rules.milestone.slots);
  return Math.max(1,Math.min(TASK_SLOTS+5,slots))+bonus;
}
/** How many times one task may make the same recipe. */
export const MAX_BATCH=99;
const int=z.number().int(),cell=int.min(0);
export const taskSchema=z.strictObject({
  id:int.min(1),mapId:z.string(),
  /** gather: scenery taken piece by piece. steps: a list of things to use. */
  kind:z.enum(['gather','steps','fish','build','move']),
  /** The action it stands for, for its picture. */ action:z.string(),
  /** What a task of a single recipe makes. */ item:z.string().optional(),
  /** What it covers on the map. */ area:z.strictObject({x:int,y:int,w:int.min(1),h:int.min(1)}),
  gather:z.enum(['coletar','cortar','minerar']).optional(),
  /** The piece the player pointed at first: always reached, however far; the radius is for the rest. */
  first:z.string().optional(),
  /** What is left to do. Absent in an open-ended job: whatever is around the start. */
  list:z.array(z.strictObject({id:z.string(),action:z.string()})).optional(),
  at:z.strictObject({x:cell,y:cell}),site:z.string().optional(),
  total:int.min(0),
  /** The order under way and what it is on. */ seq:int.min(0),target:z.string(),
  /** Pieces of an open-ended job that could not be taken. */ skip:z.array(z.string()).max(1000),
  /** Taking a full bag to the warehouse before going on. */ storing:z.boolean().optional(),
  /** Nowhere to put what it carries: tries again from this beat. */ full:int.optional()
});
export type Task=z.infer<typeof taskSchema>;
/** The save accepts an expanded queue (Trabalhador nato and friends): the
 * runtime limit is per resident, the schema only keeps the file sane. */
export const tasksSchema=z.record(z.string(),z.array(taskSchema).max(TASK_SLOTS+5));
/** Who was let off to eat, rest or sleep; the tasks wait and go on afterwards. */
export const breaksSchema=z.record(z.string(),z.strictObject({/** Lasts until morning. */ night:z.boolean(),/** Set free by the player: lasts until told to go on. */ held:z.boolean().optional()}));
export type Tasks=z.infer<typeof tasksSchema>;
export type Breaks=z.infer<typeof breaksSchema>;
/** A task as the screens show it. `stuck` is why it is not going on. */
export type TaskView={id:number;action:string;item?:string;/** Pieces left; absent in an open-ended job. */ left?:number;progress:number;now:boolean;
  stuck?:'bag'|'food'|'sleep'|'missing';/** Let off to eat or rest. */ resting?:boolean;storing?:boolean;area:Task['area']};
