/** Progression instrumentation for playtests (P127): local only, nothing is sent anywhere.
 *  Pure core: the game feeds in what happened, with a stamp of game day/hour plus cumulative
 *  active time. Active time is simulation time actually played (ticks × TICK_MS): pausing does
 *  not count, a faster game speed accrues it faster, and it survives save/load through the
 *  optional `metrics` field of the save. It never changes gameplay: it only observes, and a
 *  save without it (or with a broken one) loads as before, marked `partial`. */
import * as z from 'zod';
const id=z.string().min(1).max(160),int=z.number().int().min(0).max(1_000_000_000);
export const metricsStampSchema=z.strictObject({
  /** Game day when it happened. */ day:int,
  /** Game hour (0–24) when it happened. */ hour:z.number().min(0).max(24),
  /** Cumulative active milliseconds played when it happened. */ activeMs:int});
export type MetricsStamp=z.infer<typeof metricsStampSchema>;
const stamps=z.record(id,metricsStampSchema).refine(r=>Object.keys(r).length<=4000,'too many metric stamps');
export const progressionMetricsSchema=z.strictObject({
  /** Cumulative active milliseconds played, across sessions. */ activeMs:int,
  /** True when instrumentation started mid-save (old save): earlier pacing is unknown, not zero. */
  partial:z.boolean().optional(),
  started:metricsStampSchema.optional(),
  milestones:z.record(z.string().regex(/^\d+$/),z.strictObject({
    /** First moment the goals were all met, even before the minimum day. */ goalsDone:metricsStampSchema.optional(),
    reached:metricsStampSchema.optional(),
    /** The milestone's minimum day, as authored when first observed. */ minDay:int.optional()
  })).refine(r=>Object.keys(r).length<=64,'too many milestones').optional(),
  achievements:stamps.optional(),discoveries:stamps.optional(),
  /** Namespaced unlock keys (`building:<id>`…) at the moment they were granted. */ unlocks:stamps.optional(),
  /** First find of each collection entry (`item:<id>`, `recipe:<id>`, `nature:…`). */ collection:stamps.optional(),
  residents:z.record(id,z.strictObject({
    /** Here from the start of a fresh game: not an arrival to measure gaps from. */ initial:z.boolean().optional(),
    arrived:metricsStampSchema.optional(),lastArrived:metricsStampSchema.optional(),
    arrivals:int.optional(),joined:metricsStampSchema.optional()
  })).refine(r=>Object.keys(r).length<=1000,'too many residents').optional(),
  /** Experience earned per activity kind, from the existing progress counter (`credit`). */
  xp:z.record(id,z.strictObject({xp:z.number().min(0),count:int,
    first:metricsStampSchema,last:metricsStampSchema}))
    .refine(r=>Object.keys(r).length<=1000,'too many activities').optional()});
export type ProgressionMetricsState=z.infer<typeof progressionMetricsSchema>;
export const newProgressionMetrics=():ProgressionMetricsState=>({activeMs:0});

const round2=(n:number)=>Math.round(n*100)/100;
type RelevantEvent={kind:string;id:string;stamp:MetricsStamp};

