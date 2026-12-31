/** The three islands and their slots, plus when the game saves itself.
 *  Each island has one protected autosave and two manual slots; the
 *  autosave is written only by the game, never by hand and never over a
 *  manual slot. All of it sits on the generic SaveStore (save-store.ts):
 *  one key per island/slot, thumbnails beside them, and a small meta
 *  record saying which island was played last. A save from before slots
 *  existed migrates into Island 1's autosave without losing the partida.
 *  From the title screen a slot, or a whole island, can be deleted for
 *  good (backups included); Continuar then moves to the newest save
 *  left. See docs/SAVE.md. */
import {SaveStore,migrateLegacy,type SyncStorage} from './save-store.ts';

export const ISLANDS=3;
export type SlotKind='auto'|'manual1'|'manual2';
export const SLOT_KINDS:SlotKind[]=['auto','manual1','manual2'];
export const slotLabel=(kind:SlotKind)=>kind==='auto'?'Salvamento automático':kind==='manual1'?'Manual 1':'Manual 2';
/** The name a new island starts with: trimmed, single-spaced, short.
 *  Empty after trimming is no name at all. */
export const ISLAND_NAME_MAX=24;
export const cleanIslandName=(name:string)=>
  name.trim().replace(/\s+/g,' ').slice(0,ISLAND_NAME_MAX).trim();

/** What a slot card shows. `game` is the raw GameSave JSON, kept opaque
 *  here so this layer never needs to know the game's insides. */
export type SlotMeta={island:number;kind:SlotKind;name:string;day:number;hour:number;
  residents:number;playMs:number;savedAt:number;thumb?:string};
export type IslandView={island:number;name:string;empty:boolean;lastPlayed:boolean;
  slots:(SlotMeta|undefined)[];/** The newest slot, for the island card. */ newest?:SlotMeta};
type Envelope={v:1;name:string;day:number;hour:number;residents:number;playMs:number;savedAt:number;game:unknown};
type Meta={lastIsland:number;lastSlot:SlotKind;lastAt:number;playMs:number[];names:string[]};

const defaultMeta=():Meta=>({lastIsland:0,lastSlot:'auto',lastAt:0,
  playMs:Array(ISLANDS).fill(0),names:Array.from({length:ISLANDS},(_,i)=>'Ilha '+(i+1))});

/** Day, hour and resident count read out of a raw GameSave, for saves that
 *  predate the envelope (the migrated legacy partida). */
export function metaFromGame(raw:string):{day:number;hour:number;residents:number}|undefined{
  try{
    const game=JSON.parse(raw) as {world?:{day?:number};clock?:{hour?:number};hour?:number;
      mapId?:string;sims?:Record<string,{agents?:Record<string,unknown>}>;player?:string};
    const agents=game.mapId?game.sims?.[game.mapId]?.agents:undefined;
    const residents=agents?Object.keys(agents).filter(id=>id!==game.player).length:0;
    return {day:game.world?.day??1,hour:game.clock?.hour??game.hour??8,residents};
  }catch{return undefined;}
}

export class SaveSlots{
  private store:SaveStore;
  private base:string;
  private meta:Meta=defaultMeta();
  private cache=new Map<string,SlotMeta>();
  private ready=false;
  /** `base` is the game's old single save key (freedom:studio:game:v1 in
   *  TESTAR, freedom:play:<projectId> in the player): slot keys hang off
   *  it, and the legacy partida under it migrates to Island 1/autosave. */
  constructor(store:SaveStore,base:string){this.store=store;this.base=base;}
  get kind(){return this.store.kind;}
  private key(island:number,kind:SlotKind){return `${this.base}:island:${island}:${kind}`;}
  private thumbKey(island:number,kind:SlotKind){return this.key(island,kind)+':thumb';}
  private metaKey(){return `${this.base}:save-meta`;}
  get lastIsland(){return this.meta.lastIsland;}
  get lastSlot(){return this.meta.lastSlot;}
  islandName(island:number){return this.meta.names[island]??'Ilha '+(island+1);}
  playMs(island:number){return this.meta.playMs[island]??0;}

  /** Open: migrate the legacy save (and its thumbnail) into Island
   *  1/autosave, then read every slot's card. Runs behind the loading
   *  screen; safe to run again — migration is idempotent. */
  async open(storage?:SyncStorage){
    if(storage)await migrateLegacy(this.store,storage,[
      {from:this.base,to:this.key(0,'auto'),json:true},
      {from:this.base+':thumb',to:this.thumbKey(0,'auto')}]);
    const metaRaw=await this.store.get(this.metaKey(),{json:true});
    if(metaRaw){try{this.meta={...defaultMeta(),...JSON.parse(metaRaw.value) as Meta};}catch{/* keep defaults */}}
    await this.refresh();
    /* A migrated partida with no meta yet is the last one played. */
    if(!this.meta.lastAt&&this.cache.has(this.key(0,'auto'))){
      this.meta.lastIsland=0;this.meta.lastSlot='auto';
      this.meta.lastAt=this.cache.get(this.key(0,'auto'))!.savedAt;
    }
    this.ready=true;
  }
  get isReady(){return this.ready;}

