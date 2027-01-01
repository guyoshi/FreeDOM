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
      started:s.started??null,now:{day:now.day,hour:now.hour},nowActiveMs:now.activeMs,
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

/** Balance reading of one summary (P137 playtest aid): turns the compact numbers into the
 *  few places worth looking at, with the thresholds echoed so the reading is reproducible.
 *  It is descriptive, never a verdict: thresholds are reading aids, one save is one sample,
 *  and nothing here retunes a day, goal or reward by itself. Pure and read-only. */
export interface ProgressionBalanceOptions{
  /** Minutes without a new relevant objective that count as a drought. Default 30. */
  droughtMinutes?:number;
  /** Share of a milestone segment spent only waiting for the calendar. Default 0.5. */
  calendarShare?:number;
  /** Share of all experience from a single activity. Default 0.7. */
  xpShare?:number;
  /** Active minutes below which the sample is too short to conclude from. Default 20. */
  shortSessionMinutes?:number}
export interface ProgressionBalanceFlag{kind:string;level:'info'|'attention';
  [key:string]:string|number|boolean|null}
interface BalanceSummaryInput{
  partial:boolean;activeMs:number;activeMinutes:number;nowActiveMs?:number;
  milestones:readonly {n:number;name?:string;minDay?:number;goalsDoneDay?:number;
    waitingOnCalendar?:boolean;calendarWaitSoFarMs?:number;calendarWaitMs?:number;
    sincePreviousMs?:number;activeMsToReach?:number;reachedDay?:number}[];
  collection:{count:number;lastActiveMs?:number;longestGapMs:number};
  residents:readonly {id:string;initial?:boolean;arrivedActiveMs?:number;joinedDay?:number;
    activeMsArrivalToJoin?:number}[];
  relevant:{count:number;sinceLastMs:number;longestGapMs:number;medianGapMs:number;
    longestGap:{from:string;to:string;ms:number}|null;
    last:{kind:string;id:string}|null};
  xpByActivity:Record<string,{xp:number;count:number}>}
