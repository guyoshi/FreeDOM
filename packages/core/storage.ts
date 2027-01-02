/** Currencies, item catalogue and two containers with limited slots: the player's inventory and a
 * shared warehouse. A slot holds one kind of item, whatever the amount. No DOM here. */
import {buildingSchema} from './construction.ts';
import * as z from 'zod';
import {placementSchema} from './placements.ts';
import {marketSalesSchema,marketStockSchema} from './market.ts';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/),amount=z.number().int().min(0).max(999999);
const counts=z.record(id,amount);
export const containerSchema=z.strictObject({slots:z.number().int().min(1).max(999),start:counts.optional()});
/** How rare an item is; the shop takes fewer of the rarer ones each day. */
export const RARITIES=['comum','medio','raro','lendario'] as const;
/** The list of item categories, in one place: the catalogue, the filters of a window (core/ui-window.ts)
 *  and their validation all read this same list. */
export const ITEM_CATEGORIES=['crop','material','crafted','seed','tool','other'] as const;
export type ItemCategory=typeof ITEM_CATEGORIES[number];
export type Rarity=typeof RARITIES[number];
/** What the shop buys from the player in one day. */
const limitsSchema=z.strictObject({
  /** Money it spends on common and medium things, plus so much for each resident. */
  till:z.strictObject({base:amount,perResident:amount}).optional(),
  /** Units of one item, by its rarity; a rarity left out has no limit. */
  daily:z.strictObject({comum:amount.optional(),medio:amount.optional(),raro:amount.optional(),lendario:amount.optional()}).optional()});
const shopSchema=z.strictObject({title:z.string().min(1).max(40),currency:id,limits:limitsSchema.optional(),
  /** A shelf paid in another currency: upgrades plus a few furniture offers each week. */
  shelf:z.strictObject({currency:id,/** Milestone it opens at. */ from:amount.optional(),weekly:amount,
    upgrades:z.array(z.strictObject({id,name:z.string().min(1).max(40),detail:z.string().min(1).max(160),
      /** `pockets` adds places to the inventory; `rain` makes it rain the next day; `item` gives one of `item`; `recipe` teaches a dish the player could already cook; `map` marks a buried chest. */ kind:z.enum(['pockets','rain','item','recipe','map','animal','invite']),
      add:amount.optional(),item:id.optional(),/** Farm species for `kind:'animal'`; absent picks any configured species. */ animal:id.optional(),/** Drawn when it gives no item with a picture. */ icon:z.string().min(1).max(8).optional(),/** Sold once a week. */ weekly:z.boolean().optional(),prices:z.array(amount).min(1).max(10),from:amount.optional()}).refine(u=>u.kind!=='item'||!!u.item,'item missing')).max(20),
    /** One piece a week out of these, whatever coin it usually costs. */ rare:z.strictObject({price:amount,from:amount.optional(),items:z.array(id).min(1).max(200)}).optional(),
    /** A special offer that only appears on full-moon nights (e.g. the night seed). */ fullMoon:z.strictObject({price:amount,from:amount.optional(),items:z.array(id).min(1).max(20)}).optional()}).optional(),
  offers:z.array(z.strictObject({item:id,name:z.string().min(1).max(40),price:amount,count:amount})).max(60)});