  private async refresh(){
    this.cache.clear();
    for(let island=0;island<ISLANDS;island++)for(const kind of SLOT_KINDS){
      const meta=await this.readMeta(island,kind);
      if(meta)this.cache.set(this.key(island,kind),meta);
    }
  }
  private async readMeta(island:number,kind:SlotKind):Promise<SlotMeta|undefined>{
    const record=await this.store.get(this.key(island,kind),{json:true});
    if(!record)return undefined;
    const thumb=(await this.store.get(this.thumbKey(island,kind)))?.value;
    try{
      const parsed=JSON.parse(record.value) as Partial<Envelope>;
      if(parsed.v===1&&parsed.game!==undefined)
        return {island,kind,name:parsed.name??this.islandName(island),day:parsed.day??1,
          hour:parsed.hour??8,residents:parsed.residents??0,playMs:parsed.playMs??0,
          savedAt:parsed.savedAt??record.at,thumb};
    }catch{return undefined;}
    /* A raw GameSave (the migrated legacy partida): read its card off it. */
    const from=metaFromGame(record.value);
    return from?{island,kind,name:this.islandName(island),...from,
      playMs:this.playMs(island),savedAt:record.at,thumb}:undefined;
  }

  islands():IslandView[]{
    /* The "Última partida" badge sits on the island Continuar resumes,
       so after a deletion it moves with it instead of staying behind on
       an island that no longer holds that partida (or any). */
    const last=this.lastPlayed();
    return Array.from({length:ISLANDS},(_,island)=>{
      const slots=SLOT_KINDS.map(kind=>this.cache.get(this.key(island,kind)));
      const filled=slots.filter((s):s is SlotMeta=>!!s);
      const newest=filled.sort((a,b)=>b.savedAt-a.savedAt)[0];
      return {island,name:newest?.name??this.islandName(island),empty:!filled.length,
        lastPlayed:last?.island===island,slots,newest};
    });
  }
  /** The partida Continuar resumes: the last one played, if it still
   *  exists; when that slot was deleted, the newest save left, and when
   *  none is left, nothing (Continuar goes away). */
  lastPlayed():SlotMeta|undefined{
    return this.cache.get(this.key(this.meta.lastIsland,this.meta.lastSlot))
      ??[...this.cache.values()].sort((a,b)=>b.savedAt-a.savedAt)[0];
  }
  hasSave(){return this.cache.size>0;}
  freeIsland(){return this.islands().find(i=>i.empty)?.island;}

  /** Name a free island before its first partida starts, so the cards,
   *  Continuar and every envelope written later carry the chosen name.
   *  An occupied island keeps its name: this never renames a partida. */
  async setIslandName(island:number,name:string){
    const clean=cleanIslandName(name);
    if(!clean)throw Error('Dê um nome para a ilha.');
    if(!this.islands()[island]?.empty)throw Error('Essa ilha já tem uma partida.');
    this.meta.names[island]=clean;
    this.meta.playMs[island]=0;
    await this.writeMeta();
    return clean;
  }

  private async writeMeta(){
    await this.store.put(this.metaKey(),JSON.stringify(this.meta),{json:true});
  }
  /** Remember play time and which island is being played, without saving. */
  async notePlayed(island:number,playMs:number){
    this.meta.playMs[island]=Math.max(this.meta.playMs[island]??0,playMs);
    await this.writeMeta();
  }

  /** Write the current partida into a slot. The autosave slot refuses
   *  manual writes and manual slots refuse autosaves: neither ever
   *  overwrites the other. Returns the slot's fresh card. */
  async write(island:number,kind:SlotKind,game:unknown,
      card:{day:number;hour:number;residents:number;playMs:number;thumb?:string},
      options:{manual:boolean}):Promise<SlotMeta>{
    if(kind==='auto'&&options.manual)throw Error('O salvamento automático é protegido.');
    if(kind!=='auto'&&!options.manual)throw Error('Save manual só é escrito à mão.');
    const savedAt=Date.now();
    const envelope:Envelope={v:1,name:this.islandName(island),day:card.day,hour:card.hour,
      residents:card.residents,playMs:card.playMs,savedAt,game};
    await this.store.put(this.key(island,kind),JSON.stringify(envelope),{json:true});
    if(card.thumb){try{await this.store.put(this.thumbKey(island,kind),card.thumb);}catch{/* thumbnail is optional */}}
    this.meta.lastIsland=island;this.meta.lastSlot=kind;this.meta.lastAt=savedAt;
    this.meta.playMs[island]=Math.max(this.meta.playMs[island]??0,card.playMs);
    try{await this.writeMeta();}catch{/* slot is already committed and discoverable */}
    const meta:SlotMeta={island,kind,name:envelope.name,day:card.day,hour:card.hour,
      residents:card.residents,playMs:card.playMs,savedAt,thumb:card.thumb
        ??this.cache.get(this.key(island,kind))?.thumb};
    this.cache.set(this.key(island,kind),meta);
    return meta;
  }

