/** Buildings the player places as a work site and characters raise over time. Data only, no DOM.
 * Materials come from the builders' own bags, pooled, and are taken when the work starts. */
import * as z from 'zod';
import {HOUSE_SOLID,solidDecor} from './houses.ts';
import type {Houses,Item} from './houses.ts';
import type {Point,Scene} from './model.ts';
import {marketSchema} from './market.ts';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/),int=z.number().int();
export const buildingSchema=z.strictObject({
  id,name:z.string().min(1).max(40),icon:z.string().min(1).max(8),
  /** One line for the build menu detail; absent gets a generic line by use. */
  description:z.string().min(1).max(240).optional(),
  category:z.enum(['casas','producao','fabricacao','estruturas','decoracao']),
  /** Ground it takes, in cells. */
  w:int.min(1).max(8),h:int.min(1).max(8),
  /** How many of these may stand on the island. */
  max:int.min(1).max(999).optional(),
  /** A home: no more of them than residents, plus one waiting for whoever comes next. */
  perResident:z.literal(true).optional(),
  cost:z.array(z.strictObject({item:id,count:int.min(1).max(999)})).max(8),
  /** Game hours one builder needs. */
  hours:z.number().min(.05).max(240),
  /** How many can work at once. */
  builders:int.min(1).max(3),
  /** How many must be there together before the work moves at all. Organic gate: a big station
   * waits for a bigger community instead of a level lock. Defaults to 1. */
  minBuilders:int.min(1).max(3).optional(),
  /** Optional transparent ground art for the unfinished site, drawn within the plan footprint. */
  siteImage:z.string().startsWith('data:image/png;base64,').max(200000).optional(),
  /** Pack prop drawn when it is ready. */
  pack:id,prop:id,
  /** Screen opened by clicking the finished building. */
  opens:z.enum(['warehouse']).optional(),
  /** A small store (a chest): so many places, instead of a whole warehouse. */
  slots:int.min(1).max(999).optional(),
  /** Turns these items into others and into money by itself, one at a time, with nobody working there. */
  recycle:z.strictObject({
    /** Game hours each unit takes. */ hours:z.number().min(.01).max(48),
    items:z.array(z.strictObject({item:id,gives:z.array(z.strictObject({item:id,count:int.min(1).max(99)})).max(4),
      money:z.strictObject({currency:id,amount:int.min(1).max(999)}).optional(),
      /** Only the player puts it in; a resident sent there keeps it. */ byHand:z.literal(true).optional()})).min(1).max(100)
  }).optional(),
  /** A resident's house: drawn from its own choices, with a yard around it. */
  /** A market residents shop at for themselves, stocked by the player (docs/MARKET.md). */
  market:marketSchema.optional(),
  house:z.literal(true).optional(),
  /** A one-resident shelter (a tent): its owner goes in through the front to rest; `inside` is the picture shown when clicked. Not offered in the build menu.
   * `item` is what it becomes in the owner's bag when packed up (and what pitching it spends); absent, the building id itself. */
  shelter:z.strictObject({inside:z.string().startsWith('data:image/png;base64,').max(200000),/** How it is to sleep in, as in the rules' beds. */ comfort:z.number().int().min(-1000).max(1000).optional(),item:id.optional()}).optional()
});
export type Building=z.infer<typeof buildingSchema>;
export const buildSchema=z.strictObject({
  id,building:id,mapId:id,x:int.min(0),y:int.min(0),
  /** Work done and needed, in builder units (10 per turn for the first one). */
  progress:z.number().min(0),total:z.number().min(1),
  paid:z.boolean(),done:z.boolean()
});
/** What each recycling building still has to go through, by site. */
export const recyclingSchema=z.record(z.string(),z.strictObject({queue:z.record(id,int.min(1).max(999999)),progress:z.number().min(0),bags:z.array(z.record(id,int.min(0).max(999))).max(64).optional()}));
export type Recycling=z.infer<typeof recyclingSchema>;
export type Build=z.infer<typeof buildSchema>;
/** First builder 100%, second 70%, third 50%. */
export const BUILD_RATES=[1,.7,.5];
export const BUILD_SKILL='construir';
export type Area={x:number;y:number;w:number;h:number};
export const areaCells=(a:Area):Point[]=>Array.from({length:a.w*a.h},(_,i)=>({x:a.x+i%a.w,y:a.y+Math.floor(i/a.w)}));
/** The solid front part of a building's ground. The back rows are only roof and wall on screen:
 * characters walk behind, and paths or grass may lie under them. */