const minutes=(ms:number)=>round2(ms/60000);
export function progressionBalanceReport(summary:BalanceSummaryInput,options:ProgressionBalanceOptions={}){
  const droughtMinutes=options.droughtMinutes??30,calendarShare=options.calendarShare??0.5,
    xpShare=options.xpShare??0.7,shortSessionMinutes=options.shortSessionMinutes??20;
  const droughtMs=droughtMinutes*60000,flags:ProgressionBalanceFlag[]=[];
  const nowMs=Math.max(summary.nowActiveMs??0,summary.activeMs);
  if(summary.partial)flags.push({kind:'partial-history',level:'info',
    detail:'instrumentation started mid-save; earlier pacing is unknown, not zero'});
  if(minutes(nowMs)<shortSessionMinutes)flags.push({kind:'short-sample',level:'info',
    activeMinutes:minutes(nowMs),shortSessionMinutes,
    detail:'too short to conclude; keep playing before retuning anything'});
  for(const m of summary.milestones){
    if(m.waitingOnCalendar)flags.push({kind:'waiting-on-calendar',level:'attention',
      milestone:m.n,...(m.name?{name:m.name}:{}),...(m.minDay?{minDay:m.minDay}:{}),
      ...(m.goalsDoneDay!==undefined?{goalsDoneDay:m.goalsDoneDay}:{}),
      waitMinutes:minutes(m.calendarWaitSoFarMs??0),
      detail:'goals are done and only the calendar day is missing'});
    const segment=m.sincePreviousMs??m.activeMsToReach;
    if(m.calendarWaitMs!==undefined&&segment&&segment>0&&m.calendarWaitMs/segment>=calendarShare)
      flags.push({kind:'calendar-dominated',level:'attention',milestone:m.n,
        ...(m.name?{name:m.name}:{}),calendarWaitMinutes:minutes(m.calendarWaitMs),
        segmentMinutes:minutes(segment),share:round2(m.calendarWaitMs/segment),
        detail:'most of this milestone segment was waiting for the day, not playing goals'});
  }
  const segments=summary.milestones.filter(m=>m.sincePreviousMs!==undefined&&m.n>1)
    .map(m=>({n:m.n,name:m.name,ms:m.sincePreviousMs!})).sort((a,b)=>a.ms-b.ms);
  if(segments.length>=3){
    const median=segments.length%2?segments[(segments.length-1)/2].ms
      :(segments[segments.length/2-1].ms+segments[segments.length/2].ms)/2;
    for(const s of segments)if(median>0&&s.ms>=2*median&&s.ms>=droughtMs/2)
      flags.push({kind:'slow-milestone-segment',level:'attention',milestone:s.n,
        ...(s.name?{name:s.name}:{}),segmentMinutes:minutes(s.ms),
        medianSegmentMinutes:minutes(median),timesMedian:round2(s.ms/median),
        detail:'this milestone took far longer than the typical segment'});
  }
  const rel=summary.relevant;
  if(rel.sinceLastMs>=droughtMs&&(rel.medianGapMs===0||rel.sinceLastMs>=2*rel.medianGapMs))
    flags.push({kind:'drought-now',level:'attention',sinceLastMinutes:minutes(rel.sinceLastMs),
      medianGapMinutes:minutes(rel.medianGapMs),
      last:rel.last?rel.last.kind+':'+rel.last.id:null,
      detail:'no new relevant objective for a long stretch up to now'});
  if(rel.longestGap&&rel.longestGapMs>=droughtMs&&rel.longestGapMs>rel.sinceLastMs
      &&(rel.medianGapMs===0||rel.longestGapMs>=2*rel.medianGapMs))
    flags.push({kind:'longest-gap',level:'attention',from:rel.longestGap.from,to:rel.longestGap.to,
      gapMinutes:minutes(rel.longestGapMs),medianGapMinutes:minutes(rel.medianGapMs),
      detail:'longest past stretch without a new relevant objective'});
  if(summary.collection.count>0&&summary.collection.lastActiveMs!==undefined
      &&nowMs-summary.collection.lastActiveMs>=droughtMs)
    flags.push({kind:'collection-stall',level:'info',collectionCount:summary.collection.count,
      sinceLastFindMinutes:minutes(nowMs-summary.collection.lastActiveMs),
      detail:'no first find in the collection for a long stretch'});
  for(const r of summary.residents){
    if(r.activeMsArrivalToJoin!==undefined&&r.activeMsArrivalToJoin>=droughtMs)
      flags.push({kind:'resident-slow-join',level:'info',resident:r.id,
        arrivalToJoinMinutes:minutes(r.activeMsArrivalToJoin),
        detail:'long active time between arriving and staying'});
    else if(!r.initial&&r.arrivedActiveMs!==undefined&&r.joinedDay===undefined
        &&nowMs-r.arrivedActiveMs>=droughtMs)
      flags.push({kind:'resident-waiting',level:'info',resident:r.id,
        waitingMinutes:minutes(nowMs-r.arrivedActiveMs),
        detail:'arrived a long time ago and has not stayed yet'});
  }
  const xp=Object.entries(summary.xpByActivity).sort((a,b)=>b[1].xp-a[1].xp);
  const totalXp=xp.reduce((sum,[,e])=>sum+e.xp,0);
  if(xp.length>=2&&totalXp>0&&xp[0][1].xp/totalXp>=xpShare)
    flags.push({kind:'xp-concentration',level:'info',activity:xp[0][0],
      share:round2(xp[0][1].xp/totalXp),totalXp:round2(totalXp),
      detail:'most experience comes from one activity'});
  return {activeMinutes:minutes(nowMs),partial:summary.partial,
    relevantCount:rel.count,
    milestonesReached:summary.milestones.filter(m=>m.reachedDay!==undefined).length,
    thresholds:{droughtMinutes,calendarShare,xpShare,shortSessionMinutes},
    flags,
    note:'one-save reading aid with explicit thresholds; do not retune from a single session'};
}
export type ProgressionBalanceReport=ReturnType<typeof progressionBalanceReport>;
