/** Fishing: which cells are water, where to stand, how long a cast takes and whether it catches.
 * Skill determines catch success; species weights, water, month, hour and weather determine what is caught. */
import {Random} from './random.ts';
import type {Point,Scene} from './model.ts';
import type {Waters} from './rules.ts';
import type {Weather} from './weather.ts';

export const FISH_ITEM='peixe',FISH_SKILL='pesca',BAG_SLOTS=9,MAX_CASTS=5;
/** Ticks: throwing the line and fighting the fish. The wait between them varies. */
export const CAST_TICKS=8,REEL_TICKS=14;
const WATER=/(^|:)(agua|água|rio|mar|lago|water)([-_].*)?$/i;

export function isWater(scene:Scene,cell:Point):boolean{
  if(cell.x<0||cell.y<0||cell.x>=scene.width||cell.y>=scene.height)return false;
  const i=cell.y*scene.width+cell.x,over=scene.overlays?.[i];
  // A path or bridge painted over the water covers it.
  return over?WATER.test(over):WATER.test(scene.materials?.[i]||scene.tiles[i]||'');
}

const candidates=new WeakMap<object,{river:Point[];other:Point[]}>();
/** The places where the fish are today: water near a bank, a few in fresh water, far apart. They move every day. */
export function hotspots(scene:Scene,day:number,count:number):Point[]{
  const key:object=scene.materials??scene.tiles;
  let found=candidates.get(key);
  if(!found){
    candidates.set(key,found={river:[],other:[]});
    for(let y=1;y<scene.height-1;y++)for(let x=1;x<scene.width-1;x++){
      if(!isWater(scene,{x,y})||scene.overlays?.[y*scene.width+x])continue;
      // The line reaches it from the bank.
      if(![[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>[1,2].some(k=>{const p={x:x+dx*k,y:y+dy*k};return p.x>=0&&p.y>=0&&p.x<scene.width&&p.y<scene.height&&!isWater(scene,p);})))continue;
      (/:rio$/.test(scene.materials?.[y*scene.width+x]??'')?found.river:found.other).push({x,y});
    }
  }
  const random=new Random(day*7919+17,'zona-de-pesca'),out:Point[]=[];
  for(let i=0;i<count*40&&out.length<count;i++){
    const list=(out.length<Math.ceil(count/3)&&i<count*10&&found.river.length)||!found.other.length?found.river:found.other;
    if(!list.length)break;
    const cell=list[random.nextUint32()%list.length];
    if(out.every(p=>Math.hypot(p.x-cell.x,p.y-cell.y)>=14))out.push({x:cell.x,y:cell.y});
  }
  return out;
}

/** Every place to stand next to water, best first: line closest to the clicked cell, then the shorter walk. */
export function shores(scene:Scene,clicked:Point,from:Point,passable:(p:Point)=>boolean,
  /** Boards over water (the fishing pier), where one may stand. */ deck:(p:Point)=>boolean=()=>false):{stand:Point;water:Point}[]{
  const out:{stand:Point;water:Point;score:number}[]=[];
  for(let y=0;y<scene.height;y++)for(let x=0;x<scene.width;x++){
    // In the water only where one already is (wading) or on the pier: nobody walks into the sea to fish.
    if(!passable({x,y})||isWater(scene,{x,y})&&!deck({x,y})&&!(x===from.x&&y===from.y))continue;
    for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]){
      const water={x:x+dx,y:y+dy};if(!isWater(scene,water)||deck(water))continue;
      // The line can be thrown up to two cells further out, straight ahead.
      for(let k=1;k<3;k++){const next={x:x+dx*(k+1),y:y+dy*(k+1)};
        if(isWater(scene,next)&&Math.abs(next.x-clicked.x)+Math.abs(next.y-clicked.y)<Math.abs(water.x-clicked.x)+Math.abs(water.y-clicked.y)){water.x=next.x;water.y=next.y;}else break;}
      const near=Math.abs(water.x-clicked.x)+Math.abs(water.y-clicked.y);
      out.push({stand:{x,y},water,score:near*1000+Math.abs(x-from.x)+Math.abs(y-from.y)});
    }
  }
  return out.sort((a,b)=>a.score-b.score);
}

