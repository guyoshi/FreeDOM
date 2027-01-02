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
  capacity:int.min(1).max(999).optional(),
  /** Seasons (calendar season ids) it is offered in; absent: all year. In
   * season it is a little cheaper; out of season it is not offered at all. */
  seasons:z.array(id).min(1).max(12).optional(),
  /** Chance, in percent, of being in the rotating assortment each rotation.
   * Absent or 100: always offered (the staples). */
  chance:z.number().min(0).max(100).optional()
});
export type MarketProduct=z.infer<typeof marketProductSchema>;
export const marketSchema=z.strictObject({
  /** Currency residents pay in; absent: the project's first currency. */
  currency:id.optional(),
  /** Opening hours, game hours; absent: always open while residents are up. */
  from:z.number().min(0).lt(24).optional(),to:z.number().min(0).lt(24).optional(),
  /** Days each rotating assortment lasts. Default 1. */
  rotationDays:int.min(1).max(30).optional(),
  /** Most rotating (chance < 100) products offered at once. Absent: no cap. */
  slots:int.min(0).max(60).optional(),
  /** Price drift per game year, in percent: inflation. Default 0. */
  inflation:z.number().min(-50).max(200).optional(),
  /** How far a day's price may wander from the base, in percent. Default 0:
   * prices only move when the game asks them to. */
  swing:z.number().min(0).max(90).optional(),
  /** A sale of the day: each offered product has `chance`% of being `off`% cheaper, at most `max` of them.
   * Same day, same sale — the screen, the resident's choice and a reload all see it alike. */
  promo:z.strictObject({chance:z.number().min(0).max(100),off:int.min(1).max(90),max:int.min(1).max(30).optional()}).optional(),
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

/** How many of each product were sold, by market site: the shop's best sellers. */
export const marketSalesSchema=z.record(z.string().min(1).max(100),z.record(id,int.min(0).max(999999)));
/** One product as offered today: today's price and wholesale cost, and
 * whether it is in today's assortment at all. On sale, `listPrice` is the price before the cut and `promo` its percent. */
export type MarketOffer={product:MarketProduct;price:number;cost?:number;available:boolean;promo?:number;listPrice?:number};
/** Rarer goods wander more and sit a little dearer; common goods stay put. */
const RARITY_FACTOR:Record<string,number>={comum:1,medio:1.15,raro:1.4,lendario:2};
const roll01=(seed:string)=>{let h=2166136261;for(let i=0;i<seed.length;i++)h=Math.imul(h^seed.charCodeAt(i),16777619);
  h^=h>>>13;h=Math.imul(h,0x5bd1e995);h^=h>>>15;return (h>>>0)/4294967296;};
/** Today's assortment and prices, deterministic from the day: the same day
 * always offers the same shelf at the same prices, in the screen, in the
 * resident's choice and after a reload. Staples (no `chance`, or 100) are
 * always there; rotating goods come and go by chance and season, at most
 * `slots` of them. Prices wander by `swing`, sit cheaper in their season,
 * dearer the rarer the item, and drift with yearly `inflation`. */
export function marketOffer(m:Market,ctx:{day:number;season?:string;seed?:string;
  yearDays?:number;rarity?:(item:string)=>string|undefined}):MarketOffer[]{
  const day=Math.max(1,Math.floor(ctx.day)),period=Math.floor((day-1)/(m.rotationDays??1)),
    seed=ctx.seed??'market',swing=(m.swing??0)/100,
    years=(day-1)/Math.max(1,ctx.yearDays??84),drift=Math.pow(1+(m.inflation??0)/100,years);
  const offers:(MarketOffer&{rotating:boolean;rank:number})[]=m.products.map(product=>{
    const inSeason=!product.seasons||!ctx.season||product.seasons.includes(ctx.season),
      chance=product.chance??100,
      rotating=chance<100,
      picked=!rotating||roll01(`${seed}:pick:${period}:${product.item}`)*100<chance,
      rarity=RARITY_FACTOR[ctx.rarity?.(product.item)??'comum']??1,
      wander=1+(roll01(`${seed}:price:${day}:${product.item}`)*2-1)*swing,
      seasonFactor=product.seasons&&ctx.season&&inSeason?.9:1,
      factor=drift*rarity*wander*seasonFactor;
    return {product,available:inSeason&&picked,
      price:Math.max(0,Math.round(product.price*factor)),
      ...(product.cost===undefined?{}:{cost:Math.max(0,Math.round(product.cost*factor))}),
      rotating,rank:roll01(`${seed}:rank:${period}:${product.item}`)};
  });
  if(m.slots!==undefined){
    const rotating=offers.filter(o=>o.available&&o.rotating).sort((a,b)=>a.rank-b.rank);
    for(const o of rotating.slice(m.slots))o.available=false;
  }
  // Today's sale: some of what is offered comes cheaper, at most `max` of them. Same day, same sale.
  if(m.promo){
    const sale=m.promo,picked=offers.filter(o=>o.available&&roll01(`${seed}:sale:${day}:${o.product.item}`)*100<sale.chance)
      .sort((a,b)=>roll01(`${seed}:sale:${day}:${a.product.item}`)-roll01(`${seed}:sale:${day}:${b.product.item}`));
    for(const o of picked.slice(0,sale.max??99)){
      o.listPrice=o.price;o.promo=sale.off;
      o.price=Math.max(0,Math.round(o.price*(100-sale.off)/100));
      if(o.cost!==undefined)o.cost=Math.max(0,Math.round(o.cost*(100-sale.off)/100));
    }
  }
  return offers.map(({rotating:_,rank:__, ...o})=>o);
}
/** The market as it trades today: only the offered products, at today's
 * prices. What `marketChoices` and the till should see. */
export const marketToday=(m:Market,offers:readonly MarketOffer[]):Market=>
  ({...m,products:offers.filter(o=>o.available).map(o=>({...o.product,price:o.price,
    ...(o.cost===undefined?{}:{cost:o.cost})}))});