export const economySchema=z.strictObject({
  /** What the shop button of the HUD sells. */
  shop:shopSchema.optional(),
  currencies:z.array(z.strictObject({id,name:z.string().min(1).max(30),icon:z.string().min(1).max(8),/** Drawn in place of the icon. */ image:z.string().startsWith('data:image/png;base64,').max(20000).optional(),initial:amount})).max(4),
  items:z.array(z.strictObject({id,name:z.string().min(1).max(40),icon:z.string().min(1).max(8),/** One short line shown wherever the item is shown; itemDescription() fills the gap. */ description:z.string().min(1).max(160).optional(),
    /** Built straight from materials (fences, gates): never in the inventory, returns its cost when removed. */
  piece:z.strictObject({group:id,shape:z.enum(['fence','gate','single']),cost:z.array(z.strictObject({item:id,count:z.number().int().min(1).max(999)})).min(1).max(8),/** Tab of the build menu. */ tab:z.enum(['fabricacao','estruturas','decoracao']).optional()}).optional(),
  category:z.enum(ITEM_CATEGORIES),price:amount.optional(),rarity:z.enum(RARITIES).optional(),
    /** The last one of this group is never sold, wherever it is kept. */ keep:id.optional(),image:z.string().startsWith('data:image/png;base64,').max(200000).optional(),
    /** A character may eat it from its bag, gaining these. */
    eat:z.array(z.strictObject({attribute:id,delta:z.number().int()})).max(10).optional(),placement:placementSchema.optional(),
    /** Carried light: whoever keeps it in the bag holds it up at night, outdoors and awake,
     *  and it lights a few cells around them with a gentle pulse (core/lighting.ts).
     *  `faultSays` is one line per character model for the rare fault blink; `faultSay`
     *  is the short generic line for whoever has none of their own yet. */
    heldLight:z.strictObject({radius:z.number().positive().max(8),color:z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
      faultSay:z.string().min(1).max(90).optional(),faultSays:z.record(id,z.string().min(1).max(90)).optional()}).optional()})).max(1000),
  groundPreparation:z.strictObject({item:id,label:z.string().min(1).max(40),materials:z.array(z.string().min(1)).min(1).max(100)}).optional(),
  /** Ground where not everything grows: only these items may be planted there (none, when empty). Things that are not plants are not affected. */
  soils:z.array(z.strictObject({material:z.string().regex(/^[a-z][a-z0-9_-]*:[a-z][a-z0-9_-]*$/),plants:z.array(id).max(100)})).max(20).optional(),
  /** Ground cover that has to be cut before digging; cutting uses the placement of `item`. */
  groundClearing:z.strictObject({item:id,label:z.string().min(1).max(40),materials:z.array(z.string().min(1)).min(1).max(100),
    /** Scenery props the same clearing action may take away (decorative flowers): pack:prop or pack:*. Never resources. */
    props:z.array(z.string().min(1)).max(60).optional()}).optional(),
  /** Used up by whoever waters a crop with it in the bag: the crop grows in `time` percent of the wait and yields `extra` percent more. */
  fertilizer:z.strictObject({item:id,time:z.number().int().min(1).max(100),extra:z.number().int().min(0).max(500)}).optional(),
  inventory:containerSchema,warehouse:containerSchema,
  /** Given the first time each kind of fish is caught, by its rarity. */
  rewards:z.strictObject({firstCatch:z.strictObject({currency:id,comum:amount,medio:amount,raro:amount,lendario:amount}).optional()}).optional(),
  buildings:z.array(buildingSchema).max(200).optional(),
  /** Ground the player paints in play (paths, tall grass), cell by cell. */
  terrain:z.array(z.strictObject({id,name:z.string().min(1).max(60),material:z.string().regex(/^[a-z][a-z0-9_-]*:[a-z][a-z0-9_-]*$/),tab:z.enum(['estruturas','decoracao']),
    /** Map materials it may be painted over. The terrain itself never changes. */
    on:z.array(z.string()).min(1).max(20),
    cost:z.array(z.strictObject({item:id,count:z.number().int().min(1).max(999)})).max(8)})).max(100).optional(),
  /** Old item id to the one that replaced it, so saved games keep what they had. */
  aliases:z.record(id,id).optional()
});
export type Economy=z.infer<typeof economySchema>;
export type ItemDef=Economy['items'][number];
const plainItem=(text:string)=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
/** The one description of an item, for every screen that shows it: inventory, bag,
 * warehouse, shop and the collection book all read this, never a parallel list.
 * A description written in the project data wins; without one, a line is made
 * from what the item is for, so every item has a description. */