  /** The raw GameSave JSON of a slot, envelope unwrapped; a migrated
   *  legacy partida comes back exactly as it was stored. */
  async read(island:number,kind:SlotKind):Promise<string|undefined>{
    const record=await this.store.get(this.key(island,kind),{json:true});
    if(!record)return undefined;
    try{
      const parsed=JSON.parse(record.value) as Partial<Envelope>;
      if(parsed.v===1&&parsed.game!==undefined)return JSON.stringify(parsed.game);
    }catch{return undefined;}
    return record.value;
  }
  /** Loading a slot makes it the last partida played. */
  async markPlayed(island:number,kind:SlotKind){
    this.meta.lastIsland=island;this.meta.lastSlot=kind;this.meta.lastAt=Date.now();
    await this.writeMeta();
  }

  /** Delete one slot (manual or the protected autosave) and only it:
   *  its save, thumbnail and both invisible backup copies go, the other
   *  slots and islands stay exactly as they were. */
  async deleteSlot(island:number,kind:SlotKind){await this.deleteSlots(island,[kind]);}
  /** Delete a whole island: autosave, Manual 1 and Manual 2 together,
   *  thumbnails and invisible copies included, freeing the square. */
  async deleteIsland(island:number){await this.deleteSlots(island,SLOT_KINDS);}

  private async deleteSlots(island:number,kinds:SlotKind[]){
    if(!Number.isInteger(island)||island<0||island>=ISLANDS)
      throw Error('Ilha inexistente.');
    const keys=kinds.flatMap(kind=>[this.key(island,kind),this.thumbKey(island,kind)]);
    try{
      await this.store.removeMany(keys);
    }catch(e){
      /* A failed removal must not leave the cards claiming a save is
         gone (or still there) against the storage: re-read reality,
         then let the caller show the failure. */
      await this.refresh().catch(()=>{/* keep the cards we have */});
      throw e;
    }
    for(const kind of kinds)this.cache.delete(this.key(island,kind));
    /* An island left with no save is a free square again: its name and
       play time go back to the start, so a new partida there inherits
       nothing from the deleted one. */
    if(!SLOT_KINDS.some(kind=>this.cache.has(this.key(island,kind)))){
      this.meta.names[island]='Ilha '+(island+1);
      this.meta.playMs[island]=0;
    }
    /* If the deleted save was the last partida played, Continuar moves
       to the newest save left, or to none when nothing is left. */
    if(this.meta.lastIsland===island&&kinds.includes(this.meta.lastSlot)){
      const next=[...this.cache.values()].sort((a,b)=>b.savedAt-a.savedAt)[0];
      if(next){this.meta.lastIsland=next.island;this.meta.lastSlot=next.kind;
        this.meta.lastAt=next.savedAt;}
      else this.meta.lastAt=0;
    }
    /* The deletion itself is already committed; the meta record only
       remembers it, and lastPlayed() re-derives it from the saves left
       even if this write fails (same rule as write()). */
    try{await this.writeMeta();}catch{/* deletion stands without the note */}
  }
}

/** When the game saves itself (the table the creator approved). */
export type AutosaveReason='interval'|'new-day'|'night-skip'|'resident'|'unlock'|'travel'|'milestone';
/** Things that never trigger an autosave on their own. */
export type NoAutosaveReason='buy'|'collect';
const REASONS:ReadonlySet<string>=new Set(['interval','new-day','night-skip','resident','unlock','travel','milestone']);
export const AUTOSAVE_INTERVAL_MS=5*60_000;
/** Important events this close together share one save. */
export const AUTOSAVE_COALESCE_MS=1_500;

/** Decides autosaves: only with unsaved changes, only in a consistent
 *  moment (never mid-dialogue or mid-cutscene — it waits for the end),
 *  every five minutes of active play and on the table's events, with
 *  near-simultaneous events coalesced into a single save. The host feeds
 *  it time and state; `save` does the actual writing and reports back. */
