/** A market residents shop at for themselves, with money of their own.
 * The player builds it and stocks it; in free time a resident may walk over,
 * pay from their purse into the community till, and eat, drink, carry or keep
 * what they bought. Nobody is punished for not buying, having no money, or
 * finding the shelf empty: the visit is still a stroll and a chat.
 * Pure rules and data only; the game owns purses, stock and walking. */
import * as z from 'zod';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/),int=z.number().int();
/** What the buyer does with it: holds it, eats it, drinks it, keeps it, or keeps it to give away. */
export const MARKET_USES=['hand','eat','drink','keep','gift'] as const;
export type MarketUse=typeof MARKET_USES[number];
export const marketProductSchema=z.strictObject({
  item:id,
  /** What a resident pays from their own purse. */
  price:int.min(0).max(999999),
  /** What stocking one costs the community till when it is not already in stock. Absent: only stocked from what the community has. */
  cost:int.min(0).max(999999).optional(),
  use:z.enum(MARKET_USES),
  /** Most of these the shelf holds at once. */
  capacity:int.min(1).max(999).optional()
});
export type MarketProduct=z.infer<typeof marketProductSchema>;
export const marketSchema=z.strictObject({
  /** Currency residents pay in; absent: the project's first currency. */
  currency:id.optional(),
  /** Opening hours, game hours; absent: always open while residents are up. */
  from:z.number().min(0).lt(24).optional(),to:z.number().min(0).lt(24).optional(),
  products:z.array(marketProductSchema).min(1).max(60)
});
export type Market=z.infer<typeof marketSchema>;
/** Stock on each market's shelf, by building site, then by item. */
export const marketStockSchema=z.record(z.string().min(1).max(100),z.record(id,int.min(0).max(999999)));
export type MarketStock=z.infer<typeof marketStockSchema>;
export const marketOpen=(m:Market,hour:number)=>m.from===undefined||m.to===undefined||(m.from<=m.to?hour>=m.from&&hour<m.to:hour>=m.from||hour<m.to);
export type MarketChoice={product:MarketProduct;weight:number};
/** What this resident might buy here, best first. Empty when nothing fits:
 * no money, an empty shelf, or a full bag only shorten the list, never punish.
 * `taste` is 2 for a favourite, 1 liked, 0 neutral, -1 disliked (never bought);
 * `hungry` is 0..1 (1 starving) and lifts food and drink; `share` is how much
 * of the purse one treat may take (see pockets.ts), so a saver keeps to cheap
 * things unless it is a favourite. */
export function marketChoices(m:Market,stock:Readonly<Record<string,number>>,purse:number,
  opts:{taste?:(item:string)=>number;hungry?:number;share?:number;bagRoom?:(item:string)=>boolean}={}):MarketChoice[]{
  const cap=opts.share===undefined?Infinity:Math.max(0,Math.floor(purse*opts.share));
  return m.products.flatMap(product=>{
    if((stock[product.item]??0)<1||product.price>purse)return [];
    const taste=opts.taste?.(product.item)??0;
    if(taste<0)return [];
    if(product.price>cap&&taste<2)return [];
    // Eaten and drunk on the spot need no bag room; the rest is carried.
    if(product.use!=='eat'&&product.use!=='drink'&&opts.bagRoom&&!opts.bagRoom(product.item))return [];
    const food=product.use==='eat'||product.use==='drink'?1+(opts.hungry??0)*2:1;
    return [{product,weight:(1+taste*2)*food/(1+product.price/100)}];
  }).sort((a,b)=>b.weight-a.weight);
}
/** One weighted pick; `roll` is 0..1 from the caller's deterministic stream. */
export function pickMarket(choices:readonly MarketChoice[],roll:number):MarketProduct|undefined{
  if(!choices.length)return undefined;
  let left=Math.min(.999999,Math.max(0,roll))*choices.reduce((s,c)=>s+c.weight,0);
  return (choices.find(c=>(left-=c.weight)<0)??choices[0]).product;
}
/** The mood a market gives, positive only: stocked and open is already good,
 * having been today is better. Never negative, whatever the purse holds. */
export const marketMood=(stocked:boolean,visitedToday:boolean)=>visitedToday?50:stocked?25:0;