export function itemDescription(item:Pick<ItemDef,'id'|'name'|'category'>&Partial<Pick<ItemDef,'description'|'eat'|'placement'|'heldLight'|'piece'>>):string{
  const written=item.description?.trim();if(written)return written;
  const said=plainItem(item.id+' '+item.name);
  if(item.heldLight)return 'Quem carrega acende à noite e ilumina o caminho ao redor.';
  if(item.category==='seed'){
    const crop=item.name.replace(/^sementes?\s+(de|da|do|das|dos)\s+/i,'').trim();
    return crop&&plainItem(crop)!==plainItem(item.name)?`Plante na terra preparada para colher ${crop.charAt(0).toLowerCase()+crop.slice(1)}.`:'Plante na terra preparada e espere crescer.';
  }
  if(item.category==='tool'){
    if(/machado|axe/.test(said))return 'Ferramenta para cortar árvores e madeira.';
    if(/picareta|pick/.test(said))return 'Ferramenta para minerar pedra e minério.';
    if(/enxada|hoe/.test(said))return 'Ferramenta para preparar a terra do plantio.';
    if(/foice|sickle|scythe/.test(said))return 'Ferramenta para cortar grama e colher.';
    if(/regador|watering/.test(said))return 'Ferramenta para molhar as plantas.';
    if(/vara|pesca|fishing|anzol/.test(said))return 'Ferramenta para pescar na água.';
    if(/martelo|hammer/.test(said))return 'Ferramenta para construir e consertar.';
    if(/\bpa\b|shovel|spade/.test(said))return 'Ferramenta para cavar a terra.';
    if(/tesoura|shears|scissors/.test(said))return 'Ferramenta para cortar e aparar.';
    return 'Ferramenta de trabalho da comunidade.';
  }
  if(item.eat?.length)return item.category==='crafted'?'Prato pronto para comer ou presentear.':'Comida da ilha: comer, cozinhar ou presentear.';
  if(item.category==='crop')return 'Colheita da ilha: guardar, cozinhar, presentear ou vender.';
  if(item.category==='material'){
    if(/madeira|wood|tabua|galho|tronco/.test(said))return 'Material para construir e fabricar.';
    if(/pedra|rocha|minerio|cristal|quartzo|ferro|cobre|ouro|argila|seixo|stone|rock|ore|crystal|iron|copper|gold|clay/.test(said))return 'Material de construção e fabricação.';
    return 'Material para fabricar e construir.';
  }
  if(item.placement||item.piece)return 'Coloque no chão para usar na casa ou na ilha.';
  if(item.category==='crafted')return 'Feito na comunidade: usar, guardar ou vender.';
  return 'Guardado para usar quando precisar.';
}
export type Counts=Record<string,number>;
/** Rename legacy stacks without discarding counts, including saved character inventories. */
export function remapItemCounts(counts:Counts,aliases:Record<string,string>){
  for(const [old,now] of Object.entries(aliases))if(old!==now&&counts[old]){
    counts[now]=(counts[now]??0)+counts[old];delete counts[old];
  }
}
export type Side='inventory'|'warehouse';
export const storeSchema=z.strictObject({money:counts,inventory:counts,warehouse:counts,
  /** What the shop already bought on this day. */
  today:z.strictObject({day:z.number().int(),spent:z.number().int().min(0),sold:counts}).optional(),
  /** Kinds already caught once, so their first-time reward is not paid again. */ caught:z.array(id).optional(),
  /** What is on each market's shelf, by building site (docs/MARKET.md). */
  market:marketStockSchema.optional(),
  /** How many of each product were sold, by market site: the shop's best sellers. */
  marketSales:marketSalesSchema.optional(),
  upgrades:counts.optional(),/** Week each once-a-week offer was last bought. */ weekly:counts.optional(),/** The day the rain bell brings rain. */ rainDay:z.number().int().optional()});
