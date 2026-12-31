/** Daily life: what each character does by the hour when nobody gave it an order.
 * The engine is generic; hours, places, manners and first bonds come from `project.daily`.
 * Deterministic and data only: no rendering, no clock of its own. */
import * as z from 'zod';
import {findPath} from './pathfinding.ts';
import {ticksPerStep} from './behavior.ts';
import {key} from './model.ts';
import type {Point,Scene} from './model.ts';
import type {Direction} from './game.ts';
import type {Collision} from './collision.ts';
import type {Weather} from './weather.ts';
import type {BondId} from './social.ts';
import {scenesSchema} from './scenes.ts';
import {talkTreeSchema} from './dialogues.ts';

const id=z.string().regex(/^[a-z][a-z0-9_-]*$/),int=z.number().int(),hour=z.number().min(0).lt(24),line=z.string().min(1).max(60);
/** How a place is found on a map. Any of the given ways counts. */
export const placeSchema=z.strictObject({/** Art on the map whose pack:prop id matches. */ art:z.string().max(200).optional(),
  objectType:id.optional(),/** Ground whose material id contains this. */ ground:id.optional(),/** A finished building. */ building:id.optional(),
  /** Anything planted by the player. */ planted:z.boolean().optional(),/** Dry cell beside water. */ shore:z.boolean().optional()});
export const activitySchema=z.strictObject({label:z.string().min(1).max(60),
  /** Places in order of preference; without any on the map, the character strolls. */ at:z.array(id).max(6),
  weight:int.min(1).max(100).optional(),/** Seconds spent there. */ stay:int.min(3).max(600).optional(),
  /** Talks to what is there, standing beside it (never above or below, so both stay
   * visible): balloons with dots. */ chat:z.boolean().optional(),/** Now and then says one of these. */ says:z.array(line).max(8).optional(),
  /** Gives up half way and goes somewhere else. */ fickle:z.boolean().optional(),/** Dozes off there. */ nap:z.boolean().optional(),
  /** Stays this many tiles away from the place. */ apart:int.min(0).max(6).optional(),
  /** Turns its back on what it came to. */ back:z.boolean().optional(),/** Goes to stand by another resident instead of a place. */ seek:z.boolean().optional(),
  /** One small productive block a day: on finishing at a real place, this lands in shared stock.
   * `uses` is spent from stock; `stockBelow` keeps it from piling up. Never automation. */
  produce:z.strictObject({item:id,count:int.min(1).max(9),uses:z.strictObject({item:id,count:int.min(1).max(99)}).optional(),stockBelow:int.min(1).max(999).optional()}).optional(),
  /** Label used when the productive block becomes plain life (already done, upset, stock full). */ instead:z.string().min(1).max(60).optional(),
  /** Day theme: themed activities in one period share one choice for the whole day, never yesterday's. */ theme:id.optional(),
  /** A meal or rest block: settling there recovers a little, on top of critical needs. */ meal:z.boolean().optional(),rest:z.boolean().optional(),
  /** Planned swimming: for now the resident goes to the shore and stays at the water's edge.
      Entering the water (swim state, depth, exit, wet/slow, art) is future work, docs/SWIMMING.md.
      In a heat wave this choice weighs three times as much. */ swim:z.boolean().optional()});
const period=z.enum(['morning','afternoon','night']);
/** What sets one resident apart from the others. */
export const quirksSchema=z.strictObject({/** Works a little faster then. */ best:period.optional(),/** And a little slower then. */ worst:period.optional(),
  /** What it does when content, half of the time. */ content:activitySchema.optional(),/** What it does instead of the day when upset. */ upset:activitySchema.optional(),
  /** Shown just before the happy word. */ first:line.optional(),/** Goes to whoever is hungry and says this. */ hungry:line.optional()});
export const dailyRoutineSchema=z.strictObject({wake:hour,sleep:hour,/** Some nights bedtime is up to this many hours later. */ lateBy:z.number().min(0).max(3).optional(),
  periods:z.array(z.strictObject({from:hour,activities:z.array(activitySchema).min(1).max(12)})).min(1).max(12),
  rain:z.enum(['stay','home','watch']),rainSays:line.optional(),wakeSays:z.array(line).max(8).optional(),
  /** What an order costs while asleep: mood, or just slowness. */ woken:z.enum(['upset','sleepy']),
  /** Ground avoided while another way exists. */ avoid:id.optional(),/** Looks a finished job over before leaving. */ checks:line.optional(),
  /** How this one feels and says things. */ mood:z.strictObject({/** What working in the rain does to it, on a mood of 0 to 1000. */ rain:int.min(-200).max(200).optional(),/** Heat wave in the sun; absent: profile climate decides. */ heat:int.min(-200).max(200).optional(),
    /** Sound it whistles when content, under the game's media. */ whistle:z.string().max(120).optional(),
    says:z.partialRecord(z.enum(['content','upset','bed','rain','rainSoon','rainEnd','overwork','overworkSoon','overworkEnd','talent','fire','cold','heat','moon']),line).optional()}).optional(),
  quirks:quirksSchema.optional(),
  /** Balloon at the start of a job of this kind. */ asks:z.strictObject({interaction:id}).optional()});
