/** Gatherings the player schedules at a place: a date, who was invited and what each one answered.
 * The engine is generic; places, kinds, hours and odds come from `settings.gatherings`. */
import * as z from 'zod';
import {findPath} from './pathfinding.ts';
import {ticksPerStep} from './behavior.ts';
import {key} from './model.ts';
import type {Point,Scene} from './model.ts';
import type {Collision} from './collision.ts';
import type {Direction} from './game.ts';

const id=z.string().regex(/^[a-z][a-z0-9_-]*$/),int=z.number().int(),hour=int.min(0).max(23),odds=z.number().min(0).max(1),words=z.array(z.string().min(1).max(24)).max(32);
const share=int.min(0).max(1000);
export const gatheringsSchema=z.strictObject({
  /** How many days ahead one can be set, and the fewest days between two that happen. */
  daysAhead:int.min(1).max(60).default(7),everyDays:int.min(0).max(60).default(3),
  hours:z.strictObject({from:hour,to:hour,first:hour}).default({from:8,to:22,first:20}),
  /** How long one lasts, how early the player is warned and how late someone may be, in game hours. */
  length:z.number().min(.5).max(8).default(2),warn:z.number().min(0).max(6).default(1),late:z.number().min(0).max(4).default(.5),
  refuse:z.strictObject({usual:odds,sociable:odds,reserved:odds,/** A friend also invited multiplies the chance by this. */ friend:odds,
    sociableTraits:words,reservedTraits:words,/** A mood under this share answers like a reserved one. */ upsetUnder:odds})
    .default({usual:.1,sociable:.05,reserved:.2,friend:.5,sociableTraits:[],reservedTraits:[],upsetUnder:.35}),
  /** What it does to mood: going, accepting and being kept at work, being left out. */
  mood:z.strictObject({went:share,kept:share,left:share}).default({went:200,kept:120,left:40}),
  places:z.array(z.strictObject({id,name:z.string().min(1).max(40),icon:z.string().min(1).max(8),/** Objects of this type accept it. */ objectType:id,
    kinds:z.array(z.strictObject({id,name:z.string().min(1).max(40),icon:z.string().min(1).max(8),/** Balloons while it goes on. */ says:z.array(z.string().min(1).max(8)).min(1).max(12)})).min(1).max(8)})).min(1).max(12)
});
export type GatheringRules=z.infer<typeof gatheringsSchema>;
export const gatheringSchema=z.strictObject({
  mapId:z.string(),x:int.min(0),y:int.min(0),place:id,kind:id,day:int.min(1),hour,
  /** Who was invited, and whether each one is coming. */ replies:z.record(z.string(),z.boolean()),
  started:z.boolean().optional(),/** Those kept at work were already counted. */ counted:z.boolean().optional(),
  /** Who got there. */ present:z.array(z.string()).max(500).optional()
});
export const gatheringsSaveSchema=z.strictObject({next:gatheringSchema.optional(),/** Day of the last one that happened. */ last:int.min(1).optional()});
export type Gathering=z.infer<typeof gatheringSchema>;
export type GatheringsSave=z.infer<typeof gatheringsSaveSchema>;
export type GatheringPlan={mapId:string;x:number;y:number;place:string;kind:string;day:number;hour:number;invited:string[]};

export type GatheringHost={
  day:number;hour:number;
  /** Everybody who could be invited. */ people():string[];
  traits(id:string):readonly string[];/** Share from 0 to 1. */ mood(id:string):number;friends(a:string,b:string):boolean;
  /** Has a task going on that the player did not set aside. */ working(id:string):boolean;
  cheer(id:string,n:number):void;upset(id:string,n:number):void;
  /** Two who were there together; true when they ended up fighting. */
  mingle(a:string,b:string):boolean;
};
export type GatheringWorld={map:Scene;collision:Collision;occupied:Set<string>;
  actors:{id:string;cell:Point;speed?:number;boost?:number}[];
  move(id:string,to:Point):boolean;face(id:string,dir:Direction):void};
type Balloon={kind:'text'|'dots';text?:string;seq:number};

const hash=(text:string)=>{let h=2166136261;for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;return (h>>>0)/4294967296;};
const near=(a:Point,b:Point)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
const at=(day:number,h:number)=>(day-1)*24+h;
/** How long an answer stays over a head, and how often someone at a gathering speaks, in turns. */
const REPLY=33,SPEAK=24,SAY=8,/** Quiet turns between two balloons, while the first crumples away. */PAUSE=2;
/** Standing this close to the place counts as being there. */
const THERE=4;

