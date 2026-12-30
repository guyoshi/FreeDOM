/** The player's tasks for each resident: a short list done in order, one after the other.
 * Pure data; the game turns each step of the first task into a normal order. */
import * as z from 'zod';
/** Tasks a resident can hold at once. */
export const TASK_SLOTS=3;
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
