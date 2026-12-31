/** Raw material that comes back: removed scenery grows again after some days, and new pieces
 * turn up each day on chosen ground. Which ones, where and how often is project data. */
import * as z from 'zod';
import {Random} from './random.ts';
const ref=z.string().regex(/^[\w-]+:[\w-]+$/);
/** One ground material, or several that count the same. */
const ground=z.union([ref,z.array(ref).min(1).max(20)]);
export const lies=(on:string|readonly string[],material:string|undefined)=>!!material&&(typeof on==='string'?on===material:on.includes(material));
export const renewalSchema=z.strictObject({
  /** Scenery (pack:prop) that returns to its own spot `days` after being taken. */
  regrow:z.array(z.strictObject({props:z.array(ref).min(1).max(32),days:z.number().int().min(1).max(60)})).max(16).optional(),
  /** New pieces each day on cells of this ground material, never more than `max` lying around. */
  drops:z.array(z.strictObject({prop:ref,on:ground,perDay:z.number().int().min(1).max(64),max:z.number().int().min(1).max(256),
    /** Pieces scattered over the map when a new game starts, counting any the map already has. */
    initial:z.number().int().min(0).max(256).optional(),
    /** A guaranteed floor lying around: dawn tops it up even when chance, stock or perDay would not. */
    floor:z.number().int().min(0).max(256).optional(),
    /** Percent of mornings on which any turns up; 100 when left out. */ chance:z.number().int().min(1).max(100).optional(),
    /** Only on cells this close to one of these pieces of scenery: cones under pines, shoots by the bamboo. */
    near:z.strictObject({props:z.array(ref).min(1).max(32),radius:z.number().int().min(1).max(8)}).optional(),
    /** Months of the project's calendar it turns up, from 1. */ months:z.array(z.number().int().min(1).max(24)).min(1).max(24).optional(),
    /** Fewer of these appear while the player already keeps plenty of `item`: with `at` or more in store, none. */
    less:z.strictObject({item:z.string().min(1).max(80),at:z.number().int().min(1).max(100000)}).optional()})
    .refine(d=>(d.floor??0)<=d.max&&(d.initial??0)<=d.max,{message:'initial/floor não passam do max'})).max(64).optional(),
  /** A felled tree of these kinds returns `days` later where it stood, or, if that spot was taken,
   * as a `young` one close by that is grown `youngDays` after. */
  trees:z.array(z.strictObject({props:z.array(ref).min(1).max(32),young:ref,days:z.number().int().min(1).max(60),youngDays:z.number().int().min(1).max(60),
    /** Looks between `young` and full grown, one after the other over `youngDays`. */ stages:z.array(ref).max(8).optional()})).max(16).optional(),
  /** A floor per group of tree kinds. With this, felled trees leave no stump and do not return on
   * their spot: when fewer than `base` + `perResident` × residents stand, young ones sprout at dawn
   * by where the map had one, always of that same kind, up to `perDay` per resident. */
  forest:z.array(z.strictObject({props:z.array(ref).min(1).max(32),base:z.number().int().min(0).max(5000),perResident:z.number().int().min(0).max(200),perDay:z.number().int().min(1).max(64)})).max(8).optional(),
  /** Pieces that show up at nightfall and are gone by morning if nobody took them. */
  night:z.array(z.strictObject({prop:ref,on:ground,perNight:z.number().int().min(1).max(64),max:z.number().int().min(1).max(256),
    /** Times as many under a full moon. */ fullMoon:z.number().int().min(1).max(8).optional(),/** Colour of its glow. */ glow:z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
    /** Worth money: it sparkles and the player takes it with a click. */ money:z.strictObject({currency:z.string().min(1).max(32),amount:z.number().int().min(1).max(100)}).optional(),
    /** The ones left at dawn are seen being buried by a crab. */ crab:z.boolean().optional()})).max(16).optional(),
  /** Beach finds left on the exposed sand when the tide is low, washed away when it rises. */
  tide:z.array(z.strictObject({prop:ref,on:ground,perTide:z.number().int().min(1).max(64),max:z.number().int().min(1).max(256)})).max(16).optional(),
  /** What a felled tree leaves behind. It, and a young tree, give way to anything built there. */
  stumps:z.array(ref).max(16).optional()
});
export const felledSchema=z.array(z.strictObject({map:z.string(),x:z.number().int().min(0),y:z.number().int().min(0),prop:ref,day:z.number().int().min(0),stump:z.string(),
  young:z.strictObject({id:z.string(),x:z.number().int().min(0),y:z.number().int().min(0),day:z.number().int().min(0)}).optional()})).max(10000);
