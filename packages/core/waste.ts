/** Reusable rubbish state. The island supplies art, recipes and when refuse is produced. */
import * as z from 'zod';
const int=z.number().int().min(0).max(100000);
/** What a bag is made of, so a recycling centre can sort it by content. */
export const BAG_CATEGORIES=['organico','fibra','sucata','feito','resto'] as const;
export type BagCategory=typeof BAG_CATEGORIES[number];
const contentRule=z.strictObject({item:z.string().regex(/^[a-z][a-z0-9-]*$/).optional(),per:z.number().int().min(1).max(20).default(2),money:z.number().int().min(1).max(500).optional()});
const contentSchema=z.record(z.enum(BAG_CATEGORIES),contentRule);
export type WasteContentConfig=z.infer<typeof contentSchema>;
/** Default sorting: organic→fertiliser, wood/paper→fibre, stone/glass/metal→scrap, rest→coins. */
export const WASTE_CONTENT_DEFAULTS:WasteContentConfig={
  organico:{item:'adubo',per:2},
  fibra:{item:'fibra',per:2},
  sucata:{item:'sucata',per:2},
  feito:{item:'sucata',per:3},
  resto:{money:1,per:1}
};
/** Rubbish kind (pack:prop) → content category. Unmatched rubbish counts as the rest. */
export function wasteCategory(ref:string):BagCategory{
  const prop=ref.split(':').pop()??ref;
  if(/casca|espinha|queimad|osso|podre|alga|mato|semente/i.test(prop))return 'organico';
  if(/papel|madeira|serragem|tecido|corda|rede/i.test(prop))return 'fibra';
  if(/garrafa|lata|vidro|pneu|anzol|metal|pote|ferro|cobre/i.test(prop))return 'sucata';
  return 'resto';
}
/** How much a bag of this content yields: items to the warehouse/inventory and coins to the till. */
export function contentYield(content:Readonly<Record<string,number>>,config?:WasteContentConfig){
  const cfg=(config&&Object.keys(config).length?config:WASTE_CONTENT_DEFAULTS) as Record<string,{item?:string;per?:number;money?:number}>;
  const fallback=WASTE_CONTENT_DEFAULTS.resto as {item?:string;per?:number;money?:number};
  const gives:{item:string;count:number}[]=[];let money=0;
  for(const [cat,count] of Object.entries(content)){
    if(!count)continue;
    const rule=cfg[cat]??fallback,per=Math.max(1,rule.per??2),n=Math.max(1,Math.ceil(count/per));
    if(rule.item)gives.push({item:rule.item,count:n});
    if(rule.money)money+=n*rule.money;
  }
  return {gives,money};
}
export const wasteRulesSchema=z.strictObject({
  capacity:z.number().int().min(1).max(40).default(5),
  radius:z.number().int().min(1).max(30).default(6),
  homeRadius:z.number().int().min(1).max(30).default(7),
  /** Waste pile visible on the floor, pack:prop. */
  litter:z.array(z.string().regex(/^[a-zA-Z0-9_-]+:[a-zA-Z0-9_-]+$/)).min(1).max(30),
  /** What can wash ashore during a storm. */
  storm:z.array(z.string().regex(/^[a-zA-Z0-9_-]+:[a-zA-Z0-9_-]+$/)).min(1).max(20),
  stormCount:z.number().int().min(1).max(20).default(3),
  /** A recyclable bag recognized by a recycling building. */
  bag:z.string().regex(/^[a-z][a-z0-9-]*$/).default('saco-lixo'),
  /** What each kind of bag content turns into at a recycling centre (per N pieces). */
  content:contentSchema.optional()
});
export type WasteRules=z.infer<typeof wasteRulesSchema>;
const route=z.strictObject({site:z.string(),seq:int});
export const wasteSchema=z.strictObject({
  bins:z.record(z.string(),int).default({}),
  /** One full bag per resident; no recycling centre means it remains with its carrier. */
  bags:z.record(z.string(),int).default({}),
  routes:z.record(z.string(),route).default({}),
  eating:z.record(z.string(),z.boolean()).default({}),
  stormStamp:z.string().optional(),
  /** What each bin holds by category; moved into the bag when the bin fills. */
  binContent:z.record(z.string(),z.record(z.string(),int)).default({}),
  /** What each resident's sealed bag is made of; read by the recycling centre. */
  bagContent:z.record(z.string(),z.record(z.string(),int)).default({}),
  seq:int.default(0)
});
export type Waste=z.infer<typeof wasteSchema>;
export const noWaste=():Waste=>({bins:{},bags:{},routes:{},eating:{},seq:0,binContent:{},bagContent:{}});
export const distance=(a:{x:number;y:number},b:{x:number;y:number})=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
export const isHomeBin=(item:string)=>/^lixeira_(madeira|bambu|concha|cristal|cogumelo|nautico|coral|dourado)$/.test(item);
export const binKey=(x:number,y:number)=>x+','+y;
export const homeBinContent=(h:{binWaste?:Record<string,number>},x:number,y:number)=>h.binWaste?.[binKey(x,y)]??0;

/** Built-in waste capability for a game already containing rubbish art, outdoor
 * bins and recycling. No second island-specific engine and no migration of an
 * eleven-megabyte world file: install the optional configuration in memory. */
import type {Project} from './model.ts';
import type {Rules} from './rules.ts';
export function installWaste(project:Project,rules:Rules):void{
  const settings=project.settings,buildings=project.economy?.buildings,pack=project.packs?.find(p=>p.id==='detritos');
  if(!settings?.houses||!buildings?.some(b=>b.id==='lixeira')||!pack)return;
  settings.waste??={
    capacity:5,radius:6,homeRadius:7,
    litter:['detritos:casca','detritos:embalagem','detritos:espinha','detritos:papel'],
    storm:['mare:garrafa','mare:lata','detritos:papel'],stormCount:3,bag:'saco-lixo',content:WASTE_CONTENT_DEFAULTS
  };
  const names=[['madeira','Madeira',90],['bambu','Bambu',105],['concha','Conchas',25],
    ['cristal','Cristal',35],['cogumelo','Cogumelo',30],['nautico','Náutica',125],
    ['coral','Coral',35],['dourado','Dourada',150]] as const;
  const items=settings.houses.items??=[];
  for(const [id,name,price] of names){
    const key='lixeira_'+id;if(items.some(x=>x.id===key))continue;
    items.push({id:key,name:'Lixeira '+name,w:1,h:1,place:'floor',groups:['Cozinha','Banheiro'],price,
      ...(['concha','cristal','cogumelo','coral'].includes(id)?{currency:'shells'}:{})});
  }
  settings.houses.items=items;
  if(!project.economy!.items.some(i=>i.id==='saco-lixo'))
    project.economy!.items.push({id:'saco-lixo',name:'Saco de lixo',icon:'🗑️',category:'other',price:0,rarity:'comum'});
  const recycler=buildings.find(b=>b.id==='reciclagem')?.recycle;
  if(recycler&&!recycler.items.some(i=>i.item==='saco-lixo'))
    recycler.items.push({item:'saco-lixo',gives:[{item:'adubo',count:1}],money:{currency:'coins',amount:10}});
  for(const prop of pack.props)prop.interactionType??='tag-lixo';
  if(!rules.objectTypes.some(x=>x.id==='tag-lixo'))rules.objectTypes.push({
    id:'tag-lixo',label:'Resíduo no chão',interactions:[{
      id:'recolher',label:'Recolher lixo',work:4,requires:[],
      gives:[{item:'saco-lixo',count:1}],givesTo:'agent',effects:[],cooldown:0,removes:true
    }]
  });
}
