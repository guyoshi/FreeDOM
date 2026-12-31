/** Someone of the cast who is not on the island yet comes by boat, camps by the beach and
 *  leaves again unless given what they ask for: an item or a small mission done there.
 *  Data and pure rules; the view only draws. */
import * as z from 'zod';
import {goalSchema} from './milestones.ts';
import type {Goal} from './milestones.ts';
const point=z.strictObject({x:z.number(),y:z.number()});
const hour=z.number().min(0).lt(24),int=z.number().int().min(1),ref=z.string().regex(/^[\w-]+:[\w-]+$/);
const wishSchema=z.strictObject({item:z.string().min(1),count:int});
export const spotSchema=z.strictObject({id:z.string().min(1),/** Reachable before anyone has joined. */ early:z.boolean().optional(),
  from:point,shore:point,land:point,camp:point});
export const visitorsSchema=z.strictObject({
  /** Day of the first boat. */ first:int.default(2),hour:hour.default(9),stayDays:int.default(3),leaveHour:hour.default(3),
  /** Days until the next boat after someone leaves or joins. */ again:int.default(3),
  tent:ref,fire:ref,boats:z.strictObject({up:ref,down:ref,left:ref,right:ref}),
  /** What must be true for a boat to come; without it, nothing. */
  needs:z.strictObject({emptyHouse:z.boolean().optional(),food:int.optional()}).optional(),
  /** What the boat may ask for: an item to hand over, or a mission done on the island. */
  wishes:z.array(wishSchema).max(32).optional(),missions:z.array(goalSchema).max(32).optional(),
  spots:z.array(spotSchema).min(1).max(32)})
  .refine(r=>!!(r.wishes?.length||r.missions?.length),{message:'O visitante precisa pedir um item ou uma missão.'});
export const visitSchema=z.strictObject({who:z.string(),spot:z.string(),day:int,
  /** One of the two is asked, never both. */ wish:wishSchema.optional(),mission:goalSchema.optional()})
  .refine(v=>!!v.wish!==!!v.mission,{message:'A visita pede um item ou uma missão, não os dois.'});
