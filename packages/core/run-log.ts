/** Structured play-session log for AI/gameplay review. Pure core: no DOM/storage. */
export type RunActor='player'|'resident'|'world';
export type RunEntry={
  seq:number;runId:string;day:number;hour:number;clock:string;tick:number;
  actor:RunActor;who?:string;name?:string;kind:string;label?:string;
  mapId?:string;x?:number;y?:number;data?:Record<string,unknown>;
};
export type RunSummary={
  runId:string;projectId:string;startedDay:number;startedClock:string;entries:number;dropped:number;
  byKind:Record<string,number>;byWho:Record<string,number>;activities:Record<string,Record<string,number>>;
};
const clockOf=(hour:number)=>{const h=Math.floor(hour)%24,m=Math.floor((hour%1)*60);return String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');};
const clean=(v:unknown,depth=0):unknown=>{
  if(v===null||typeof v==='number'||typeof v==='boolean')return v;
  if(typeof v==='string')return v.slice(0,240);
  if(Array.isArray(v))return depth>2?[]:v.slice(0,20).map(x=>clean(x,depth+1));
  if(v&&typeof v==='object'){
    if(depth>2)return {};
    const out:Record<string,unknown>={};
    for(const [k,val] of Object.entries(v as Record<string,unknown>).slice(0,30)){
      if(/image|src|data:|password|token|secret/i.test(k))continue;
      out[k]=clean(val,depth+1);
    }
    return out;
  }
  return undefined;
};
export class RunLog{
  readonly runId:string;private seq=0;private list:RunEntry[]=[];private dropped=0;
  private lastActivity=new Map<string,string>();
  private projectId:string;private cap:number;
  constructor(projectId:string,cap=20000,now=new Date()){
    this.projectId=projectId;this.cap=cap;
    this.runId=projectId+'-'+now.toISOString().replace(/[:.]/g,'-');
  }
  record(e:Omit<RunEntry,'seq'|'runId'|'clock'>&{data?:Record<string,unknown>}):RunEntry{
    const entry:RunEntry={...e,seq:++this.seq,runId:this.runId,clock:clockOf(e.hour),
      ...(e.data?{data:clean(e.data) as Record<string,unknown>}:{})};
    this.list.push(entry);
    if(this.list.length>this.cap){const cut=this.list.length-this.cap;this.list.splice(0,cut);this.dropped+=cut;}
    return entry;
  }
  /** Only changes are logged, so a resident standing still costs nothing. */
  activity(e:Omit<RunEntry,'seq'|'runId'|'clock'|'kind'>&{label:string}):boolean{
    const key=(e.who??'')+'|'+e.label+'|'+(e.mapId??'');
    if(this.lastActivity.get(e.who??'')===key)return false;
    this.lastActivity.set(e.who??'',key);
    this.record({...e,kind:'resident.activity'});
    return true;
  }
  entries():readonly RunEntry[]{return this.list;}
  summary():RunSummary{
    const byKind:Record<string,number>={},byWho:Record<string,number>={},activities:Record<string,Record<string,number>>={};
    for(const e of this.list){
      byKind[e.kind]=(byKind[e.kind]??0)+1;
      const who=e.name??e.who??e.actor;byWho[who]=(byWho[who]??0)+1;
      if(e.kind==='resident.activity'&&e.label){(activities[who]??={})[e.label]=((activities[who]??{})[e.label]??0)+1;}
    }
    const first=this.list[0];
    return {runId:this.runId,projectId:this.projectId,startedDay:first?.day??1,startedClock:first?.clock??'00:00',
      entries:this.list.length,dropped:this.dropped,byKind,byWho,activities};
  }
  /** One JSON object per line: easy for an AI or a script to read/filter. */
  toJSONL():string{return this.list.map(e=>JSON.stringify(e)).join('\n')+(this.list.length?'\n':'');}
  toJSON():{summary:RunSummary;entries:readonly RunEntry[]}{return {summary:this.summary(),entries:this.list};}
  fileName(ext:'jsonl'|'json'='jsonl'){return 'freedom-run-'+this.runId+'.'+ext;}
}
export {clockOf as runClock};
