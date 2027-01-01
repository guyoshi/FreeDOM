/** Central notification queue shared by every game made with the engine.
 *
 * Producers only enqueue. One notice is presented at a time, duplicates by
 * `key` are coalesced while queued or on screen, and a blocked presentation
 * (cutscene, fade, dialogue, title, menu) holds the queue instead of dropping
 * anything. Discovery notices outrank top notices, but never interrupt one
 * already on screen. History keeps the latest notices so an important event
 * can be read again from the milestones screen. Pure rules: no DOM here. */
export type NotificationKind='top'|'discovery';
export type GameNotification={
  /** Stable identity for de-duplication, e.g. `milestone:2` or `visitor:ana:joined`. */
  key:string;
  kind:NotificationKind;
  title:string;
  detail?:string;
  /** A glyph from the game's data, or `icon:<name>` for the engine iconset. */
  icon?:string;
  /** Portrait or item/building art; wins over `icon` when present. */
  image?:string;
  /** Extra lines, e.g. what a milestone unlocked. */
  lines?:string[];
  /** Top notices only; the presentation default is about 3.5 seconds. */
  durationMs?:number;
  /** Higher first inside the same kind. */
  priority?:number;
  /** Sound cue name for the presentation layer; absent uses its default. */
  sound?:string;
  /** Filled by the queue when the same key arrives again while waiting. */
  count?:number;
};
export type NotificationHistoryItem=GameNotification&{at:number};

const HISTORY_MAX=50,SEEN_MAX=200;

export class NotificationCenter{
  private queue:GameNotification[]=[];
  private current:GameNotification|undefined;
  private log:NotificationHistoryItem[]=[];
  private seenKeys:string[]=[];
  private seq=0;
  private stamps=new Map<string,number>();

  /** True when the notice entered the queue (or refreshed a queued twin). */
  enqueue(notice:GameNotification):boolean{
    const key=notice.key.trim(),title=notice.title.trim();
    if(!key||!title)return false;
    const next={...notice,key,title,lines:notice.lines?.filter(Boolean)};
    const twin=this.current?.key===key?this.current:this.queue.find(n=>n.key===key);
    if(twin){
      twin.count=(twin.count??1)+1;
      if(next.detail)twin.detail=next.detail;
      if(next.lines?.length)twin.lines=next.lines;
      return true;
    }
    // A discovery already shown in this session never pops again; a top
    // notice may repeat later (another rare fish), so only discoveries and
    // explicitly once-only keys are remembered after presentation.
    if(next.kind==='discovery'&&this.seenKeys.includes(key))return false;
    this.stamps.set(key,++this.seq);
    this.queue.push(next);
    return true;
  }
  get active(){return this.current;}
  get waiting(){return this.queue.length;}
  get history():readonly NotificationHistoryItem[]{return this.log;}
  /** Takes the next notice when presentation is free; undefined while blocked. */
  take(blocked:boolean):GameNotification|undefined{
    if(blocked||this.current||!this.queue.length)return undefined;
    const rank=(n:GameNotification)=>n.kind==='discovery'?0:1;
    this.queue.sort((a,b)=>rank(a)-rank(b)||(b.priority??0)-(a.priority??0)
      ||(this.stamps.get(a.key)??0)-(this.stamps.get(b.key)??0));
    this.current=this.queue.shift();
    if(this.current){
      this.log.unshift({...this.current,at:Date.now()});
      this.log=this.log.slice(0,HISTORY_MAX);
      if(this.current.kind==='discovery'){
        this.seenKeys.push(this.current.key);
        this.seenKeys=this.seenKeys.slice(-SEEN_MAX);
      }
    }
    return this.current;
  }
  /** The presented notice finished (top timed out, discovery confirmed). */
  complete(key?:string){
    if(key&&this.current?.key!==key)return;
    this.current=undefined;
  }
  /** New game / loaded save: waiting notices from the old partida go away,
   *  history starts clean, and discoveries may be earned again. */
  reset(){
    this.queue=[];this.current=undefined;this.log=[];this.seenKeys=[];this.stamps.clear();
  }
}