export const baseOf=(a:Area):Area=>{const back=Math.floor(a.h/2);return {x:a.x,y:a.y+back,w:a.w,h:a.h-back};};
/** Where a building is entered: the cell right below the middle of its front. Always kept free. */
export const doorOf=(a:Area):Point=>({x:a.x+Math.floor(a.w/2),y:a.y+a.h});
/** A free cell touching a side of the area: where a builder stands. */
export const beside=(a:Area,p:Point)=>Math.max(a.x-p.x,0,p.x-(a.x+a.w-1))+Math.max(a.y-p.y,0,p.y-(a.y+a.h-1))===1;
export function missingFor(cost:Building['cost'],bags:readonly Record<string,number>[]):Record<string,number>{
  return Object.fromEntries(cost.map(c=>[c.item,c.count-bags.reduce((n,b)=>n+(b[c.item]??0),0)] as const).filter(x=>x[1]>0));
}
/** The base of sites and finished buildings is solid; finished ones also show their art. */
/** The solid cells of a building standing on `area`. */
export const solidOf=(def:{house?:true},area:Area):Area=>def.house?{x:area.x+HOUSE_SOLID.x,y:area.y+HOUSE_SOLID.y,w:HOUSE_SOLID.w,h:HOUSE_SOLID.h}:baseOf(area);
export function withBuilds(map:Scene,buildings:readonly Building[],builds:readonly Build[],houses?:Houses,items?:readonly Item[],binFill?:Readonly<Record<string,number>>,binCapacity=5):Scene{
  const here=builds.filter(b=>b.mapId===map.id);if(!here.length)return map;
  const blocked=[...map.blocked],packProps=[...map.packProps??[]],taken=new Set(blocked.map(p=>p.x+','+p.y));
  for(const b of here){
    const def=buildings.find(d=>d.id===b.building);if(!def)continue;
    const yard=def.house&&b.done?solidDecor(houses?.homes[b.id],items).map(p=>({x:b.x+p.x,y:b.y+p.y})):[];
    for(const c of [...areaCells(solidOf(def,{...b,w:def.w,h:def.h})),...yard])if(!taken.has(c.x+','+c.y))blocked.push(c);
    if(b.done&&!def.house)packProps.push({id:b.id,pack:def.pack,
      prop:def.id==='lixeira'?((binFill?.[b.id]??0)>=binCapacity?'lixeira-cheia':(binFill?.[b.id]??0)>0?'lixeira-aberta':def.prop):def.prop,
      x:b.x+Math.floor(def.w/2),y:b.y+def.h-1});
  }
  return {...map,blocked,packProps};
}

/** Cross-checks buildable art against its ground plan, so a new station cannot enter a
 * project at the wrong scale or with collision that disagrees with the building.
 * The drawing may rise above the plan (walk behind the top); its width and footprint
 * must match the ground it takes, the base must be solid, and a fabrication building
 * must point at a real work type. Houses draw from their own choices and are skipped. */
export function buildingArtProblems(
  buildings:readonly Building[],
  packs:readonly {id:string;props:readonly {id:string;w:number;h:number;footprint:{w:number;h:number};solid?:boolean;collision?:string;interactionType?:string}[]}[],
  objectTypes:readonly {id:string}[]=[]
):string[]{
  const problems:string[]=[];
  for(const def of buildings){
    if(def.house)continue;
    const pack=packs.find(p=>p.id===def.pack),prop=pack?.props.find(p=>p.id===def.prop);
    if(!prop){problems.push(`${def.name}: arte ${def.pack}/${def.prop} não existe.`);continue;}
    if(prop.w!==def.w)problems.push(`${def.name}: arte com ${prop.w} de largura para terreno de ${def.w}.`);
    if(prop.footprint.w!==def.w||prop.footprint.h!==def.h)
      problems.push(`${def.name}: pegada ${prop.footprint.w}x${prop.footprint.h} para terreno ${def.w}x${def.h}.`);
    if(prop.solid===false||prop.collision==='none'||prop.collision==='pass')
      problems.push(`${def.name}: a base precisa bloquear a passagem.`);
    if(def.category==='fabricacao'){
      if(!prop.interactionType)problems.push(`${def.name}: sem tipo de trabalho ligado à arte.`);
      else if(objectTypes.length&&!objectTypes.some(t=>t.id===prop.interactionType))
        problems.push(`${def.name}: tipo de trabalho ${prop.interactionType} não existe.`);
    }
  }
  return problems;
}