export class Gatherings{
  readonly rules:GatheringRules;
  private state:GatheringsSave;
  private balloons=new Map<string,Balloon&{left:number}>();
  /** One balloon at a time over the whole gathering: the rest wait their turn. */
  private queue:{who:string;balloon:Balloon&{left:number}}[]=[];private pause=0;
  private walking=new Map<string,{clock:number;path?:Point[];goal?:Point}>();
  private seq=0;private beat=0;
  constructor(rules:GatheringRules,saved?:GatheringsSave){this.rules=rules;this.state=saved?structuredClone(saved):{};}
  save():GatheringsSave|undefined{return this.state.next||this.state.last?structuredClone(this.state):undefined;}
  get next():Gathering|undefined{return this.state.next&&structuredClone(this.state.next);}
  /** First day a new one may be set for. */
  firstDay(today:number){return Math.max(today,this.state.last?this.state.last+this.rules.everyDays:today);}
  /** Where the next one stands: waiting, close enough to warn, or going on. */
  phase(host:{day:number;hour:number}):'waiting'|'soon'|'now'|undefined{
    const n=this.state.next;if(!n)return;const left=at(n.day,n.hour)-at(host.day,host.hour);
    return left<=0?'now':left<=this.rules.warn?'soon':'waiting';
  }
  private enqueue(who:string,balloon:Balloon&{left:number}){
    if(this.balloons.has(who)||this.queue.some(q=>q.who===who))return;
    if(!this.balloons.size&&!this.pause)this.balloons.set(who,balloon);
    else this.queue.push({who,balloon});
  }
  private odds(host:GatheringHost,who:string,invited:readonly string[]){
    const r=this.rules.refuse,traits=host.traits(who);
    const base=host.mood(who)<r.upsetUnder||traits.some(t=>r.reservedTraits.includes(t))?r.reserved:traits.some(t=>r.sociableTraits.includes(t))?r.sociable:r.usual;
    return invited.some(o=>o!==who&&host.friends(who,o))?base*r.friend:base;
  }
  /** Sets one, or changes the one already set. Returns who is coming. Answers already given are kept. */
  plan(host:GatheringHost,p:GatheringPlan):Record<string,boolean>{
    const old=this.state.next,place=this.rules.places.find(x=>x.id===p.place);
    if(old?.started)throw Error('O evento já começou.');
    if(!place?.kinds.some(k=>k.id===p.kind))throw Error('Este lugar não aceita esse evento.');
    const {from,to}=this.rules.hours;
    if(!Number.isInteger(p.hour)||p.hour<from||p.hour>to)throw Error(`Escolha um horário entre ${from}:00 e ${to}:00.`);
    if(!Number.isInteger(p.day)||p.day>host.day+this.rules.daysAhead)throw Error('Longe demais.');
    if(p.day<this.firstDay(host.day))throw Error('Ainda é cedo para outro evento.');
    if(at(p.day,p.hour)<=at(host.day,host.hour))throw Error('Esse horário já passou.');
    const people=new Set(host.people()),invited=[...new Set(p.invited)].filter(i=>people.has(i));
    if(!invited.length)throw Error('Convide pelo menos um morador.');
    const replies:Record<string,boolean>={};
    for(const who of invited){
      const kept=old?.replies[who];
      replies[who]=kept??hash(`${p.day}:${p.hour}:${p.place}:${who}`)>=this.odds(host,who,invited);
      if(kept===undefined)this.enqueue(who,{kind:'text',text:replies[who]?'✓':'✕',seq:--this.seq,left:REPLY});
    }
    this.state.next={mapId:p.mapId,x:p.x,y:p.y,place:p.place,kind:p.kind,day:p.day,hour:p.hour,replies};
    return {...replies};
  }
  /** Calls it off. It does not count towards the days between gatherings. */
  cancel(){if(this.state.next?.started)throw Error('O evento já começou.');delete this.state.next;this.balloons.clear();this.queue=[];this.pause=0;this.walking.clear();}
  /** Accepted and may still be asked to stop. */
  coming():string[]{return Object.entries(this.state.next?.replies??{}).filter(([,yes])=>yes).map(([who])=>who);}
  /** On the way to it or there, right now. */
  attending(who:string,host:{day:number;hour:number}){return !!this.state.next?.started&&this.phase(host)==='now'&&!!this.state.next.replies[who];}
  /** One turn. Returns those who have just been called, so their routine can be set aside. */
  tick(host:GatheringHost):string[]{
    this.beat++;
    for(const [who,b] of this.balloons)if(--b.left<=0){this.balloons.delete(who);this.pause=PAUSE;}
    if(!this.balloons.size&&this.pause>0)this.pause--;
    if(!this.balloons.size&&!this.pause&&this.queue.length){
      const next=this.queue.shift()!;this.balloons.set(next.who,next.balloon);}
    const n=this.state.next;if(!n)return [];
    const now=at(host.day,host.hour),start=at(n.day,n.hour),mood=this.rules.mood;
    if(now<start)return [];
    if(now>=start+this.rules.length){
      const present=n.present??[];
      for(const who of present)host.cheer(who,mood.went);
      // Time together: each pair there gets one more talk, and some still fall out.
      for(let i=0;i<present.length;i++)for(let j=i+1;j<present.length;j++)if(host.mingle(present[i],present[j]))
        for(const who of [present[i],present[j]])this.enqueue(who,{kind:'text',text:'💥',seq:--this.seq,left:REPLY*2});
      // Never started (the clock jumped over it): it simply did not happen.
      if(n.started)this.state.last=n.day;
      delete this.state.next;this.walking.clear();return [];
    }
    let called:string[]=[];
    if(!n.started){
      n.started=true;called=this.coming();
      const reserved=this.rules.refuse.reservedTraits;
      for(const who of host.people())if(!(who in n.replies)&&!host.traits(who).some(t=>reserved.includes(t)))host.upset(who,mood.left);
    }
    if(!n.counted&&now>=start+this.rules.late){
      n.counted=true;
      for(const who of this.coming())if(host.working(who)){host.upset(who,mood.kept);this.enqueue(who,{kind:'text',text:'💢',seq:--this.seq,left:REPLY*2});}
    }
    return called;
  }
  /** Walks those who are free to their places around it, and lets them talk. */
  gather(world:GatheringWorld){
    const n=this.state.next;if(!n?.started)return;
    const icons=this.rules.places.find(p=>p.id===n.place)?.kinds.find(k=>k.id===n.kind)?.says??[],target={x:n.x,y:n.y};
    const {width,height}=world.map,free=(p:Point)=>p.x>=0&&p.y>=0&&p.x<width&&p.y<height&&world.collision.passable(p);
    // Seats in two rings around the place, the same for the whole gathering.
    const seats=[2,3].flatMap(r=>[[0,r],[-r,0],[r,0],[0,-r],[-r,r],[r,r],[-r,-r],[r,-r]].map(([dx,dy])=>({x:n.x+dx,y:n.y+dy}))).filter(free);
    const order=this.coming().sort();
    for(const a of world.actors){
      if(!n.replies[a.id])continue;
      const seat=seats[order.indexOf(a.id)%Math.max(1,seats.length)];if(!seat)continue;
      if(key(a.cell)!==key(seat)){
        const m=this.walking.get(a.id)??{clock:0};this.walking.set(a.id,m);
        const every=ticksPerStep(a.speed);m.clock+=a.boost??1;
        if(m.clock<every)continue;
        if(!m.path?.length||!m.goal||key(m.goal)!==key(seat)||near(m.path[0],a.cell)!==1||world.occupied.has(key(m.path[0]))){
          m.goal=seat;m.path=findPath(a.cell,p=>p.x===seat.x&&p.y===seat.y,width,height,world.occupied,world.collision.canStep,true)??undefined;
        }
        const next=m.path?.[0];
        if(next){if(world.move(a.id,next)){m.clock=0;m.path!.shift();}else m.path=undefined;continue;}
        // No way to the seat: standing close enough will do.
        if(near(a.cell,target)>THERE)continue;
      }
      const dx=target.x-a.cell.x,dy=target.y-a.cell.y;
      world.face(a.id,Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down'));
      if(!(n.present??=[]).includes(a.id))n.present.push(a.id);
      const turn=this.beat+Math.floor(hash(a.id)*SPEAK);
      if(icons.length&&turn%SPEAK===0&&!this.balloons.size&&!this.queue.length){
        const i=Math.floor(hash(a.id+':'+turn)*(icons.length+1));
        this.enqueue(a.id,i<icons.length?{kind:'text',text:icons[i],seq:--this.seq,left:SAY}:{kind:'dots',seq:--this.seq,left:SAY});
      }
    }
  }
  balloon(who:string):Balloon|undefined{const b=this.balloons.get(who);return b&&{kind:b.kind,seq:b.seq,...(b.text?{text:b.text}:{})};}
}