export class ProgressionMetrics{
  readonly state:ProgressionMetricsState;
  constructor(saved?:unknown){
    // Instrumentation must never keep a save from loading: a broken field starts over, partial.
    let parsed:ProgressionMetricsState|undefined;
    if(saved!==undefined){try{parsed=progressionMetricsSchema.parse(structuredClone(saved));}catch{parsed=undefined;}}
    this.state=parsed??newProgressionMetrics();
    if(saved!==undefined&&!parsed)this.state.partial=true;
  }
  get activeMs(){return this.state.activeMs;}
  /** One simulation tick of active play. */
  advanceTick(ms:number){this.state.activeMs+=Math.max(0,Math.round(ms));}
  stamp(day:number,hour:number):MetricsStamp{
    return {day:Math.max(0,Math.floor(day)),hour:round2(Math.min(24,Math.max(0,hour))),activeMs:this.state.activeMs};}
  /** First observation of this save. `initial` residents only count on a fresh game;
   *  on an old save (`partial`) who arrived when is unknown and stays unrecorded. */
  begin(at:MetricsStamp,initial:readonly string[]=[],partial=false){
    if(this.state.started)return;
    this.state.started=at;
    if(partial)this.state.partial=true;
    if(!partial&&initial.length){
      const residents=this.state.residents??={};
      for(const who of initial)residents[who]??={initial:true,arrived:at,joined:at};
    }
  }
  milestoneGoalsDone(n:number,minDay:number,at:MetricsStamp){
    const entry=(this.state.milestones??={})[String(n)]??={};
    entry.minDay??=minDay;
    entry.goalsDone??=at;
  }
  milestoneReached(n:number,minDay:number,at:MetricsStamp){
    const entry=(this.state.milestones??={})[String(n)]??={};
    entry.minDay??=minDay;
    entry.goalsDone??=at;
    entry.reached??=at;
  }
  /** First time only; answers whether this stamp was the one recorded. */
  earned(kind:'achievements'|'discoveries',entryId:string,at:MetricsStamp):boolean{
    const into=this.state[kind]??={};
    if(into[entryId])return false;
    into[entryId]=at;return true;
  }
  unlockGranted(key:string,at:MetricsStamp):boolean{
    const into=this.state.unlocks??={};
    if(into[key])return false;
    into[key]=at;return true;
  }
  collectionFound(key:string,at:MetricsStamp):boolean{
    const into=this.state.collection??={};
    if(into[key])return false;
    into[key]=at;return true;
  }
  residentArrived(who:string,at:MetricsStamp){
    const entry=(this.state.residents??={})[who]??={};
    entry.arrived??=at;entry.lastArrived=at;entry.arrivals=(entry.arrivals??0)+1;
  }
  residentJoined(who:string,at:MetricsStamp){
    const entry=(this.state.residents??={})[who]??={};
    entry.arrived??=at;entry.joined??=at;
  }
  xpGained(kind:string,xp:number,at:MetricsStamp){
    if(!(xp>0))return;
    const entry=(this.state.xp??={})[kind]??={xp:0,count:0,first:at,last:at};
    entry.xp=round2(entry.xp+xp);entry.count++;entry.last=at;
  }
  /** Relevant new-objective moments, oldest first: milestone reached, achievement, discovery,
   *  unlock granted, resident joined (initial residents excluded). Collection first finds are
   *  reported apart, so a common item does not hide a long stretch without a real objective. */
  private relevant():RelevantEvent[]{
    const s=this.state,out:RelevantEvent[]=[];
    for(const [n,m] of Object.entries(s.milestones??{}))
      if(m.reached&&Number(n)>1)out.push({kind:'milestone',id:n,stamp:m.reached});
    for(const [entryId,stamp] of Object.entries(s.achievements??{}))out.push({kind:'achievement',id:entryId,stamp});
    for(const [entryId,stamp] of Object.entries(s.discoveries??{}))out.push({kind:'discovery',id:entryId,stamp});
    for(const [key,stamp] of Object.entries(s.unlocks??{}))out.push({kind:'unlock',id:key,stamp});
    for(const [who,r] of Object.entries(s.residents??{}))
      if(r.joined&&!r.initial)out.push({kind:'resident',id:who,stamp:r.joined});
    return out.sort((a,b)=>a.stamp.activeMs-b.stamp.activeMs||a.stamp.day-b.stamp.day||a.stamp.hour-b.stamp.hour);
  }
  /** Compact playtest summary: aggregates and the bounded lists that matter, never the raw state. */
  summary(now:MetricsStamp,names:Record<string,string>={}){
    const s=this.state,events=this.relevant();
    const gaps:{from:string;to:string;ms:number}[]=[];
    let previous:RelevantEvent|undefined=s.started?{kind:'start',id:'start',stamp:s.started}:undefined;
    for(const event of events){
      if(previous)gaps.push({from:previous.kind+':'+previous.id,to:event.kind+':'+event.id,
        ms:Math.max(0,event.stamp.activeMs-previous.stamp.activeMs)});
      previous=event;
    }
    const sorted=gaps.map(g=>g.ms).sort((a,b)=>a-b);
    const longest=gaps.reduce<typeof gaps[number]|undefined>((best,g)=>!best||g.ms>best.ms?g:best,undefined);
    const last=events[events.length-1];
    const collection=Object.values(s.collection??{}).sort((a,b)=>a.activeMs-b.activeMs);
    let collectionLongest=0;
    for(let i=1;i<collection.length;i++)
      collectionLongest=Math.max(collectionLongest,collection[i].activeMs-collection[i-1].activeMs);
    const list=(record:Record<string,MetricsStamp>|undefined)=>
      Object.entries(record??{}).map(([entryId,stamp])=>({id:entryId,day:stamp.day,activeMs:stamp.activeMs}))
        .sort((a,b)=>a.activeMs-b.activeMs);
    let reachedBefore:MetricsStamp|undefined=s.started;
    const milestones=Object.entries(s.milestones??{})
      .map(([n,m])=>({n:Number(n),m})).sort((a,b)=>a.n-b.n).map(({n,m})=>{
        const minDay=m.minDay??0;
        const beforeMinDay=!!m.goalsDone&&minDay>0&&m.goalsDone.day<minDay;
        const entry={
          n,...(names[String(n)]?{name:names[String(n)]}:{}),...(minDay?{minDay}:{}),
          ...(m.goalsDone?{goalsDoneDay:m.goalsDone.day,goalsDoneActiveMs:m.goalsDone.activeMs}:{}),
          ...(m.reached?{reachedDay:m.reached.day,reachedActiveMs:m.reached.activeMs,
            activeMsToReach:m.reached.activeMs,
            ...(reachedBefore?{sincePreviousMs:Math.max(0,m.reached.activeMs-reachedBefore.activeMs)}:{})}:{}),
          goalsDoneBeforeMinDay:beforeMinDay,
          // Wait caused only by the calendar: goals were done, the day had not come yet.
          ...(beforeMinDay&&m.reached?{calendarWaitMs:Math.max(0,m.reached.activeMs-m.goalsDone!.activeMs),
            calendarWaitDays:round2(minDay-(m.goalsDone!.day+m.goalsDone!.hour/24))}:{}),
          ...(!m.reached&&beforeMinDay&&now.day<minDay?{waitingOnCalendar:true,
            calendarWaitSoFarMs:Math.max(0,now.activeMs-m.goalsDone!.activeMs)}:{})};
        if(m.reached)reachedBefore=m.reached;
        return entry;
      });
    return {
      partial:!!s.partial,
      activeMs:s.activeMs,activeMinutes:round2(s.activeMs/60000),
      started:s.started??null,now:{day:now.day,hour:now.hour},
      milestones,
      achievements:{count:Object.keys(s.achievements??{}).length,items:list(s.achievements)},
      discoveries:{count:Object.keys(s.discoveries??{}).length,items:list(s.discoveries)},
      unlocks:{count:Object.keys(s.unlocks??{}).length,items:list(s.unlocks)},
      collection:{count:collection.length,
        ...(collection.length?{lastActiveMs:collection[collection.length-1].activeMs}:{}),
        longestGapMs:collectionLongest},
      residents:Object.entries(s.residents??{}).map(([who,r])=>({id:who,
        ...(r.initial?{initial:true}:{}),
        ...(r.arrived?{arrivedDay:r.arrived.day,arrivedActiveMs:r.arrived.activeMs}:{}),
        ...(r.arrivals&&r.arrivals>1?{arrivals:r.arrivals}:{}),
        ...(r.joined&&!r.initial?{joinedDay:r.joined.day,joinedActiveMs:r.joined.activeMs,
          ...(r.arrived?{activeMsArrivalToJoin:Math.max(0,r.joined.activeMs-r.arrived.activeMs)}:{})}:{})}))
        .sort((a,b)=>(a.arrivedActiveMs??0)-(b.arrivedActiveMs??0)),
      relevant:{count:events.length,
        last:last?{kind:last.kind,id:last.id,day:last.stamp.day,activeMs:last.stamp.activeMs}:null,
        /** Active time with no new relevant objective, up to now. */
        sinceLastMs:Math.max(0,now.activeMs-(last?.stamp.activeMs??s.started?.activeMs??now.activeMs)),
        longestGapMs:longest?.ms??0,longestGap:longest??null,
        meanGapMs:sorted.length?Math.round(sorted.reduce((a,b)=>a+b,0)/sorted.length):0,
        medianGapMs:sorted.length?Math.round(sorted.length%2?sorted[(sorted.length-1)/2]
          :(sorted[sorted.length/2-1]+sorted[sorted.length/2])/2):0,
        recentGaps:gaps.slice(-10)},
      xpByActivity:Object.fromEntries(Object.entries(s.xp??{})
        .sort((a,b)=>b[1].xp-a[1].xp)
        .map(([kind,e])=>[kind,{xp:e.xp,count:e.count,firstDay:e.first.day,lastDay:e.last.day}]))};
  }
  toSave():ProgressionMetricsState{return structuredClone(this.state);}
}
export type ProgressionMetricsSummary=ReturnType<ProgressionMetrics['summary']>;