export type Felled=z.infer<typeof felledSchema>[number];
/** Scenery that gives way to whatever is built on its cell. */
export const yields=(rules:Renewal|undefined,p:{pack:string;prop:string})=>{const r=p.pack+':'+p.prop;return !!rules&&(!!rules.stumps?.includes(r)||!!rules.trees?.some(t=>t.young===r||t.stages?.includes(r)));};
export type Renewal=z.infer<typeof renewalSchema>;
/** The moon is full one night in eight. */
export const fullMoon=(day:number)=>day%8===4;
/** Same seed, same spots: a reloaded day is not a new roll. */
/** Whether an occasional drop happens today. Same seed, same answer. */
export const happens=(seed:string,chance=100)=>new Random(0,seed+':chance').nextUint32()%100<chance;
/** Cells within `radius` of any of these points, as indexes of the map. */
export function cellsNear(points:readonly {x:number;y:number}[],radius:number,width:number,height:number):Set<number>{
  const out=new Set<number>();
  for(const p of points)for(let y=Math.max(0,p.y-radius);y<=Math.min(height-1,p.y+radius);y++)for(let x=Math.max(0,p.x-radius);x<=Math.min(width-1,p.x+radius);x++)out.add(y*width+x);
  return out;
}
export function pickCells(seed:string,free:readonly number[],count:number):number[]{
  const stream=new Random(0,seed),pool=[...free],out:number[]=[];
  while(out.length<count&&pool.length){const i=stream.nextUint32()%pool.length;out.push(pool[i]);pool[i]=pool[pool.length-1];pool.pop();}
  return out;
}
/** Like pickCells, but pieces keep a little distance from each other when the ground allows:
 * scattered over the island, not in a heap. Falls back to any free cell rather than fewer. */
export function pickSpreadCells(seed:string,free:readonly number[],count:number,width:number,gap=3):number[]{
  const order=pickCells(seed,free,free.length),out:number[]=[];
  for(const i of order){
    if(out.length>=count)break;
    const x=i%width,y=Math.floor(i/width);
    if(out.every(j=>Math.max(Math.abs(j%width-x),Math.abs(Math.floor(j/width)-y))>gap))out.push(i);
  }
  for(const i of order){if(out.length>=count)break;if(!out.includes(i))out.push(i);}
  return out;
}
/** Starter raw material for a project that already drops loose wood and pebbles on its beach:
 * plenty scattered over the island at the start, a slower trickle after, and a floor that
 * always comes back so the first tools can never be locked away. Installed in memory, like
 * the tide finds, so an older project file gains it without being rewritten; a rule that
 * already says its own initial/floor is left alone. */
export function installStarterDrops(project:{packs?:{id:string;materials?:{id:string;blocked?:boolean}[];props?:{id:string}[]}[];settings?:{renewal?:Renewal}}):void{
  const drops=project.settings?.renewal?.drops;if(!drops?.length)return;
  const land=(project.packs??[]).flatMap(p=>(p.materials??[])
    .filter(m=>!m.blocked&&/(grama|terra|floresta|areia|chao|grass|dirt|forest|sand)/.test(m.id)&&!/(caminho|path|agua|water|rio|mar|lago)/.test(m.id))
    .map(m=>p.id+':'+m.id));
  const wanted:[string,string,number][]=[['galho','madeira',42],['seixo','pedra',42]];
  for(const [prop,item,initial] of wanted){
    const rule=drops.find(d=>d.prop.endsWith(':'+prop));
    if(!rule||rule.initial!==undefined||rule.floor!==undefined)continue;
    rule.initial=initial;rule.floor=12;rule.perDay=Math.min(rule.perDay,3);rule.max=Math.max(rule.max,48);
    rule.less??={item,at:60};
    if(land.length)rule.on=[...new Set([...(Array.isArray(rule.on)?rule.on:[rule.on]),...land])].slice(0,20);
  }
}