export class AutosaveScheduler{
  private save:()=>Promise<boolean>;
  private consistent:()=>boolean;
  private now:()=>number;
  private dirty=false;
  private revision=0;
  private retryAt=0;
  private disposed=false;
  private pending=false;
  private activeMs=0;
  private lastSaveAt=0;
  private timer:ReturnType<typeof setTimeout>|undefined;
  private saving=false;
  private coalesceMs:number;
  onState:((state:'saving'|'saved'|'error')=>void)|undefined;
  constructor(save:()=>Promise<boolean>,consistent:()=>boolean,now:()=>number=Date.now,
      coalesceMs=AUTOSAVE_COALESCE_MS){
    this.save=save;this.consistent=consistent;this.now=now;this.coalesceMs=coalesceMs;
  }
  get hasUnsavedChanges(){return this.dirty;}
  /** Something changed in the partida. Buying or collecting marks the
   *  change too — it just never triggers a save by itself. */
  markDirty(){this.dirty=true;this.revision++;}
  /** A table event happened (or a non-event: buy/collect, ignored). */
  notify(reason:AutosaveReason|NoAutosaveReason){
    if(!REASONS.has(reason))return;
    this.markDirty();this.pending=true;this.schedule();
  }
  /** Active play time passing: five minutes of it asks for a save. */
  tick(activeMs:number){
    if(!(activeMs>0))return;
    this.activeMs+=activeMs;
    if(this.activeMs>=AUTOSAVE_INTERVAL_MS){this.activeMs=0;
      if(this.dirty){this.pending=true;this.schedule();}}
  }
  /** The moment became consistent again (dialogue/cutscene ended): a
   *  waiting autosave may go now. */
  momentConsistent(){if(this.pending&&this.timer===undefined&&this.now()>=this.retryAt)this.schedule();}
  private schedule(){
    if(this.saving||this.disposed||this.now()<this.retryAt)return;
    /* Debounce: each new event pushes the save a little, so important
       events arriving close together share a single writing. */
    if(this.timer!==undefined)clearTimeout(this.timer);
    this.timer=setTimeout(()=>{this.timer=undefined;void this.flush();},this.coalesceMs);
  }
  /** Save now if a save is pending, there are changes and the moment is
   *  consistent. Returns whether a save actually happened. */
  async flush():Promise<boolean>{
    if(this.timer!==undefined){clearTimeout(this.timer);this.timer=undefined;}
    if(this.saving||this.disposed||!this.pending||this.now()<this.retryAt)return false;
    if(!this.dirty){this.pending=false;return false;}
    if(!this.consistent())return false; /* waits: momentConsistent retries */
    this.saving=true;this.pending=false;let ok=false;const revision=this.revision;
    this.onState?.('saving');
    try{
      ok=await this.save();
      this.lastSaveAt=this.now();
      if(ok){if(this.revision===revision)this.dirty=false;this.retryAt=0;if(!this.disposed)this.onState?.('saved');}
      else{this.pending=true;this.retryAt=this.now()+30_000;if(!this.disposed)this.onState?.('error');}
      return ok;
    }catch{
      this.pending=true;this.retryAt=this.now()+30_000;if(!this.disposed)this.onState?.('error');return false;
    }finally{
      this.saving=false;
      if(ok&&this.pending&&this.dirty)this.schedule(); /* an error waits for the next event */
    }
  }
  /** A manual save (or a load) settles the changes: nothing pending. */
  settled(){this.revision++;this.dirty=false;this.pending=false;this.activeMs=0;this.retryAt=0;this.lastSaveAt=this.now();}
  dispose(){this.disposed=true;if(this.timer!==undefined)clearTimeout(this.timer);this.timer=undefined;}
}

/** "Dia 12 · 16:40" for cards and the title subtitle. */
export const dayHour=(day:number,hour:number)=>{
  const h=Math.floor(hour)%24,m=Math.floor((hour%1)*60);
  return `Dia ${day} · ${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;
};
/** "4h 32min" / "58min" of play time. */
export const playTime=(ms:number)=>{
  const minutes=Math.floor(ms/60_000);
  return minutes>=60?`${Math.floor(minutes/60)}h ${String(minutes%60).padStart(2,'0')}min`:`${minutes}min`;
};
/** The real date a slot was saved: "Hoje, 21:48", "Ontem, 19:28", else the date. */
export const savedDate=(at:number,now=Date.now())=>{
  const date=new Date(at),time=date.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  const day=(d:Date)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime();
  const diff=Math.round((day(new Date(now))-day(date))/86_400_000);
  if(diff===0)return 'Hoje, '+time;
  if(diff===1)return 'Ontem, '+time;
  return date.toLocaleDateString('pt-BR')+', '+time;
};
