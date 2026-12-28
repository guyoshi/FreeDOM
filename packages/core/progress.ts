/** Hidden experience: what has been done adds up to one level. Pure data; the player never sees
 * the bar, only what a level brings. All numbers come from the project's settings. */
import * as z from 'zod';
const int=z.number().int();
export const progressSchema=z.strictObject({
  /** Total experience needed for level 1, 2, 3… */
  levels:z.array(int.min(1)).min(1).max(100),
  /** How many repeats are worth their full value; after that, a quarter. */
  full:int.min(0).max(10000),
  /** By kind of work (an interaction, "pescar", "plantar", "construir"): the first time of each
   * thing and every time after. */
  actions:z.record(z.string(),z.strictObject({first:int.min(0),each:z.number().min(0)}))
});
export type ProgressRules=z.infer<typeof progressSchema>;
export const progressSaveSchema=z.strictObject({xp:z.number().min(0),done:z.record(z.string(),int.min(0))});
export type Progress=z.infer<typeof progressSaveSchema>;
export const levelOf=(rules:ProgressRules,xp:number)=>rules.levels.filter(need=>xp>=need).length;
/** Counts one finished piece of work. `what` tells first times apart (a species, a building).
 * Answers the experience gained. */
export function gain(rules:ProgressRules,state:Progress,kind:string,what=''):number{
  const value=rules.actions[kind];if(!value)return 0;
  const key=what?kind+':'+what:kind,before=state.done[key]??0;
  const xp=!before?value.first:before<=rules.full?value.each:value.each/4;
  state.done[key]=before+1;state.xp+=xp;return xp;
}