export type Store=z.infer<typeof storeSchema>;
/** A new game starts with no money at all (0 moedas, 0 conchas): the
 * currency `initial` in project data no longer grants a starting purse.
 * A loaded save keeps whatever it had; only DEV adds money by hand. */
export const newStore=(e:Economy):Store=>({money:Object.fromEntries(e.currencies.map(c=>[c.id,0])),
  inventory:{...e.inventory.start},warehouse:{...e.warehouse.start}});
export const slotsUsed=(c:Counts)=>Object.values(c).filter(n=>n>0).length;
/** Whether this item can go in: it already has a slot, or there is a free one. */
export const accepts=(c:Counts,slots:number,item:string)=>(c[item]??0)>0||slotsUsed(c)<slots;
/** Moves several items at once. All or nothing: the original store is never changed. */
export function transfer(store:Store,economy:Economy,from:Side,moves:Counts):Store{
  const to:Side=from==='inventory'?'warehouse':'inventory',next=structuredClone(store);
  for(const [item,n] of Object.entries(moves)){
    if(!Number.isInteger(n)||n<1)throw Error('Quantidade inválida: '+item);
    const have=next[from][item]??0;
    if(n>have)throw Error('Não há essa quantidade de '+item+'.');
    if(have===n)delete next[from][item];else next[from][item]=have-n;
    if(!accepts(next[to],economy[to].slots,item))throw Error(to==='inventory'?'O Inventário está cheio.':'O Armazém está cheio.');
    next[to][item]=(next[to][item]??0)+n;
  }
  return next;
}
/** Passes items between a character's bag and the player's inventory. All or nothing. */
export function exchange(bag:Counts,inventory:Counts,slots:{bag:number;inventory:number},from:'bag'|'inventory',moves:Counts):{bag:Counts;inventory:Counts}{
  const next={bag:{...bag},inventory:{...inventory}},to=from==='bag'?'inventory':'bag';
  for(const [item,n] of Object.entries(moves)){
    if(!Number.isInteger(n)||n<1)throw Error('Quantidade inválida: '+item);
    const have=next[from][item]??0;
    if(n>have)throw Error('Não há essa quantidade de '+item+'.');
    if(have===n)delete next[from][item];else next[from][item]=have-n;
    if(!accepts(next[to],slots[to],item))throw Error(to==='inventory'?'O Inventário está cheio.':'A mochila está cheia.');
    next[to][item]=(next[to][item]??0)+n;
  }
  return next;
}
/** Sells from either container; the first currency is the one earned. */
export function sell(store:Store,economy:Economy,from:Side,item:string,n:number):Store{
  const price=economy.items.find(i=>i.id===item)?.price,coin=economy.currencies[0]?.id;
  if(!price||!coin)throw Error('Este item não pode ser vendido.');
  if(!Number.isInteger(n)||n<1||n>(store[from][item]??0))throw Error('Quantidade inválida: '+item);
  const next=structuredClone(store);
  if(next[from][item]===n)delete next[from][item];else next[from][item]-=n;
  next.money[coin]=(next.money[coin]??0)+price*n;
  return next;
}
/** How many of a kept group the player owns in the two containers the store knows. The last one of
 *  the group is never sold (Game.sell), never cooked away and now never discarded: the same rule,
 *  in one place. Residents' bags are counted by Game.kept(); the store alone does not see them. */
export function keptCount(store:Store,economy:Economy,group:string):number{
  const same=new Set(economy.items.filter(i=>i.keep===group).map(i=>i.id));
  return [store.inventory,store.warehouse].reduce((n,c)=>n+Object.entries(c).reduce((m,[id,q])=>m+(same.has(id)?q:0),0),0);
}
/** Throws items away (a window's discard button). All or nothing: the original store is never
 *  changed. Same limits as selling: the amount must exist and the last one of a kept group stays.
 *  There is no money back — discarding is not a shop. */
