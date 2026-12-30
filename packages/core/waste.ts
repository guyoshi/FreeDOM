/** Reusable rubbish state. The island supplies art, recipes and when refuse is produced. */
import * as z from 'zod';
const int=z.number().int().min(0).max(100000);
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
  bag:z.string().regex(/^[a-z][a-z0-9-]*$/).default('saco-lixo')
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
  seq:int.default(0)
});
export type Waste=z.infer<typeof wasteSchema>;
export const noWaste=():Waste=>({bins:{},bags:{},routes:{},eating:{},seq:0});
export const distance=(a:{x:number;y:number},b:{x:number;y:number})=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
export const isHomeBin=(item:string)=>/^lixeira_(madeira|bambu|concha|cristal|cogumelo|nautico|coral|dourado)$/.test(item);
export const binKey=(x:number,y:number)=>x+','+y;
export const homeBinContent=(h:{binWaste?:Record<string,number>},x:number,y:number)=>h.binWaste?.[binKey(x,y)]??0;
