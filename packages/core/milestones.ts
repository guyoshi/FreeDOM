/** Story milestones: each one asks for a few things done and, once reached, unlocks buildings, shop offers and
 *  things on the map. Pure data and rules (`settings.milestones`); the game feeds in what happened. */
import * as z from 'zod';
const id=z.string().min(1).max(80),text=z.string().min(1).max(160),int=z.number().int().min(0).max(1_000_000);
export const goalSchema=z.strictObject({label:text,
  /** What is counted: things built, people, items kept, things placed on the ground, a tally, houses at a level or kinds caught. */
  kind:z.enum(['built','residents','stock','placed','tally','houses','species','dishes']),
  count:int.min(1),/** Building for `built`, level for `houses`, tally name for `tally`. */ of:id.optional(),
  /** Items counted together, for `stock` and `placed`. */ items:z.array(id).min(1).max(1000).optional(),
  /** Picture of the goal in a balloon, an emoji the game draws with its own art (daily.emotes). */
  icon:z.string().min(1).max(8).optional()});
export type Goal=z.infer<typeof goalSchema>;
export const milestonesSchema=z.strictObject({
  /** Testing: everything is available whatever was reached. The player may switch it in the game. */ open:z.boolean().optional(),
  list:z.array(z.strictObject({name:text,
    /** Picture of the milestone, an emoji the game draws with its own art (daily.emotes). */ icon:z.string().min(1).max(8).optional(),
    /** Optional project-media artwork, relative to media/. Emoji remains a fallback. */
    image:z.string().max(240).regex(/^(?:[\w-]+\/)*[\w-]+\.(?:svg|png|webp)$/i).optional(),
    /** Not before this day of the game. */ day:int.optional(),required:z.array(goalSchema).max(8).optional(),
    optional:z.array(goalSchema).max(8).optional(),/** How many of the optional ones are enough. */ choose:int.optional(),
    /** Shown, but it cannot be reached yet. */ soon:z.boolean().optional(),
    /** Items handed to the player once, when this milestone is reached. */
    grants:z.record(id,int).optional()})).min(1).max(30),
  /** The milestone (1 is the first) from which each thing is available; what is left out is always there. */
  buildings:z.record(id,int).optional(),offers:z.record(id,int).optional(),house:z.record(id,int).optional(),
  nature:z.strictObject({hives:int.optional(),anthills:int.optional()}).optional(),
  /** Offers only sold at some moments: in these seasons, by day or night, or in the rain. */
  when:z.record(id,z.strictObject({seasons:z.array(id).max(12).optional(),night:z.boolean().optional(),rain:z.boolean().optional(),fromDay:int.optional(),hours:z.tuple([z.number().min(0).lt(24),z.number().min(0).max(24)]).optional()})).optional()
});
export type Milestones=z.infer<typeof milestonesSchema>;
export const milestoneStateSchema=z.strictObject({reached:int.min(1),open:z.boolean().optional(),
  tally:z.record(id,int),dishes:z.array(id).max(1000),/** Reached and not shown to the player yet. */ news:int.optional(),
  /** Highest milestone whose grants were already handed over. */ granted:int.optional(),
  /** Day each milestone was reached (Jornada timeline); absent in old saves. */ reachedDay:z.record(z.string(),int).optional()});
export type MilestoneState=z.infer<typeof milestoneStateSchema>;
export const newMilestones=():MilestoneState=>({reached:1,tally:{},dishes:[]});
export const everythingOpen=(rules:Milestones|undefined,state:MilestoneState)=>!rules||(state.open??rules.open??false);
/** Whether something that starts at this milestone is available. */
export const available=(rules:Milestones|undefined,state:MilestoneState,from:number|undefined)=>everythingOpen(rules,state)||!from||state.reached>=from;
export type Moment={season?:string;night:boolean;rain:boolean;day?:number;hour?:number};
export function onSale(rules:Milestones|undefined,state:MilestoneState,item:string,now:Moment):boolean{
  if(!rules||everythingOpen(rules,state))return true;
  if(!available(rules,state,rules.offers?.[item]))return false;
  const when=rules.when?.[item];if(!when)return true;
  if(when.fromDay!==undefined&&(now.day??1)<when.fromDay)return false;
  if(when.hours){const [from,to]=when.hours,h=now.hour??12;if(!(from<=to?h>=from&&h<to:h>=from||h<to))return false;}
  // Rain is one more chance for a seasonal thing, not one more condition.
  if(when.rain&&now.rain)return true;
  if(when.seasons&&!(now.season&&when.seasons.includes(now.season)))return false;
  if(when.night!==undefined&&when.night!==now.night)return false;
  return !when.rain||!!when.seasons;
}
/** Moves on while the next milestone is done; returns the names newly reached. */
export function advance(rules:Milestones,state:MilestoneState,measure:(g:Goal)=>number,day:number):string[]{
  const names:string[]=[],done=(g:Goal)=>measure(g)>=g.count;
  for(let next=rules.list[state.reached];next&&!next.soon;next=rules.list[state.reached]){
    const optional=next.optional??[],need=Math.min(next.choose??optional.length,optional.length);
    if(day<(next.day??0)||!(next.required??[]).every(done)||optional.filter(done).length<need)break;
    state.reached++;names.push(next.name);
  }
  return names;
}
/** What the milestones screen shows. */
export type MilestoneUnlock={kind:'buildings'|'offers'|'house'|'shelf'|'nature'|'grants'|'tasks';label:string;items:string[]};
export type MilestonesView={news?:{name:string;unlocked:string[];unlocks:MilestoneUnlock[]};reached:number;open:boolean;day:number;
  list:{name:string;icon?:string;image?:string;day:number;soon:boolean;done:boolean;secret?:boolean;choose?:number;
    goals:{label:string;icon?:string;have:number;count:number;required:boolean}[];
    unlocks:MilestoneUnlock[]}[]};