export function discard(store:Store,economy:Economy,from:Side,moves:Counts):Store{
  const next=structuredClone(store);
  for(const [item,n] of Object.entries(moves)){
    if(!Number.isInteger(n)||n<1)throw Error('Quantidade inválida: '+item);
    const have=next[from][item]??0;
    if(n>have)throw Error('Não há essa quantidade de '+item+'.');
    const group=economy.items.find(i=>i.id===item)?.keep;
    if(group&&keptCount(next,economy,group)-n<1)throw Error('Esta é a sua última: não dá para descartar.');
    if(have===n)delete next[from][item];else next[from][item]=have-n;
  }
  return next;
}
/** How many more of this item the shop takes on this day; Infinity when nothing limits it. */
export function sellRoom(store:Store,economy:Economy,item:string,day:number,residents:number):{left:number;till?:number;daily?:number}{
  const def=economy.items.find(i=>i.id===item),limits=economy.shop?.limits;
  if(!def?.price||!limits)return {left:Infinity};
  const today=store.today?.day===day?store.today:undefined,rarity=def.rarity??'comum',most=limits.daily?.[rarity];
  const daily=most===undefined?undefined:Math.max(0,most-(today?.sold[item]??0));
  const till=limits.till&&(rarity==='comum'||rarity==='medio')?Math.max(0,limits.till.base+limits.till.perResident*residents-(today?.spent??0)):undefined;
  return {left:Math.min(daily??Infinity,till===undefined?Infinity:Math.floor(till/def.price)),till,daily};
}
/** Sells within the shop's limits for the day and notes what was bought. */
export function sellToday(store:Store,economy:Economy,from:Side,item:string,n:number,day:number,residents:number):Store{
  const room=sellRoom(store,economy,item,day,residents);
  if(Number.isInteger(n)&&n>room.left){
    if(room.daily===0)throw Error('A Loja já comprou o bastante disto hoje.');
    if(room.left===0)throw Error('A Loja está sem moedas por hoje.');
    throw Error('Hoje a Loja só compra mais '+room.left+'.');
  }
  const next=sell(store,economy,from,item,n),def=economy.items.find(i=>i.id===item)!;
  if(!economy.shop?.limits)return next;
  const today=next.today?.day===day?next.today:{day,spent:0,sold:{}},rarity=def.rarity??'comum';
  today.sold[item]=(today.sold[item]??0)+n;
  if(rarity==='comum'||rarity==='medio')today.spent+=def.price!*n;
  next.today=today;return next;
}
/** What a shop event offers: each purchase gives `count` of the item for `price`. */
export type ShopOffer={item:string;name:string;price:number;count:number;/** Moment mark as an icon token (night, rain): presentation resolves it, the name stays words. */mark?:string;/** The mark in words, for labels and screen readers. */markText?:string};
export type Shop={title:string;currency:string;offers:ShopOffer[]};
/** The project's catalogue and currencies cover this shop, so it can use the store. */
export const sellsFrom=(e:Economy,shop:Shop)=>e.currencies.some(c=>c.id===shop.currency)&&shop.offers.every(o=>e.items.some(i=>i.id===o.item));
/** Buys into a container. All or nothing: the original store is never changed. */
export function buy(store:Store,economy:Economy,currency:string,offer:ShopOffer,to:Side='inventory'):Store{
  const have=store.money[currency]??0;
  if(have<offer.price)throw Error('Dinheiro insuficiente.');
  if(!accepts(store[to],economy[to].slots,offer.item))throw Error(to==='inventory'?'O Inventário está cheio.':'O Armazém está cheio.');
  const next=structuredClone(store);
  next.money[currency]=have-offer.price;
  if(offer.count)next[to][offer.item]=(next[to][offer.item]??0)+offer.count;
  return next;
}
/** Shared stock a simulation may take from and put into. */
export type Stock={count:(item:string)=>number;accepts:(item:string)=>boolean;add:(item:string,delta:number)=>void;
  /** Where the warehouses stand on this map, so a resident can walk to the nearest and fetch a tool. */
  spots?:()=>{x:number;y:number;w:number;h:number}[]};
