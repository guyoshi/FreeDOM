/** What moves the mood besides hunger, tiredness, gifts and the cold. It never touches trust.
 * Counters live in the resident's `states`, so they survive saving. Pure rules; hours are game hours. */
export const CONTENT=750,UPSET=400;
/** The bad causes together never take more than this (the cold is apart). */
const BAD_CAP=200;
export type Cause='bed'|'rain'|'overwork'|'talent'|'fire'|'lonely'|'sad'|'heat'|'decor'|'statue'|'market'|'litter'|'path';
export type MoodEvent={cause:Cause;kind:'warn'|'start'|'end'};
export type MoodInput={day:number;hour:number;asleep:boolean;free:boolean;
  /** Working on the trade it is best at. */ talent:boolean;
  /** Working out in the rain. */ wet:boolean;storm:boolean;
  /** Under a roof or by a fire: dries off. */ sheltered:boolean;/** In a heat wave under the sun; `heat` is this one's feeling about it. */ heatSun?:boolean;heat?:number;
  /** Spending a free evening by the fire. */ byFire:boolean;
  /** What rain does to this one; negative is dislike. */ rain:number;
  /** Days without a talk, for someone who has no friend yet. */ alone?:number;
  /** A gift of peace was turned down. */ sad?:boolean;
  /** The resident's own home: something to their taste or a well-decorated room (positive only). */ decor?:number;
  /** A statue of the square nearby: positive only. */ statue?:number;
  /** A stocked market to stroll to, or a visit today: positive only, never a lack. */ market?:number;
  /** Rubbish left on the ground nearby: negative only. */ litter?:number;
  /** A paved path leading from the door of its own house: positive only, never a lack. */ path?:number};
export type Mood={shift:number;causes:Cause[];events:MoodEvent[]};
/** The mood change a night on a bed of this comfort leaves until noon. */
export const bedShift=(comfort:number)=>comfort<=-100?-50:comfort<=0?0:comfort>=100?100:50;
export function stepMood(s:Record<string,string>,i:MoodInput):Mood{
  const num=(k:string)=>Number(s[k]??0),set=(k:string,v:number)=>{s[k]=String(Math.round(v*1000)/1000);};
  const events:MoodEvent[]=[],was=new Set((s.m_on??'').split(',').filter(Boolean));
  const dt=s.m_h===undefined?0:Math.min(1,(i.hour-num('m_h')+24)%24);set('m_h',i.hour);
  if(s.m_day===undefined){set('m_day',i.day);}
  else if(num('m_day')!==i.day){
    // A day with under an hour to itself counts as one of only work.
    set('m_streak',num('m_free')<1?num('m_streak')+1:0);set('m_day',i.day);set('m_free',0);set('m_wet',0);
    if(num('m_streak')===2)events.push({cause:'overwork',kind:'warn'});
  }
  if(i.free&&!i.asleep){set('m_free',num('m_free')+dt);if(num('m_free')>=6)set('m_streak',0);}
  if(i.sheltered)set('m_wet',0);
  else if(i.wet){const before=num('m_wet');set('m_wet',before+dt);if(i.rain<0&&before<.5&&before+dt>=.5)events.push({cause:'rain',kind:'warn'});}
  if(i.byFire)set('m_fire',i.day);
  const values:[Cause,number][]=[
    ['bed',i.hour<12&&!i.asleep?num('m_bed'):0],
    ['decor',i.decor??0],
    ['statue',i.statue??0],
    ['market',Math.max(0,i.market??0)],
    ['path',Math.max(0,i.path??0)],
    ['rain',num('m_wet')>1?(i.storm&&i.rain<0?i.rain*2:i.rain):0],
    ['heat',i.heatSun?(i.heat??-25):0],
    ['overwork',-Math.min(100,Math.max(0,num('m_streak')-2)*50)],
    ['talent',i.talent?50:0],
    ['fire',s.m_fire!==undefined&&i.day-num('m_fire')<=1?50:0],
    ['sad',i.sad?-150:0],
    ['litter',i.litter??0],
    ['lonely',-Math.min(100,Math.max(0,(i.alone??0)-2)*50)]];
  let good=0,bad=0;const causes:Cause[]=[];
  for(const [cause,v] of values){
    if(!v){if(was.has(cause))events.push({cause,kind:'end'});continue;}
    if(v>0)good+=v;else bad-=v;
    causes.push(cause);if(!was.has(cause))events.push({cause,kind:'start'});
  }
  s.m_on=causes.join(',');
  return {shift:good-Math.min(BAD_CAP,bad),causes,events};
}