export const dailySchema=z.strictObject({places:z.record(id,placeSchema),routines:z.record(id,dailyRoutineSchema),
  /** At night nobody strays further than this from home, or from where they are: beds and campfires beyond it do not count. */
  nightRange:int.min(5).max(400).optional(),
  /** Routine radius around the resident's base (house, shelter or bed, campfire,
   * else where they stand): routine places beyond it are not chosen. Player
   * orders are not limited by it. Default 48. */ routineRange:int.min(5).max(400).optional(),
  /** Camping out: an adventurer with a tent in the bag sometimes sleeps far
   * from the village instead of at home. `far` is how far from base the tent
   * goes (default: most of the routine radius, at least 16); `lead` is how
   * many hours before bedtime the walk out starts (default 2.5). Who camps,
   * and how often, is the character sheet's business (camping.ts). */
  camping:z.strictObject({far:int.min(5).max(400).optional(),lead:z.number().min(.5).max(8).optional()}).optional(),
  /** What people care about and talk about. */ topics:z.array(z.strictObject({id,label:z.string().min(1).max(30),icon:z.string().min(1).max(8)})).max(30).optional(),
  /** Pictures for the signs in balloons, by emoji. */ emotes:z.record(z.string().max(8),z.string().max(20000).regex(/^data:image\//)).optional(),
  /** What a content resident may give the player; `todos` serves whoever has no list. */
  presents:z.record(id,z.array(z.strictObject({item:id,count:int.min(1).max(99)})).min(1).max(30)).optional(),
  /** How each one hands it over, in turns; {item} is the present. */
  presentSays:z.record(id,z.array(z.string().min(1).max(200)).min(1).max(12)).optional(),
  /** A personal present for each new heart of trust with a resident, once each; `heart` is 1 to 5. */
  heartGifts:z.record(id,z.array(z.strictObject({heart:int.min(1).max(5),item:id,count:int.min(1).max(99)})).max(5)).optional(),
  /** What each one says while handing over the present of a new heart; {item} is the present. */
  heartSays:z.record(id,z.string().min(1).max(200)).optional(),
  /** Conversations with choices, one a day each. */ talks:z.array(talkTreeSchema).max(2000).optional(),
  /** Little things residents do for one another. */ scenes:scenesSchema.optional(),
  /** Presents nobody wants. */ gifts:z.strictObject({junk:z.array(id).max(60).optional(),dull:z.array(id).max(60).optional()}).optional(),
  /** What each one may ask the player for, and what it gives back. */
  requests:z.record(id,z.array(z.strictObject({item:id,count:int.min(1).max(99),money:int.min(1).optional(),reward:z.strictObject({item:id,count:int.min(1).max(99)}).optional()})).max(20)).optional(),
  /** Bonds of a new game, "from>to". */ bonds:z.record(z.string().regex(/^[a-z][a-z0-9_-]*>[a-z][a-z0-9_-]*$/),id).optional()});
export type Daily=z.infer<typeof dailySchema>;
export type DailyRoutine=z.infer<typeof dailyRoutineSchema>;
type Activity=z.infer<typeof activitySchema>;
export type Play={label:string;signs:string[];then?:{at:string[];label:string};done():void};

export type Meeting={a:string;b:string;place:string;target:Point;cells:Record<string,Point>;day:number;phase:'go'|'talk';until:number};
export const dailyStateSchema=z.strictObject({
  produced:z.record(id,int.min(1)).default({}),market:z.record(id,int.min(1)).default({}),
  /** Night each one already said its cold line, so a reload never repeats it. */
  coldSaid:z.record(id,int.min(0)).default({}),
  /** Night each one already said its full-moon line, so a reload never repeats it. */
  moonSaid:z.record(id,int.min(0)).default({}),
  /** A night camping out under way, by resident: where the tent goes (or stands) and how far the night got. */
  camps:z.record(id,z.strictObject({day:int.min(1),phase:z.enum(['go','sleep','return']),
    at:z.strictObject({x:int,y:int}),door:z.strictObject({x:int,y:int}),tent:id.optional()})).default({}),
  meetings:z.array(z.strictObject({a:id,b:id,place:id,target:z.strictObject({x:int,y:int}),
    cells:z.record(id,z.strictObject({x:int,y:int})),day:int.min(1),phase:z.enum(['go','talk']),until:z.number().min(0).lt(48)})).max(64).default([])});
export type DailyState=z.infer<typeof dailyStateSchema>;
export type Balloon={kind:'dots'|'text'|'sleep';text?:string;/** Changes when a new balloon starts. */ seq:number;/** Said to someone: shows even over the work ring. */ talk?:boolean;
  /** The whole phrase shows in the balloon, not just its emoji: the cold line. */ words?:boolean};
/** How often two free characters look for each other, by bond. */
const MEET:Record<BondId,number>={desafeto:0,rival:.08,conhecido:.25,colega:.4,mentor:.5,aprendiz:.5,amigo:.7,familia:.8,paixonite:.8,'melhor-amigo':.9,namorado:.9,casado:.9};
const TURN=7,/** Quiet ticks between two balloons, while the first crumples away. */PAUSE=2,SECOND=1000/300;
/** Whether `h` is between two hours, wrapping past midnight. */
export const between=(h:number,from:number,to:number)=>from<=to?h>=from&&h<to:h>=from||h<to;
export function bedtime(r:DailyRoutine,who:string,day:number){return (r.sleep+Math.round(hash(who+':night:'+day)*(r.lateBy??0)*2)/2)%24;}
/** The night that started yesterday still counts before noon. */
export const asleepAt=(r:DailyRoutine,h:number,who='',day=1)=>between(h,bedtime(r,who,h<12?day-1:day),r.wake);
export function periodAt(r:DailyRoutine,h:number){
  const sorted=[...r.periods].sort((a,b)=>a.from-b.from);
  return sorted.filter(p=>p.from<=h).at(-1)??sorted.at(-1)!;
}
const hash=(text:string)=>{let h=2166136261;for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;return (h>>>0)/4294967296;};
const near=(a:Point,b:Point)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
/** How close to a campfire keeps a character warm. */
const WARM=4;
const faceTo=(a:Point,b:Point):Direction=>Math.abs(b.x-a.x)>Math.abs(b.y-a.y)?(b.x<a.x?'left':'right'):(b.y<a.y?'up':'down');

/** A night camping out: walking out, sleeping in the pitched tent, or walking back in the morning. */
export type Camp={day:number;phase:'go'|'sleep'|'return';at:Point;door:Point;tent?:string};
type Mind={clock:number;turns:number;asleep:boolean;act?:Activity;goal?:Point;target?:Point;path?:Point[];left?:number;half?:number;camp?:Camp;campTried?:number;
  balloon?:Balloon;balloonLeft:number;queued?:string;queuedAt?:number;felt?:string;nagged?:number;chat?:Balloon;chatLeft?:number;/** Tick of the next dotted balloon while chatting to scenery. */ chatAt?:number;play?:Play;next?:Activity;label:string;inside?:string;meet?:string;talk?:string;meeting?:string;/** Night with no bed: up and cross. */ awake?:boolean;/** Where to wait out a night with no bed. */ wait?:Point;comfort?:number;look?:number;rainy?:boolean;busy?:boolean;slow?:number;/** Night the cold line was already said. */ coldSaid?:number;/** Night the full-moon line was already said. */ moonSaid?:number;producedDay?:number;periodFrom?:number;/** Market being walked to, and the day of the last visit: at most one a day. */ market?:{site:string};marketDay?:number;cared?:string;seen?:boolean;upDay?:boolean};
export type DailyActor={id:string;/** Routine and bonds are by character. */ who:string;cell:Point;speed?:number;/** Walking skill: above 1 is faster. */ boost?:number;
  /** Has no order and may act on its own. */ free:boolean;/** Has an order from the player. */ ordered:boolean;
  /** Its own house; `comfort` is that of the bed in it, absent when there is none. */ home?:{cell:Point;building:string;comfort?:number};
  /** Routine anchor when there is no house: shelter or bed, else campfire, else where they stand. */
  base?:Point;
  /** Chance of camping out tonight (camping.ts); absent or 0 never camps. The game only sets it with a tent in the bag. */
  camp?:number};
export type DailyWorld={hour:number;day:number;weather:Weather;/** Heat wave today: swimming and shade weigh more. */ heat?:boolean;
  /** Full-moon night: whoever has a moon line says it once, awake and at ease. */ moon?:boolean;
  /** Real milliseconds in a game day, for the walking budget of a period. Default: 24 minutes. */ dayLengthMs?:number;
  map:Scene;collision:Collision;occupied:ReadonlySet<string>;actors:readonly DailyActor[];
  /** Things on the map anyone may sleep on, and how each is. Absent in a game without needs: people sleep where they stand. */ beds?():{cell:Point;comfort:number}[];
  /** Woke up on its own after sleeping on something. */ rested?(id:string,comfort:number):void;
  /** Content and upset change who it talks to and where it sits. */ feeling?(id:string):'content'|'upset'|undefined;
  /** Whether this one is going hungry. */ hungry?(id:string):boolean;
  /** Two of them talked: true when it ends in a fight. */ chatted?(a:string,b:string):boolean;
  /** Fell out today: not talking until tomorrow. */ sore?(a:string,b:string):boolean;
  /** How sociable (1 to 5) and what it cares about. */ person?(id:string):{sociable?:number;interests?:Record<string,number>}|undefined;
  /** Whether the night is cold for this one. */ cold?(id:string,cold:boolean):void;
  /** Bedtime and nothing to sleep on. */ sleepless?(id:string):void;
  /** Cells of a place on this map. */ spots(place:string):Point[];bond(a:string,b:string):BondId;
  stock?(item:string):number;
  /** Stock minus what queued work reserved: productive blocks spend only this. */
  available?(item:string):number;
  produce?(id:string,work:NonNullable<Activity['produce']>):boolean;
  care?(id:string,kind:'meal'|'rest'):void;
  /** A market this one may stroll to in free time, and where to stand. The game
   * decides opening hours and whether today is a shopping day. */
  market?(id:string):{site:string;cell:Point;label:string}|undefined;
  /** A far-away place this one may pitch a tent tonight: the tent's corner and the cell in front of it, reachable by a real path. */
  campSpot?(id:string):{at:Point;door:Point}|undefined;
  /** Pitches the tent from the bag at `at`; the standing tent and how it sleeps, or undefined when it could not be pitched. */
  pitchCamp?(id:string,at:Point):{id:string;comfort?:number}|undefined;
  /** Packs this one's pitched camp tent back into the bag. */
  unpitchCamp?(id:string):void;
  /** This one's camp tent already standing (a save from before camps were remembered). */
  campTent?(id:string):{id:string;at:Point;door:Point}|undefined;
  /** Arrived at the market: buy now, or just enjoy being there. Never called
   * when an order, a need or the night called them away on the way. */
  bought?(id:string,site:string):void;
  move(id:string,to:Point):boolean;face(id:string,dir:Direction):void;sleeping(id:string):void;woke(id:string,cost:'upset'|'sleepy'):void;cheer(id:string):void};

export class DailyLife{
  private minds=new Map<string,Mind>();private talks=new Map<string,{a:string;b:string;t:number;turns:number;said?:{topic:string;reaction:string};play?:Play}>();private later:{at:number;id:string;text:string}[]=[];private crossed=new Map<string,number>();
  private met=new Map<string,number>();private n=0;private seq=0;private meetings=new Map<string,Meeting>();
  private config:Daily;
  constructor(config:Daily){this.config=config;}
  private mind(k:string){let m=this.minds.get(k);if(!m)this.minds.set(k,m={clock:0,turns:0,asleep:false,balloonLeft:0,label:''});return m;}
  /** A word over the head, for something it feels. */
  express(k:string,text:string,first?:string){const m=this.mind(k);if(m.asleep)return;this.say(m,'text',first?6:12,first??text);m.queued=first?text:undefined;}
  /** Spending time at a campfire of its own choice. */
  atFire(k:string){const m=this.minds.get(k);return !!m&&!m.asleep&&m.left!==undefined&&!!m.act?.at.some(p=>this.config.places[p]?.objectType==='campfire');}
  /** Under its own roof or by a fire: warm, and dry. */
  sheltered(k:string,a:DailyActor,w:DailyWorld){return !!this.minds.get(k)?.inside||this.warm(a,w)&&this.fires().length>0;}
  /** What the screen shows for a character. */
  view(k:string){const m=this.minds.get(k);return m&&{label:m.label,balloon:m.chat??m.balloon,inside:m.inside,asleep:m.asleep,awake:!!m.awake,slow:!!m.slow,camping:m.camp?.phase};}
  /** Out of wherever they were inside: the tent they slept in was packed up. */
  out(k:string){const m=this.minds.get(k);if(m)m.inside=undefined;}
  has(who:string){return !!this.config.routines[who];}
  /** What must survive saving: the day each one already produced, and planned meetings. */
  save():DailyState{const produced:Record<string,number>={},market:Record<string,number>={},coldSaid:Record<string,number>={},moonSaid:Record<string,number>={},camps:DailyState['camps']={};
    for(const [k,m] of this.minds){if(m.producedDay)produced[k]=m.producedDay;if(m.marketDay)market[k]=m.marketDay;if(m.coldSaid!==undefined)coldSaid[k]=m.coldSaid;if(m.moonSaid!==undefined)moonSaid[k]=m.moonSaid;if(m.camp)camps[k]=structuredClone(m.camp);}
    return {produced,market,coldSaid,moonSaid,camps,meetings:[...this.meetings.values()].map(m=>structuredClone(m))};}
  restore(state:DailyState|undefined){if(!state)return;
    for(const [k,day] of Object.entries(state.produced))this.mind(k).producedDay=day;
    for(const [k,day] of Object.entries(state.market??{}))this.mind(k).marketDay=day;
    for(const [k,day] of Object.entries(state.coldSaid??{}))this.mind(k).coldSaid=day;
    for(const [k,day] of Object.entries(state.moonSaid??{}))this.mind(k).moonSaid=day;
    for(const [k,camp] of Object.entries(state.camps??{}))this.mind(k).camp=structuredClone(camp);
    for(const m of state.meetings){this.meetings.set(m.a+'|'+m.b,structuredClone(m));
      this.mind(m.a).meeting=m.a+'|'+m.b;this.mind(m.b).meeting=m.a+'|'+m.b;}}
  /** Planned meetings under way (RD09), for screens and tests. */
  planned(){return [...this.meetings.values()].map(m=>({a:m.a,b:m.b,place:m.place,phase:m.phase}));}
  /** The hours this one spends in bed. */
  bedtime(who:string,hour:number,day:number){const r=this.config.routines[who];return !!r&&asleepAt(r,hour,who,day);}
  private say(m:Mind,kind:Balloon['kind'],ticks:number,text?:string,words?:boolean){m.balloon={kind,seq:++this.seq,...(text?{text}:{}),...(words?{words:true}:{})};m.balloonLeft=ticks;}
  /** Up, with nothing on: could be asked into a scene. */
  idle(k:string){const m=this.minds.get(k);return !!m&&!m.asleep&&!m.busy&&!m.talk&&!m.meet&&!m.meeting&&!m.inside&&!m.awake&&!m.next&&!m.camp;}
  /** `a` goes over to `b`, the signs are said in turn and `done` is told. Given up if either is called away. */
  play(a:string,b:string,play:Play){const am=this.mind(a),bm=this.mind(b);this.drop(a,am);this.drop(b,bm);
    am.meet=b;am.play=play;bm.act={label:'Esperando',at:[]};bm.left=Math.round(60*SECOND);bm.goal=undefined;}
  private drop(k:string,m:Mind){
    if(m.meeting)this.cancelMeeting(m.meeting);
    m.act=undefined;m.goal=m.target=undefined;m.path=undefined;m.left=undefined;m.chatAt=undefined;m.meet=undefined;m.inside=undefined;m.market=undefined;m.label='';
    if(m.talk){const t=this.talks.get(m.talk);this.talks.delete(m.talk);if(t)for(const other of [t.a,t.b])if(other!==k){const o=this.mind(other);o.talk=undefined;o.balloon=undefined;o.act=undefined;}m.talk=undefined;m.balloon=undefined;}
  }
  /** Sets the routine aside while something else moves this one. */
  aside(k:string){const m=this.mind(k);this.drop(k,m);m.balloon=undefined;m.queued=undefined;m.asleep=false;m.awake=false;m.slow=0;}
  /** A finished order: some look their work over before leaving. */
  finished(k:string,who:string){const r=this.config.routines[who];if(r?.checks){const m=this.mind(k);this.say(m,'text',10,r.checks);m.slow=m.slow??0;m.left=10;m.act={label:'Conferindo o serviço',at:[]};}}
  tick(w:DailyWorld){
    this.n++;
    for(const a of w.actors){
      const r=this.config.routines[a.who];if(!r)continue;
      const m=this.mind(a.id);
      if(m.chat&&--m.chatLeft!<=0)m.chat=undefined;
      if(m.balloon&&m.balloonLeft>0&&--m.balloonLeft===0){m.balloon=undefined;if(m.queued)m.queuedAt=this.n+PAUSE;}
      if(!m.balloon&&m.queued&&this.n>=(m.queuedAt??0)){this.say(m,'text',12,m.queued);m.queued=undefined;m.queuedAt=undefined;}
      // Cold is the real night, not the scheduled one: lying asleep, or up
      // with no bed waiting it out, away from a roof and from any fire. A
      // nocturnal resident awake in the morning, or still walking to bed,
      // is never cold.
      const cold=this.coldNow(a,r,m,w);
      w.cold?.(a.id,cold);
      /* The cold line, once a night, when the cold starts: the whole phrase
         over the snowflake, then the flake is back. Asleep outside it is a
         mumble that never wakes them. A talk, an order or another balloon
         is never interrupted: it waits for a quiet tick of the same night. */
      const coldLine=r.mood?.says?.cold,nightKey=w.hour<12?w.day-1:w.day;
      if(cold&&coldLine&&m.coldSaid!==nightKey&&a.free&&!a.ordered&&!m.talk&&!m.meet&&!m.meeting&&!m.chat&&!m.queued
        &&(!m.balloon||m.balloon.kind==='sleep')){
        m.coldSaid=nightKey;this.say(m,'text',20,coldLine,true);
      }
      /* The full-moon line, once a moonlit night: the whole phrase, awake and at
         ease. Whoever is asleep, busy with an order or in the middle of a talk
         keeps it for the next quiet tick of the same night. */
      const moonLine=r.mood?.says?.moon;
      if(process.env.DEBUG_MOON&&w.moon)console.log('MOON',a.who,w.hour,'line?',!!moonLine,'said',m.moonSaid,'key',nightKey,'free',a.free,'ord',a.ordered,'asleep',!!m.asleep,'talk',!!m.talk,'meet',!!m.meet,'meeting',!!m.meeting,'chat',!!m.chat,'queued',!!m.queued);
      if(w.moon&&moonLine&&m.moonSaid!==nightKey&&a.free&&!a.ordered&&!m.asleep&&!m.talk&&!m.meet&&!m.meeting&&!m.chat&&!m.queued){
        m.moonSaid=nightKey;this.say(m,'text',20,moonLine,true);
      }
      if(a.ordered){
        // An order outranks the camp: the tent is packed back into the bag first.
        if(m.camp)this.packCamp(a,m,w);
        if(m.asleep){m.asleep=false;m.balloon=undefined;w.woke(a.id,r.woken);if(r.woken==='sleepy')m.slow=200;}
        if(!m.busy){this.drop(a.id,m);m.balloon=undefined;m.busy=true;}
        if(m.slow)m.slow--;
        continue;
      }
      m.busy=false;if(m.slow)m.slow--;
      if(!m.seen){m.seen=true;/* A game that starts in the morning starts awake: a late riser does not go straight to bed, only at night, tired, or a routine nap. */ if(w.hour>=6&&w.hour<12&&w.hour<r.wake)m.upDay=true;}
      if(m.upDay&&!asleepAt(r,w.hour,a.who,w.day))m.upDay=false;
      if(m.awake&&!asleepAt(r,w.hour,a.who,w.day)){m.awake=false;m.label='';}
      // A critical need outranks the camp too.
      if(!a.free){if(m.camp)this.packCamp(a,m,w);this.drop(a.id,m);m.balloon=undefined;m.asleep=false;continue;}
      if(this.camping(a,r,m,w))continue;
      if(asleepAt(r,w.hour,a.who,w.day)&&!m.upDay){this.night(a,r,m,w);if(this.coldNow(a,r,m,w)&&!m.label.endsWith(' com frio'))m.label+=' com frio';continue;}
      if(m.asleep){m.asleep=false;this.drop(a.id,m);m.balloon=undefined;if(m.comfort!==undefined)w.rested?.(a.id,m.comfort);if(r.wakeSays?.length)this.say(m,'text',10,r.wakeSays[Math.floor(hash(a.id+this.n)*r.wakeSays.length)]);}
      if(w.weather!=='clear'&&r.rain!=='stay'){
        if(!m.rainy){m.rainy=true;this.drop(a.id,m);if(r.rainSays)this.say(m,'text',10,r.rainSays);
          if(r.rain==='watch'){m.act={label:'Olhando a chuva',at:[]};m.left=Math.round(20*SECOND);}}
        if(m.act&&m.left!==undefined){m.label=m.act.label;if(--m.left<=0)m.act=undefined;continue;}
        if(a.home){m.label='Em casa, fora da chuva';if(this.walk(a,r,m,w,a.home.cell))m.inside=a.home.building;continue;}
        // Without a house there is nowhere to hide: carries on.
      }else m.rainy=false;
      m.inside=undefined;
      if(m.talk){this.converse(a,m,w);continue;}
      if(m.meeting&&this.meetingTick(a,r,m,w))continue;
      if(m.meet){this.approach(a,r,m,w);continue;}
      this.live(a,r,m,w);
    }
    this.later=this.later.filter(x=>{if(x.at>this.n)return true;this.sign(x.id,x.text);return false;});
    this.planMeetings(w);
    this.encounters(w);
    this.passing(w);
  }
  private night(a:DailyActor,r:DailyRoutine,m:Mind,w:DailyWorld){
    if(!m.asleep){
      /* The whole phrase in the balloon (the moon comment, the cold line) finishes while going to bed. */
      if(m.talk||m.meet||m.act){this.drop(a.id,m);if(!m.balloon?.words)m.balloon=undefined;}
      if(!m.goal){
        if(m.awake&&m.look!&&m.look!-->0){w.sleepless?.(a.id);if(m.wait&&this.walk(a,r,m,w,m.wait))m.wait=undefined;return;}
        const bed=this.bed(a,w);
        if(!bed){if(!m.awake)m.wait=this.shelter(a,m,w);m.awake=true;m.look=20;m.label='Sem lugar para dormir';w.sleepless?.(a.id);return;}
        m.awake=false;m.wait=undefined;m.goal=bed.cell;m.comfort=bed.comfort;m.path=undefined;
      }
      m.label='Indo dormir';
      if(!this.walk(a,r,m,w,m.goal))return;
      // Somebody else lay down there first: looks for another.
      if(w.beds&&key(a.cell)!==key(m.goal)){m.goal=undefined;return;}
      m.asleep=true;if(a.home&&key(m.goal)===key(a.home.cell))m.inside=a.home.building;m.goal=undefined;
    }
    m.label=m.inside?'Dormindo em casa':'Dormindo';
    /* The cold mumble finishes first; the sleep balloon comes back after it. */
    if(!m.balloon||m.balloon.kind!=='sleep'&&!m.balloon.words)this.say(m,'sleep',0);
    w.sleeping(a.id);
  }
  /** The tent goes back in the bag and the camp is over, whatever called it off. */
  private packCamp(a:DailyActor,m:Mind,w:DailyWorld){
    if(m.camp?.tent)w.unpitchCamp?.(a.id);
    m.camp=undefined;m.inside=undefined;m.path=undefined;
  }
  /** Camping out, when it is happening or starting: true while the camp drives this one.
   * An adventurer with a tent in the bag sometimes walks far from the village in the
   * evening, pitches the tent and sleeps there even with a house; in the morning the
   * tent is packed and they walk back. Orders, critical needs and a storm outrank it
   * (handled by the caller and below); the day's one productive block is never broken. */
  private camping(a:DailyActor,r:DailyRoutine,m:Mind,w:DailyWorld):boolean{
    if(!m.camp){
      // A camp tent already standing with no camp remembered (an older save) is
      // adopted, so the morning still packs it and walks home.
      const standing=w.campTent?.(a.id);
      if(standing)m.camp={day:w.day,phase:'sleep',at:standing.at,door:standing.door,tent:standing.id};
    }
    if(!m.camp){
      const lead=this.config.camping?.lead??2.5,toBed=(bedtime(r,a.who,w.day)-w.hour+24)%24;
      if(!a.camp||toBed>lead||toBed<.25||asleepAt(r,w.hour,a.who,w.day))return false;
      if(w.weather==='storm'||w.weather!=='clear'&&r.rain!=='stay')return false;
      if(m.talk||m.meet||m.meeting||w.hungry?.(a.id))return false;
      // Never break the day's one productive block to go camping.
      if(m.act?.produce&&m.producedDay!==w.day)return false;
      if(hash(`${a.id}:camp:${w.day}`)>=(a.camp??0))return false;
      if(m.campTried===w.day)return false;
      m.campTried=w.day;
      const spot=w.campSpot?.(a.id);
      if(!spot)return false;
      this.drop(a.id,m);m.balloon=undefined;
      m.camp={day:w.day,phase:'go',at:spot.at,door:spot.door};
    }
    const camp=m.camp;
    // A storm sends even an adventurer home; the tent is packed first.
    if(w.weather==='storm'){this.packCamp(a,m,w);return false;}
    if(camp.phase==='go'){
      m.label='Indo acampar';
      if(!this.walk(a,r,m,w,camp.door))return true;
      if(key(a.cell)!==key(camp.door)){m.camp=undefined;return false;}
      const tent=w.pitchCamp?.(a.id,camp.at);
      if(!tent){m.camp=undefined;return false;}
      camp.tent=tent.id;camp.phase='sleep';m.comfort=tent.comfort;m.path=undefined;
      m.label='Montando a tenda';
      return true;
    }
    if(camp.phase==='sleep'){
      if(!asleepAt(r,w.hour,a.who,w.day)&&(bedtime(r,a.who,w.day)-w.hour+24)%24<=(this.config.camping?.lead??2.5)+1){
        // Pitched before bedtime: the evening is spent by the tent.
        m.label='Acampando';m.inside=undefined;
        return true;
      }
      if(!asleepAt(r,w.hour,a.who,w.day)){
        // Morning (or a tent adopted in daylight): pack up and walk back.
        if(m.asleep){m.asleep=false;m.balloon=undefined;if(m.comfort!==undefined)w.rested?.(a.id,m.comfort);}
        this.packCamp(a,m,w);
        m.camp={...camp,phase:'return',tent:undefined};
        return this.camping(a,r,m,w);
      }
      if(key(a.cell)!==key(camp.door)&&!m.asleep){
        m.label='Indo dormir';
        if(!this.walk(a,r,m,w,camp.door))return true;
      }
      m.asleep=true;m.inside=camp.tent;m.label='Dormindo na tenda';
      /* The cold mumble finishes first; the sleep balloon comes back after it. */
      if(!m.balloon||m.balloon.kind!=='sleep'&&!m.balloon.words)this.say(m,'sleep',0);
      w.sleeping(a.id);
      return true;
    }
    // Walking back: the routine takes over again once home ground is reached.
    if(asleepAt(r,w.hour,a.who,w.day)){m.camp=undefined;return false;}
    const home=this.anchor(a);
    if(this.inRoutine(a,a.cell)){m.camp=undefined;return false;}
    m.label='Voltando para a vila';
    if(this.walk(a,r,m,w,home)&&key(a.cell)!==key(home))m.camp=undefined;
    return !!m.camp;
  }
  /** Home is what a night is measured from; without one, where the character is. */
  private inRange(a:DailyActor,p:Point){return near(a.home?.cell??a.cell,p)<=(this.config.nightRange??30);}
  /** The base a routine is measured from: house, shelter or bed, campfire, else here. */
  private anchor(a:DailyActor){return a.home?.cell??a.base??a.cell;}
  private inRoutine(a:DailyActor,p:Point){return near(this.anchor(a),p)<=(this.config.routineRange??48);}
  private fires(){return Object.entries(this.config.places).filter(([,p])=>p.objectType==='campfire').map(([name])=>name);}
  private byFire(w:DailyWorld,p:Point){return this.fires().some(name=>w.spots(name).some(f=>near(p,f)<=WARM));}
  /** Where to wait out a night without a bed: by a campfire close enough, else at home, else right here. */
  private shelter(a:DailyActor,m:Mind,w:DailyWorld):Point|undefined{return this.pick(a,m,w,this.fires(),0)?.cell??a.home?.cell;}
  /** Under its own roof or by a fire. In a project without campfires there is no cold. */
  private warm(a:DailyActor,w:DailyWorld){return !this.fires().length||!!this.minds.get(a.id)?.inside||!!a.home&&near(a.cell,a.home.cell)===0||this.byFire(w,a.cell);}
  /** Cold now: truly asleep, or awake with no bed waiting out its own night,
   *  away from roof and fire. The scheduled hours alone never make it cold,
   *  so a nocturnal resident up in the daytime is warm; walking to bed is
   *  not cold yet, lying down outside or waiting without a bed is. */
  private coldNow(a:DailyActor,r:DailyRoutine,m:Mind,w:DailyWorld){
    return (m.asleep||!!m.awake)&&asleepAt(r,w.hour,a.who,w.day)&&!m.upDay&&!this.warm(a,w);
  }
  /** Its own bed at home, or else the best thing free within reach of the night; without needs, the ground where it stands. */
  private bed(a:DailyActor,w:DailyWorld):{cell:Point;comfort?:number}|undefined{
    if(!w.beds)return {cell:a.home?.cell??a.cell};
    const reach=(p:Point)=>key(p)===key(a.cell)||!!findPath(a.cell,q=>q.x===p.x&&q.y===p.y,w.map.width,w.map.height,w.occupied,w.collision.canStep,true);
    if(a.home?.comfort!==undefined&&reach(a.home.cell))return {cell:a.home.cell,comfort:a.home.comfort};
    return w.beds().filter(b=>this.inRange(a,b.cell)).filter(b=>key(b.cell)===key(a.cell)||!w.occupied.has(key(b.cell))&&w.collision.passable(b.cell))
      .sort((x,y)=>y.comfort-x.comfort||Number(this.byFire(w,y.cell))-Number(this.byFire(w,x.cell))||near(a.cell,x.cell)-near(a.cell,y.cell)).find(b=>reach(b.cell));
  }
  /** One step towards `goal`; true once there, or when it cannot be reached. */
  private walk(a:DailyActor,r:DailyRoutine,m:Mind,w:DailyWorld,goal:Point):boolean{
    if(key(a.cell)===key(goal))return true;
    const every=ticksPerStep(a.speed);m.clock+=a.boost??1;
    if(m.clock<every)return false;
    const next=m.path?.[0],end=m.path?.at(-1);
    if(!next||!end||key(end)!==key(goal)||near(next,a.cell)!==1||w.occupied.has(key(next))){
      const {width,height,materials}=w.map,is=(p:Point)=>p.x===goal.x&&p.y===goal.y;
      let path:Point[]|null=null;
      if(r.avoid&&materials){
        const off=new Set(w.occupied);materials.forEach((t,i)=>{if(t.includes(r.avoid!))off.add(key({x:i%width,y:Math.floor(i/width)}));});
        off.delete(key(goal));path=findPath(a.cell,is,width,height,off,w.collision.canStep,true);
      }
      path??=findPath(a.cell,is,width,height,w.occupied,w.collision.canStep,true);
      if(!path?.length){m.path=undefined;return true;}
      m.path=path;
    }
    if(w.move(a.id,m.path![0])){m.clock=Math.min(every,m.clock-every);m.path!.shift();}else m.path=undefined;
    return false;
  }
  /** A cell to stand on for the first of these places that exists on the map.
   * `besideOnly` (chatting to it) keeps to its left or right on the same row: above
   * hides behind it, below hides it, and either way the talk cannot be seen. */
  private pick(a:DailyActor,m:Mind,w:DailyWorld,places:readonly string[],apart:number,besideOnly=false):{cell:Point;target:Point;steps:number}|undefined{
    for(const place of places){
      // A campfire only draws those who live, or are, close to it.
      const fire=this.config.places[place]?.objectType==='campfire';
      const targets=w.spots(place).filter(p=>this.inRoutine(a,p)&&(!fire||this.inRange(a,p))).sort((x,y)=>near(a.cell,x)-near(a.cell,y)).slice(0,4);
      const start=Math.floor(hash(`${a.id}:${place}:${m.turns}`)*targets.length);
      for(let i=0;i<targets.length;i++){
        const target=targets[(start+i)%targets.length],d=1+apart;
        const sides=(besideOnly?[[-d,0],[d,0]]:[[0,d],[-d,0],[d,0],[0,-d],[-d,d],[d,d]]).map(([dx,dy])=>({x:target.x+dx,y:target.y+dy}));
        const cell=[...(apart||besideOnly?[]:[target]),...sides].find(p=>p.x>=0&&p.y>=0&&p.x<w.map.width&&p.y<w.map.height&&w.collision.passable(p)&&!w.occupied.has(key(p)));
        if(cell){const path=key(cell)===key(a.cell)?[]:findPath(a.cell,p=>p.x===cell.x&&p.y===cell.y,w.map.width,w.map.height,w.occupied,w.collision.canStep,true);
          if(path)return {cell,target,steps:path.length};}
      }
    }
  }
  /** The nearest other resident around that is up. */
  private other(a:DailyActor,w:DailyWorld,want:(o:DailyActor)=>boolean=()=>true){
    return w.actors.filter(o=>o.id!==a.id&&!this.minds.get(o.id)?.asleep&&this.inRoutine(a,o.cell)&&want(o)).sort((x,y)=>near(a.cell,x.cell)-near(a.cell,y.cell))[0];
  }
  /** A free cell next to someone that can be walked to; chatting keeps to the sides. */
  private beside(a:DailyActor,w:DailyWorld,target:Point,besideOnly=false,avoid?:Point):{cell:Point;steps:number}|undefined{
    for(const [dx,dy] of besideOnly?[[-1,0],[1,0]]:[[-1,0],[1,0],[0,1],[0,-1]]){
      const p={x:target.x+dx,y:target.y+dy};
      if(p.x<0||p.y<0||p.x>=w.map.width||p.y>=w.map.height||avoid&&key(p)===key(avoid))continue;
      if(key(p)===key(a.cell))return {cell:p,steps:0};
      if(!w.collision.passable(p)||w.occupied.has(key(p)))continue;
      const path=findPath(a.cell,q=>q.x===p.x&&q.y===p.y,w.map.width,w.map.height,w.occupied,w.collision.canStep,true);
      if(path)return {cell:p,steps:path.length};
    }
  }
  private choose(a:DailyActor,r:DailyRoutine,m:Mind,w:DailyWorld){
    const period=periodAt(r,w.hour);m.periodFrom=period.from;
    let list=period.activities;
    const feeling=w.feeling?.(a.id),own=r.quirks;
    // Day theme: one choice for the whole day in this period, never yesterday's theme.
    const themes=[...new Set(list.map(x=>x.theme).filter(Boolean))] as string[];
    if(themes.length>1){
      const raw=(day:number)=>themes[Math.floor(hash(`${a.who}:theme:${period.from}:${day}`)*themes.length)];
      let theme=raw(1);for(let day=2;day<=w.day;day++){const next=raw(day);theme=next===theme?themes[(themes.indexOf(next)+1)%themes.length]:next;}
      list=list.filter(x=>!x.theme||x.theme===theme);
    }
    // At most one productive block a day; upset, full stock or a missing
    // ingredient (`uses`, checked now, not on arrival) turns it into plain life.
    const canWork=(x:Activity)=>!x.produce||(m.producedDay!==w.day&&feeling!=='upset'
      &&!(x.produce.stockBelow!==undefined&&(w.stock?.(x.produce.item)??0)>=x.produce.stockBelow)
      &&(!x.produce.uses||((w.available??w.stock)?.(x.produce.uses.item)??0)>=x.produce.uses.count));
    if(list.some(x=>!canWork(x))&&list.some(canWork))list=list.filter(canWork);
    ++m.turns;
    // Walking budget: real seconds left in this period (and before bedtime).
    const secPerHour=(w.dayLengthMs??24*60000)/24/1000;
    const froms=[...new Set(r.periods.map(p=>p.from))].sort((x,y)=>x-y);
    const nextFrom=froms.find(f=>f>w.hour)??froms[0]+24;
    const toBed=(bedtime(r,a.who,w.day)-w.hour+24)%24;
    const leftSec=Math.max(0,Math.min(nextFrom-w.hour,toBed||24))*secPerHour;
    // Only the upset keep to themselves: by the fire they sit away from the others.
    const apartOf=(x:Activity)=>feeling==='upset'?x.apart??(x.at.some(p=>this.config.places[p]?.objectType==='campfire')?2:0):0;
    type Spot={cell:Point;target:Point;steps:number};
    const spotOf=(x:Activity):Spot|undefined=>{
      if(x.seek){const who=this.other(a,w),side=who&&this.beside(a,w,who.cell,!!x.chat);
        return side?{cell:side.cell,target:who!.cell,steps:side.steps}:undefined;}
      return x.at.length?this.pick(a,m,w,x.at,apartOf(x),!!x.chat):undefined;
    };
    // An activity only enters the draw with a place that exists, inside the
    // routine radius, reachable by a real path, and near enough that the walk
    // fits the period and the stay: nobody crosses the island for ten seconds,
    // and a productive block must still finish before the period turns.
    const evaluate=(x:Activity):{act:Activity;spot?:Spot;steps:number}|undefined=>{
      if(!x.at.length&&!x.seek)return {act:x,steps:0};
      const spot=spotOf(x);if(!spot)return undefined;
      const walk=spot.steps*ticksPerStep(a.speed)*.3/(a.boost??1),stay=x.stay??12;
      if(walk>30+2*stay)return undefined;
      if(walk+(x.produce&&canWork(x)?stay:Math.min(stay,10))>leftSec)return undefined;
      return {act:x,spot,steps:spot.steps};
    };
    // No reachable place: plain life near base, with an honest label.
    const plain=(x:Activity):Activity=>({...x,label:x.instead??(x.produce?'Folga':'Passeando perto da base'),
      at:[],seek:undefined,produce:undefined,meal:undefined,rest:undefined,chat:undefined,swim:undefined});
    const candidates=list.map(evaluate).filter((c):c is NonNullable<typeof c>=>!!c);
    // Distance weighs against a place: near the base wins over far away.
    const weightOf=(c:{act:Activity;steps:number})=>(c.act.weight??1)*(w.heat&&c.act.swim?3:1)/(1+c.steps/12);
    let chosen:{act:Activity;spot?:Spot;steps:number}|undefined;
    if(candidates.length){
      let roll=hash(`${a.id}:act:${m.turns}`)*candidates.reduce((s,c)=>s+weightOf(c),0);
      chosen=candidates.find(c=>(roll-=weightOf(c))<0)??candidates[0];
    }
    let act=chosen?.act??plain(list[0]),spot=chosen?.spot;
    if(!canWork(act))act={...act,label:act.instead??'Folga',produce:undefined};
    const override=m.next??(feeling==='upset'?own?.upset:feeling==='content'&&own?.content&&hash(`${a.id}:quirk:${m.turns}`)<.5?own.content:undefined);
    if(override){m.next=undefined;const got=evaluate(override);
      act=got?.act??plain(override);spot=got?.spot;
      if(!canWork(act))act={...act,label:act.instead??'Folga',produce:undefined};}
    let goal=spot?.cell;
    // A stroll to the market only ever replaces plain leisure: never work,
    // a meal, rest, a nap or a chat, and at most once a day.
    const leisure=!act.produce&&!act.meal&&!act.rest&&!act.nap&&!act.chat&&!act.seek;
    if(leisure&&m.marketDay!==w.day){
      const shop=w.market?.(a.id);
      if(shop&&this.inRoutine(a,shop.cell)){
        const path=key(shop.cell)===key(a.cell)?[]:findPath(a.cell,q=>q.x===shop.cell.x&&q.y===shop.cell.y,w.map.width,w.map.height,w.occupied,w.collision.canStep,true);
        const walk=(path?.length??Infinity)*ticksPerStep(a.speed)*.3/(a.boost??1);
        if(path&&walk<=30+32&&walk+10<=leftSec){
          act={label:shop.label,at:[],stay:16};goal=shop.cell;spot=undefined;
          m.market={site:shop.site};m.marketDay=w.day;m.target=undefined;
        }
      }
    }
    for(let i=0;!goal&&i<8;i++){
      const p={x:a.cell.x+Math.floor(hash(`${a.id}:x:${m.turns}:${i}`)*13)-6,y:a.cell.y+Math.floor(hash(`${a.id}:y:${m.turns}:${i}`)*13)-6};
      if(p.x>=0&&p.y>=0&&p.x<w.map.width&&p.y<w.map.height&&this.inRoutine(a,p)&&w.collision.passable(p)&&!w.occupied.has(key(p)))goal=p;
    }
    m.act=act;m.goal=goal??a.cell;m.target=spot?.target;m.path=undefined;m.left=undefined;m.half=undefined;
  }
  private live(a:DailyActor,r:DailyRoutine,m:Mind,w:DailyWorld){
    // A change of heart is acted on at once.
    const feeling=w.feeling?.(a.id);
    if(feeling!==m.felt){m.felt=feeling;if(r.quirks?.content||r.quirks?.upset)m.act=undefined;}
    if(r.quirks?.hungry&&this.n-(m.nagged??-1e9)>Math.round(240*SECOND)){
      const who=this.other(a,w,o=>!!w.hungry?.(o.id));
      if(who){m.nagged=this.n;const side=this.beside(a,w,who.cell);
        if(side){m.act={label:'Vendo quem está com fome',at:[],stay:8,says:[r.quirks.hungry]};m.goal=side.cell;m.target=who.cell;m.path=undefined;m.left=undefined;m.half=undefined;}}
    }
    // Late for a block: skip it and enter the current one, never catch up.
    if(m.act&&m.periodFrom!==undefined&&periodAt(r,w.hour).from!==m.periodFrom){m.act=undefined;m.goal=m.target=undefined;m.path=undefined;m.left=undefined;m.chatAt=undefined;m.market=undefined;}
    if(!m.act)this.choose(a,r,m,w);
    const act=m.act!;m.label=act.label;
    if(m.left===undefined){
      const there=this.walk(a,r,m,w,m.goal!);
      if(act.fickle&&m.path){m.half??=Math.floor(m.path.length/2);if(m.path.length>3&&m.path.length<=m.half){this.say(m,'text',8,'Ah, mudei de ideia!');m.act=undefined;return;}}
      if(!there)return;
      // Chatting only counts beside the thing talked to, on its row: if the side cell
      // was taken on the way, pick again instead of talking from above or below it.
      if(act.chat&&m.target&&!(a.cell.y===m.target.y&&Math.abs(a.cell.x-m.target.x)===(act.apart??0)+1)){m.act=undefined;m.goal=m.target=undefined;m.path=undefined;return;}
      m.left=Math.round((act.stay??12)*SECOND);
      // Buying happens on arrival, and only really there: a market that
      // turned unreachable on the way is a stroll, with nothing charged.
      if(m.market){const site=m.market.site;m.market=undefined;if(key(a.cell)===key(m.goal!))w.bought?.(a.id,site);}
      if(m.target)w.face(a.id,act.back?faceTo(m.target,a.cell):faceTo(a.cell,m.target));
      const careKey=m.turns+':'+act.label;
      if((act.meal||act.rest)&&m.cared!==careKey){m.cared=careKey;w.care?.(a.id,act.meal?'meal':'rest');}
      if(act.nap)this.say(m,'sleep',m.left);
      else if(act.says?.length)this.say(m,'text',10,act.says[Math.floor(hash(a.id+':say:'+m.turns)*act.says.length)]);
      // Dotted balloon from the moment he settles beside it (after any opening line).
      if(act.chat&&m.target)m.chatAt=this.n+(act.says?.length?10:0);
    }
    if(act.chat&&m.target){
      // Keep facing it in profile while the talk goes on.
      w.face(a.id,act.back?faceTo(m.target,a.cell):faceTo(a.cell,m.target));
      if(!m.balloon&&this.n>=(m.chatAt??0)){this.say(m,'dots',TURN);m.chatAt=this.n+TURN+4;}
    }
    if(--m.left<=0){
      // Productive only at a real place that exists, once a day, small yield to shared stock.
      if(act.produce&&m.target&&m.producedDay!==w.day&&w.produce?.(a.id,act.produce))m.producedDay=w.day;
      m.act=undefined;m.balloon=undefined;m.chatAt=undefined;}
  }
  /** A sign said to someone, over the head for a moment. */
  private sign(id:string,text:string){const m=this.mind(id);if(!m.asleep){m.chat={kind:'text',text,seq:++this.seq,talk:true};m.chatLeft=TURN;}}
  private sociable(w:DailyWorld,a:DailyActor){return w.person?.(a.id)?.sociable??3;}
  /** What `a` brings up, and how `b` takes it: the weather and the belly come first, then what `a` cares about. */
  private subject(a:DailyActor,b:DailyActor,w:DailyWorld,seed:string):{topic:string;reaction:string}|undefined{
    if(w.weather!=='clear')return {topic:'🌧️',reaction:'❓'};
    if(w.hungry?.(a.id))return {topic:'🍽️',reaction:'😢'};
    const topics=this.config.topics??[],mine=w.person?.(a.id)?.interests??{};
    const list=topics.filter(t=>mine[t.id]),total=list.reduce((s,t)=>s+Math.abs(mine[t.id]),0);
    let roll=hash(seed)*total;const t=list.find(x=>(roll-=Math.abs(mine[x.id]))<0);if(!t)return;
    const theirs=w.person?.(b.id)?.interests?.[t.id]??0;
    return {topic:t.icon,reaction:theirs>=2?'❤️':theirs===1?'😊':theirs<=-2?'💢':'❓'};
  }
  /** Side by side at work, or crossing paths: a few signs, and nobody stops. */
  private passing(w:DailyWorld){
    if(this.n%20)return;
    const up=w.actors.filter(a=>{const m=this.minds.get(a.id);return !!this.config.routines[a.who]&&!!m&&!m.asleep&&!m.talk&&!m.meet&&!m.inside&&!m.chat&&!m.balloon;});
    const taken=new Set<string>(),working=(a:DailyActor)=>a.ordered||!a.free;
    for(const a of up)for(const b of up){
      if(a.id>=b.id||taken.has(a.id)||taken.has(b.id))continue;
      const far=Math.abs(a.cell.x-b.cell.x)+Math.abs(a.cell.y-b.cell.y),together=working(a)||working(b);
      if(far>(together?6:3))continue;
      const pair=a.id+'|'+b.id;
      if(this.n-(this.crossed.get(pair)??-1e9)<(together?1500:600))continue;
      if([w.bond?.(a.who,b.who),w.bond?.(b.who,a.who)].includes('desafeto')||w.sore?.(a.id,b.id))continue;
      const [from,to]=this.sociable(w,a)>=this.sociable(w,b)?[a,b]:[b,a];
      if(hash(pair+':side:'+this.n)>=.12*this.sociable(w,from))continue;
      this.crossed.set(pair,this.n);taken.add(a.id);taken.add(b.id);
      const said=together?this.subject(from,to,w,pair+':'+this.n):undefined;
      if(said&&w.chatted?.(from.id,to.id)){this.sign(from.id,'💥');this.later.push({at:this.n+TURN+PAUSE,id:to.id,text:'💢'});}
      else if(said){this.sign(from.id,said.topic);this.later.push({at:this.n+TURN+PAUSE,id:to.id,text:said.reaction});}
      else{this.sign(from.id,'👋');this.later.push({at:this.n+TURN+PAUSE,id:to.id,text:'👋'});}
    }
  }
  private cancelMeeting(pair:string){
    const meeting=this.meetings.get(pair);if(!meeting)return;
    this.meetings.delete(pair);
    for(const id of [meeting.a,meeting.b]){const m=this.mind(id);if(m.meeting===pair){m.meeting=undefined;m.act=undefined;m.goal=m.target=undefined;m.path=undefined;m.left=undefined;}}
  }
  /** RD09: a planned meeting is one shared commitment. Both walk to a real
   * place; an order, a critical need, sleep, rain they dislike or the end of
   * the window cancels it for both, with no penalty and no catch-up. */
  private meetingTick(a:DailyActor,r:DailyRoutine,m:Mind,w:DailyWorld):boolean{
    const meeting=m.meeting&&this.meetings.get(m.meeting);
    if(!meeting){m.meeting=undefined;return false;}
    const otherId=meeting.a===a.id?meeting.b:meeting.a;
    const other=w.actors.find(x=>x.id===otherId),om=other&&this.minds.get(otherId);
    if(meeting.day!==w.day||w.hour>=meeting.until||(w.weather!=='clear'&&r.rain!=='stay')){this.cancelMeeting(m.meeting!);return false;}
    if(!other||!om)return true; // on another map: the commitment waits, it does not vanish
    if(!other.free||other.ordered||om.asleep){this.cancelMeeting(m.meeting!);return false;}
    if(meeting.phase==='talk'){
      if(!m.talk){this.cancelMeeting(m.meeting!);return false;}
      return false; // converse() drives it
    }
    m.label='Indo ao encontro';
    const cell=meeting.cells[a.id];
    if(!cell||this.walk(a,r,m,w,cell)&&key(a.cell)!==key(cell)){this.cancelMeeting(m.meeting!);return false;}
    const otherCell=meeting.cells[otherId];
    if(key(a.cell)===key(cell)&&otherCell&&key(other.cell)===key(otherCell)){
      meeting.phase='talk';
      const talk=a.id+'|'+otherId;
      this.talks.set(talk,{a:meeting.a,b:meeting.b,t:0,turns:6});
      m.talk=om.talk=talk;m.balloon=om.balloon=undefined;m.act=om.act=undefined;
      return false;
    }
    m.act={label:'Esperando no encontro',at:[]};m.left=undefined;
    return true;
  }
  private planMeetings(w:DailyWorld){
    if(this.n%20)return;
    const free=w.actors.filter(a=>{const r=this.config.routines[a.who],m=this.minds.get(a.id);
      return !!r&&a.free&&!a.ordered&&!!m&&!m.asleep&&!m.talk&&!m.meet&&!m.meeting&&!m.inside&&!m.camp
        &&!asleepAt(r,w.hour,a.who,w.day)&&!(w.weather!=='clear'&&r.rain!=='stay')&&!w.hungry?.(a.id);});
    const taken=new Set<string>();
    for(const a of free)for(const b of free){
      if(a.id>=b.id||taken.has(a.id)||taken.has(b.id))continue;
      const pair=a.id+'|'+b.id;
      if(this.meetings.has(pair)||w.sore?.(a.id,b.id))continue;
      const bond=[w.bond(a.who,b.who),w.bond(b.who,a.who)];
      const chance=Math.max(...bond.map(x=>({desafeto:0,rival:0,conhecido:.08,colega:.2,mentor:.3,aprendiz:.3,amigo:.5,familia:.7,paixonite:.6,'melhor-amigo':.8,namorado:.8,casado:.8}[x])));
      if(!chance)continue;
      // One roll per pair and period of the day: refusing or missing it does not retry all day.
      const period=Math.floor(w.hour/6);
      if(hash(`meet:${pair}:${w.day}:${period}`)>=chance)continue;
      // Both must accept: feeling and sociability, never forced.
      const accepts=(x:DailyActor)=>{const f=w.feeling?.(x.id);
        return hash(`accept:${x.id}:${pair}:${w.day}:${period}`)<(f==='upset'?.1:f==='content'?.95:.7)*Math.min(1,this.sociable(w,x)/3);};
      if(!accepts(a)||!accepts(b))continue;
      // A real place both can reach inside their routine radius.
      let best:{place:string;target:Point;cells:Record<string,Point>;far:number}|undefined;
      for(const place of Object.keys(this.config.places)){
        for(const target of w.spots(place).slice(0,6)){
          if(!this.inRoutine(a,target)||!this.inRoutine(b,target))continue;
          const ca=this.beside(a,w,target),cb=ca&&this.beside(b,w,target,false,ca.cell);
          if(!ca||!cb||key(ca.cell)===key(cb.cell))continue;
          const far=ca.steps+cb.steps;
          // The walk there and back must fit before either bedtime.
          const secPerHour=(w.dayLengthMs??24*60000)/24/1000;
          const left=Math.min(...[a,b].map(x=>{const r=this.config.routines[x.who];return ((bedtime(r,x.who,w.day)-w.hour+24)%24)*secPerHour;}));
          if(far*ticksPerStep(a.speed)*.3>left)continue;
          if(!best||far<best.far)best={place,target,cells:{[a.id]:ca.cell,[b.id]:cb.cell},far};
        }
      }
      if(!best)continue;
      const meeting:Meeting={a:a.id,b:b.id,place:best.place,target:best.target,cells:best.cells,day:w.day,phase:'go',until:Math.min(24,(period+1)*6+2)};
      this.meetings.set(pair,meeting);
      for(const x of [a,b]){const m=this.mind(x.id);this.drop(x.id,m);m.meeting=pair;taken.add(x.id);}
    }
  }
  private encounters(w:DailyWorld){
    if(this.n%20)return;
    const free=w.actors.filter(a=>{const r=this.config.routines[a.who],m=this.minds.get(a.id);return !!r&&a.free&&!a.ordered&&!!m&&!m.asleep&&!m.talk&&!m.meet&&!m.meeting&&!m.inside&&!m.camp&&!asleepAt(r,w.hour,a.who,w.day)&&!(w.weather!=='clear'&&r.rain!=='stay');});
    const taken=new Set<string>();
    for(const a of free)for(const b of free){
      if(a.id>=b.id||taken.has(a.id)||taken.has(b.id)||near(a.cell,b.cell)>30)continue;
      const pair=a.id+'|'+b.id;
      if(this.n-(this.met.get(pair)??-1e9)<300||w.sore?.(a.id,b.id))continue;
      const eager=(x:DailyActor)=>{const f=w.feeling?.(x.id);return f==='content'?1.3:f==='upset'?.3:1;};
      const chance=Math.max(MEET[w.bond(a.who,b.who)],MEET[w.bond(b.who,a.who)])*eager(a)*eager(b)*(this.sociable(w,a)+this.sociable(w,b))/6;
      // Passing close by is when most talks start.
      if(hash(pair+':'+this.n)>=chance*(near(a.cell,b.cell)<=4?.6:.15))continue;
      taken.add(a.id);taken.add(b.id);this.met.set(pair,this.n);
      const am=this.mind(a.id),bm=this.mind(b.id);this.drop(a.id,am);this.drop(b.id,bm);
      am.meet=b.id;bm.act={label:'Esperando para conversar',at:[]};bm.left=Math.round(60*SECOND);bm.goal=b.cell;
    }
  }
  private approach(a:DailyActor,r:DailyRoutine,m:Mind,w:DailyWorld){
    const other=w.actors.find(x=>x.id===m.meet),om=other&&this.minds.get(other.id);
    if(!other||!om||!other.free||other.ordered||om.asleep){m.meet=undefined;if(om)om.act=undefined;return;}
    m.label=m.play?.label??'Indo conversar';
    if(Math.abs(a.cell.x-other.cell.x)+Math.abs(a.cell.y-other.cell.y)===1){
      const talk=a.id+'|'+other.id;
      this.talks.set(talk,{a:a.id,b:other.id,t:0,turns:m.play?.signs.length??4+Math.floor(hash(talk+this.n)*5),play:m.play});m.play=undefined;
      m.meet=undefined;m.talk=om.talk=talk;m.balloon=om.balloon=undefined;return;
    }
    const beside=[[0,1],[-1,0],[1,0],[0,-1]].map(([dx,dy])=>({x:other.cell.x+dx,y:other.cell.y+dy}))
      .filter(p=>w.collision.passable(p)&&!w.occupied.has(key(p))).sort((x,y)=>near(a.cell,x)-near(a.cell,y))[0];
    // Cannot get there: gives up.
    if(!beside||this.walk(a,r,m,w,beside)&&key(a.cell)!==key(beside)){m.meet=undefined;om.act=undefined;}
  }
  /** Called for both sides each tick; the first one drives the talk. */
  private converse(a:DailyActor,m:Mind,w:DailyWorld){
    const t=this.talks.get(m.talk!),other=t&&w.actors.find(x=>x.id===(t.a===a.id?t.b:t.a));
    if(!t||!other||!other.free||other.ordered){this.drop(a.id,m);return;}
    m.label=t.play?.label??'Conversando';w.face(a.id,faceTo(a.cell,other.cell));
    if(a.id!==t.a)return;
    /* One balloon, then quiet while it crumples, then the other's. */
    if(t.t%(TURN+PAUSE)===0){
      const turn=t.t/(TURN+PAUSE);
      if(turn>=t.turns&&t.play){const play=t.play;this.drop(a.id,m);
        if(play.then)for(const id of [a.id,other.id])this.mind(id).next={label:play.then.label,at:play.then.at,stay:20};
        play.done();return;}
      if(turn>=t.turns){this.drop(a.id,m);
        if(w.chatted?.(a.id,other.id)){this.sign(a.id,'💥');this.later.push({at:this.n+TURN+PAUSE,id:other.id,text:'💢'});}else{w.cheer(a.id);w.cheer(other.id);}
        return;}
      const speaker=this.mind(turn%2?t.b:t.a),listener=this.mind(turn%2?t.a:t.b);
      listener.balloon=undefined;
      // In threes: an opening, a subject, and how it lands.
      const mine=turn%2?other:a,theirs=turn%2?a:other;
      if(t.play){listener.balloon=undefined;this.say(turn%2?this.mind(t.b):this.mind(t.a),'text',TURN,t.play.signs[turn]);t.t++;return;}
      if(turn%3===1)t.said=this.subject(mine,theirs,w,m.talk+':'+turn);
      const sign=turn%3===1?t.said?.topic:turn%3===2?t.said?.reaction:undefined;
      this.say(speaker,sign?'text':'dots',TURN,sign);
    }
    t.t++;
  }
}
