/** Modo DEV: session-only overrides and helpers. Nothing here is written
 * into a game save: the on/off switch lives in player prefs, overrides live
 * in memory, and the pre-DEV snapshot lives in the host session. Pure data
 * and arithmetic, so every rule is testable without a screen. */
import type {Sky} from './weather.ts';

/** One expiry for every override: `expiresAbsHour` is day*24+hour on the
 * game clock; absent means "until cleared by hand". Setting any override
 * with a duration re-arms the single expiry for all of them. */
export type DevOverrides={
  sky?:Sky;
  /** Season in force instead of the calendar's (`settings.calendar.seasons[].id`): weather, heat and
   *  market follow it. Used by the test scene and by the DEV panel. */
  season?:string;
  heat?:boolean;
  /** Wind strength multiplier, 0 (calm) to 2 (double). */
  wind?:number;
  /** Tide level, 0 low to 1 high. */
  tide?:number;
  /** Full moon on/off. */
  moon?:boolean;
  rainbow?:boolean;
  meteors?:boolean;
  /** Fog lifted only on screen: the real fog state is untouched. */
  fogPreview?:boolean;
  expiresAbsHour?:number;
};
export const absHour=(day:number,hour:number)=>day*24+hour;
export const overridesActive=(over:DevOverrides,day:number,hour:number)=>
  over.expiresAbsHour===undefined||absHour(day,hour)<over.expiresAbsHour;
/** The overrides in force now; an expired set reads as no override at all. */
export const liveOverrides=(over:DevOverrides,day:number,hour:number):DevOverrides=>
  overridesActive(over,day,hour)?over:{};
/** Merge a patch; `durationHours` (when given) re-arms the single expiry,
 * `null` clears it (no expiry), undefined keeps the current one. A patch
 * value of undefined removes that override. */
export function patchOverrides(over:DevOverrides,patch:Partial<DevOverrides>,
    nowAbsHour:number,durationHours?:number|null):DevOverrides{
  const next:DevOverrides={...over,...patch};
  for(const key of Object.keys(next) as (keyof DevOverrides)[])
    if(next[key]===undefined)delete next[key];
  if(durationHours===null)delete next.expiresAbsHour;
  else if(durationHours!==undefined)next.expiresAbsHour=nowAbsHour+Math.max(0,durationHours);
  return next;
}
/** Hours left on the single expiry; undefined when there is none. */
export const overrideHoursLeft=(over:DevOverrides,day:number,hour:number)=>
  over.expiresAbsHour===undefined?undefined:Math.max(0,over.expiresAbsHour-absHour(day,hour));

/** Autosave in DEV is paused by default; the host's "permitir" switch is
 * the only way back on while DEV is enabled. */
export const autosaveAllowed=(devEnabled:boolean,allowInDev:boolean)=>
  !devEnabled||allowInDev;

/** Clock presets of the Tempo tab, in game hours. */
export const TIME_PRESETS=[
  {id:'amanhecer',label:'Amanhecer',hour:6},
  {id:'meio-dia',label:'Meio-dia',hour:12},
  {id:'entardecer',label:'Entardecer',hour:17.5},
  {id:'por-do-sol',label:'Pôr do sol',hour:19},
  {id:'meia-noite',label:'Meia-noite',hour:0},
] as const;
/** Simulation ticks that cover `hours` of game time at this day length. */
export const ticksForHours=(hours:number,dayLengthMs:number,tickMs:number)=>
  Math.max(1,Math.round(hours/24*dayLengthMs/tickMs));

const clampMoney=(n:number)=>Math.max(0,Math.min(999999,Math.trunc(n)||0));
/** DEV economy: set or add a currency, always inside the save's range. */
export function devMoney(money:Record<string,number>,currency:string,
    mode:'set'|'add',value:number):number{
  const next=clampMoney(mode==='set'?value:(money[currency]??0)+value);
  money[currency]=next;return next;
}
/** DEV economy: put items in a container (or take them out, never below 0). */
export function devItems(counts:Record<string,number>,item:string,delta:number):number{
  const next=Math.max(0,Math.min(999999,(counts[item]??0)+Math.trunc(delta||0)));
  if(next)counts[item]=next;else delete counts[item];
  return next;
}

/** A short ring of DEV actions and errors for the Diagnóstico tab. */
export class DevLog{
  private lines:string[]=[];
  private limit:number;
  constructor(limit=200){this.limit=limit;}
  add(line:string){this.lines.push(line);if(this.lines.length>this.limit)
    this.lines.splice(0,this.lines.length-this.limit);}
  all():readonly string[]{return this.lines;}
  clear(){this.lines=[];}
}

/** Export/import of a whole partida as text. Import only accepts a JSON
 * object that looks like a GameSave (schemaVersion 1 with sims); anything
 * else is refused before it can touch the running game. */
export function parsePartida(text:string):Record<string,unknown>{
  let value:unknown;
  try{value=JSON.parse(text);}catch{throw Error('Partida inválida: não é JSON legível.');}
  if(!value||typeof value!=='object'||Array.isArray(value))
    throw Error('Partida inválida: esperava um objeto.');
  const save=value as Record<string,unknown>;
  if(save.schemaVersion!==1||typeof save.mapId!=='string'||!save.sims||
      typeof save.sims!=='object')
    throw Error('Partida inválida: não parece um save deste jogo.');
  return save;
}

/** Encontro (Eventos tab): the two residents are picked in the section
 * itself, never the same one twice. Resolving a stale pick (resident gone,
 * both slots equal) falls back to the first residents available, so the
 * panel can never ask for an encounter of someone with themselves. */
export type EncounterPair={a:string;b:string;ready:boolean};
export function resolveEncounterPair(ids:readonly string[],a:string,b:string):EncounterPair{
  const first=ids.includes(a)?a:(ids[0]??'');
  const second=ids.includes(b)&&b!==first?b:(ids.find(id=>id!==first)??'');
  return {a:first,b:second,ready:!!first&&!!second&&first!==second};
}
/** Options for one side of the encounter: everyone except the other side. */
export const encounterOptions=<T extends {id:string}>(people:readonly T[],excludeId:string):T[]=>
  people.filter(p=>p.id!==excludeId);

/** Garrafa na praia button feedback: idle -> awaiting (lit, waiting for the
 * panel confirmation) -> placed (label says so) on success; an error goes
 * back to idle, cancelling returns to whatever it showed before the ask. */
export type BottleState='idle'|'awaiting'|'placed';
export type BottleEvent='ask'|'confirmed'|'error'|'cancelled';
export function bottleNext(state:BottleState,event:BottleEvent,before:BottleState='idle'):BottleState{
  if(event==='ask')return 'awaiting';
  if(state!=='awaiting')return state;
  if(event==='confirmed')return 'placed';
  if(event==='error')return 'idle';
  return before==='awaiting'?'idle':before;
}
export const bottleLabel=(state:BottleState)=>
  state==='placed'?'Garrafa colocada ✓':'Garrafa na praia';