const roll=(seq:number,cast:number,agent:string,what:string)=>new Random(seq*1009+cast,what+':'+agent).nextUint32();
export const waitTicks=(seq:number,cast:number,agent:string)=>6+roll(seq,cast,agent,'espera')%14;
export const castTicks=(seq:number,cast:number,agent:string)=>CAST_TICKS+waitTicks(seq,cast,agent)+REEL_TICKS;
export const catchChance=(level:number)=>Math.min(.92,.45+.08*level);
export const catches=(seq:number,cast:number,agent:string,level:number,bonus=0)=>roll(seq,cast,agent,'pesca')%1000<Math.max(.05,Math.min(.97,catchChance(level)+bonus))*1000;
export function catchSpecies(seq:number,cast:number,agent:string,species?:readonly {item:string;weight:number}[]){
  if(!species?.length)return FISH_ITEM;
  let n=roll(seq,cast,agent,'especie')%species.reduce((sum,s)=>sum+s.weight,0);
  for(const s of species){if(n<s.weight)return s.item;n-=s.weight;}
  return species[0].item;
}
/** Junk catches (an old boot, a tyre) made lighter by `percent`; the rest of the table stays as it is. */
export function weighJunk<T extends {item:string;weight:number;junk?:true}>(species:T[]|undefined,percent=100):T[]|undefined{
  if(!species||percent>=100)return species;
  return species.map(s=>(s.junk?{...s,weight:Math.max(1,Math.round(s.weight*percent/100))}:s) as T);
}
/** The lines picked by `pick` weigh `percent` of what they weighed (worded as a share: 50 halves, 125 a quarter more). */
export function weighSome<T extends {item:string;weight:number}>(species:T[]|undefined,percent:number,pick:(s:T)=>boolean):T[]|undefined{
  if(!species||percent===100)return species;
  return species.map(s=>pick(s)?{...s,weight:Math.max(1,Math.round(s.weight*percent/100))}:s);
}
/** The named water a cell belongs to, if any. */
export const areaAt=(waters:readonly Waters[]|undefined,map:string,cell:Point,material?:string)=>
  waters?.find(w=>w.map===map&&cell.x>=w.x&&cell.y>=w.y&&cell.x<w.x+w.w&&cell.y<w.y+w.h&&(!w.in||!!material&&w.in.includes(material)))?.id;
type Conditions={in?:string[];hours?:[number,number];areas?:string[];months?:number[];weather?:Weather[];rare?:true};
/** Where and when a line is thrown, besides the water and the hour. */
export type Surroundings={area?:string;month?:number;weather?:Weather;/** True while the water is in its rare state (`waters[].rare`). */rare?:boolean};
/** Which lines of a catch table bite in this water at this hour. A map without named grounds has them all,
 * but a fish of a named water only bites there; a game without calendar or weather ignores those conditions.
 * A line marked `rare` only bites while the water is in its rare state. */
export function biting<T extends Conditions>(species:readonly T[]|undefined,water:string|undefined,hour:number,around:Surroundings={}){
  const now=([from,to]:[number,number])=>from<=to?hour>=from&&hour<to:hour>=from||hour<to;
  return species?.filter(s=>(!s.in||!water||s.in.includes(water))&&(!s.hours||now(s.hours))&&(!s.areas||!!around.area&&s.areas.includes(around.area))
    &&(!s.months||!around.month||s.months.includes(around.month))&&(!s.weather||!around.weather||s.weather.includes(around.weather))
    &&(!s.rare||!!around.rare));
}
/** Whether a named water is in its rare state at this day and hour. Stable: the same day and hour
 * always answer the same, so a reloaded game sees the same water turned. */
export function waterRare(w:{id:string;rare?:{chance:number;hours?:number}},day:number,hour:number,seed=''):boolean{
  const r=w.rare;if(!r)return false;
  const span=r.hours??1,perDay=Math.ceil(24/span),period=Math.floor(day)*perDay+Math.floor(hour/span);
  let h=2166136261;const key=seed+':'+w.id+':'+period;
  for(let i=0;i<key.length;i++)h=Math.imul(h^key.charCodeAt(i),16777619);
  h^=h>>>13;h=Math.imul(h,0x5bd1e995);h^=h>>>15;
  return ((h>>>0)/4294967296)*100<r.chance;
}
export type FishingPhase={phase:'cast'|'wait'|'reel';t:number;water:Point;item:string};