export const visitsSchema=z.strictObject({now:visitSchema.optional(),/** Announced by a note: comes on the next boat. */ promised:z.string().optional(),next:int,joined:z.number().int().min(0)});
/** Optional authored visitor dialogue pack, served from the project's media/dialogues/visitors.json. */
export const VISITOR_DIALOGUE_PATH='dialogues/visitors.json';
export const VISITOR_LINES=['meet','waiting','later','join','leave'] as const;
export const visitorDialogueSchema=z.strictObject({meet:z.string().min(1).max(240),waiting:z.string().min(1).max(240),later:z.string().min(1).max(240),join:z.string().min(1).max(240),leave:z.string().min(1).max(240)});
export const visitorDialoguesSchema=z.record(z.string(),visitorDialogueSchema);
export type VisitorDialogues=z.infer<typeof visitorDialoguesSchema>;
export type VisitorLine=typeof VISITOR_LINES[number];
export const visitLine=(pack:VisitorDialogues,who:string,slot:VisitorLine)=>pack[who]?.[slot]??({meet:'Que bom encontrar você! Estou de passagem por aqui.',waiting:'Ainda preciso de uma ajudinha antes de decidir ficar.',later:'Tudo bem, estarei por aqui mais um pouco.',join:'Aceito! Estou tão feliz por poder morar aqui!',leave:'Até a próxima! Foi bom conhecer este lugar.'})[slot];
export type Visitors=z.infer<typeof visitorsSchema>;
export type VisitSpot=z.infer<typeof spotSchema>;
export type Wish=z.infer<typeof wishSchema>;
export type Visit=z.infer<typeof visitSchema>;
export type Visits=z.infer<typeof visitsSchema>;
/** How many things the boat may ask for: item wishes and missions together. */
export const visitAsks=(rules:Visitors)=>(rules.wishes?.length??0)+(rules.missions?.length??0);
/** What is asked today, by draw: a wish item or a mission. */
export function visitAsk(rules:Visitors,draw:number):{wish?:Wish;mission?:Goal}{
  const wishes=rules.wishes??[];
  if(draw>=0&&draw<wishes.length)return {wish:{...wishes[draw]}};
  const mission=rules.missions?.[draw-wishes.length];
  return mission?{mission:structuredClone(mission)}:{};
}
/** A boat may come from `hour` for three hours, so it is never seen arriving in the night. */
export const visitDue=(rules:Visitors,state:Visits,day:number,now:number)=>!state.now&&day>=state.next&&now>=rules.hour&&now<rules.hour+3;
export const visitOver=(rules:Visitors,visit:Visit,day:number,now:number)=>{
  const last=visit.day+rules.stayDays;return day>last||day===last&&now>=rules.leaveHour;
};
/** The tent to the left of the newcomer and the fire to the right. */
export function campProps(rules:Visitors,spot:VisitSpot){
  const piece=(id:string,r:string,dx:number,dy:number)=>{const [pack,prop]=r.split(':');return {id,pack,prop,x:spot.camp.x+dx,y:spot.camp.y+dy};};
  return [piece('visita-tenda',rules.tent,-3,-2),piece('visita-fogueira',rules.fire,1,-1)];
}
type Point={x:number;y:number};
/** A click on the newcomer at the camp or on their boat. */
export function visitorAt(spot:VisitSpot,x:number,y:number):boolean{
  const camp=Math.abs(x-spot.camp.x-.5)<.65&&y>spot.camp.y-.95&&y<spot.camp.y+1.1;
  const boat=x>=spot.shore.x-.2&&x<spot.shore.x+2.2&&y>=spot.shore.y-.2&&y<spot.shore.y+2.2;
  return camp||boat;
}
export type Facing='up'|'down'|'left'|'right';
export const ARRIVAL={sail:6000,ashore:7800,camp:10000,dim:11000,clear:12000,end:15500};
export const DEPARTURE={shore:4000,board:6000,end:12000};
const mix=(a:Point,b:Point,t:number)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const toward=(a:Point,b:Point):Facing=>Math.abs(b.x-a.x)>Math.abs(b.y-a.y)?(b.x>a.x?'right':'left'):(b.y>a.y?'down':'up');
/** The boat comes in, the newcomer steps ashore and walks up; the screen dips and the camp is there. */
export function arrivalFrame(spot:VisitSpot,ms:number){
  const camp=ms>=ARRIVAL.dim,sailed=1-(1-clamp(ms/ARRIVAL.sail))**2,bob=ms<ARRIVAL.sail?Math.sin(ms/260)*.08:0;
  const boat=mix(spot.from,spot.shore,sailed);boat.y+=bob;
  const inland=ms>=ARRIVAL.ashore,t=inland?clamp((ms-ARRIVAL.ashore)/(ARRIVAL.camp-ARRIVAL.ashore)):clamp((ms-ARRIVAL.sail)/(ARRIVAL.ashore-ARRIVAL.sail));
  const actor=ms<ARRIVAL.sail?boat:inland?mix(spot.land,spot.camp,t):mix(spot.shore,spot.land,t);
  const black=camp?1-clamp((ms-ARRIVAL.dim)/(ARRIVAL.clear-ARRIVAL.dim)):clamp((ms-ARRIVAL.camp)/(ARRIVAL.dim-ARRIVAL.camp));
  return {camp,done:ms>=ARRIVAL.end,boat,actor,black,moving:ms>ARRIVAL.sail&&ms<ARRIVAL.camp,
    facing:camp?'down' as Facing:toward(spot.shore,spot.camp),heading:toward(spot.from,spot.shore)};
}
/** Fire out and tent gone at once: the newcomer walks to the boat and sails away. */
export function departureFrame(spot:VisitSpot,ms:number){
  const sailing=ms>=DEPARTURE.board,boat=sailing?mix(spot.shore,spot.from,clamp((ms-DEPARTURE.board)/(DEPARTURE.end-DEPARTURE.board))**2):spot.shore;
  const actor=sailing?boat:ms<DEPARTURE.shore?mix(spot.camp,spot.land,clamp(ms/DEPARTURE.shore)):mix(spot.land,spot.shore,clamp((ms-DEPARTURE.shore)/(DEPARTURE.board-DEPARTURE.shore)));
  return {done:ms>=DEPARTURE.end,boat,actor,moving:!sailing,facing:toward(spot.camp,spot.shore),heading:sailing?toward(spot.shore,spot.from):toward(spot.from,spot.shore)};
}
