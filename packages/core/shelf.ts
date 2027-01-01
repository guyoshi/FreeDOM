/** The shelf of the rare currency: fixed upgrades and a few furniture offers that change every week. */
import type {Item} from './houses.ts';
import type {Economy,Store} from './storage.ts';
export type ShelfOffer={id:string;name:string;detail:string;price:number;/** House item it gives. */ item?:string;/** Inventory item it gives. */ gives?:string;icon?:string;/** Why it cannot be bought now. */ off?:string;/** Moment mark as an icon token (storm, full moon, rare): presentation resolves it. */mark?:string;/** The mark in words, for labels and screen readers (same contract as ShopOffer). */markText?:string};
export type ShelfMoment={day:number;fullMoon:boolean;storm:boolean;/** Why an offer of this kind makes no sense now. */ blocked?:(kind:string)=>string|undefined;/** Whether a piece without art of its own can be drawn. */ drawn:(id:string)=>boolean;available:(from:number|undefined)=>boolean};
const roll=(text:string)=>{let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);return h>>>0;};
export const weekOf=(day:number)=>Math.floor((day-1)/7);
export function shelfOffers(economy:Economy,store:Store,items:readonly (Item&{price:number})[],now:ShelfMoment):ShelfOffer[]{
  const shelf=economy.shop?.shelf;if(!shelf||!now.available(shelf.from))return [];
  const out:ShelfOffer[]=[];
  for(const u of shelf.upgrades){
    if(!now.available(u.from))continue;
    const have=store.upgrades?.[u.id]??0,price=u.prices[Math.min(have,u.prices.length-1)];
    const off=u.kind==='pockets'&&have>=u.prices.length?'Já comprado':u.kind==='rain'&&store.rainDay!==undefined&&store.rainDay>now.day?'Já tocado hoje':u.weekly&&store.weekly?.[u.id]===weekOf(now.day)?'Volta na semana que vem':now.blocked?.(u.kind);
    out.push({id:u.id,name:u.name,detail:u.detail,price,off,...(u.item?{gives:u.item}:{}),...(u.icon?{icon:u.icon}:{})});
  }
  const week=weekOf(now.day),pool=items.filter(i=>i.currency===shelf.currency&&!i.locked&&(!i.needsArt||now.drawn(i.id)))
    .sort((a,b)=>roll(week+':'+a.id)-roll(week+':'+b.id));
  pool.slice(0,shelf.weekly+(now.fullMoon?1:0)).forEach((i,n)=>{
    const half=now.storm&&n===0,extra=n>=shelf.weekly;
    out.push({id:'item:'+i.id,name:i.name,detail:half?'Metade do preço na tempestade':extra?'Só na lua cheia':'Oferta da semana',price:half?Math.ceil(i.price/2):i.price,item:i.id,mark:half?'⛈️':extra?'🌕':undefined,markText:half?'na tempestade':extra?'só na lua cheia':undefined});
  });
  const rare=shelf.rare,piece=rare&&now.available(rare.from)?items.filter(i=>rare.items.includes(i.id)&&!i.locked&&(!i.needsArt||now.drawn(i.id)))
    .sort((a,b)=>roll('rare:'+week+':'+a.id)-roll('rare:'+week+':'+b.id))[0]:undefined;
  if(rare&&piece)out.push({id:'rare:'+piece.id,name:piece.name,detail:now.fullMoon?'Móvel raro da semana · desconto de lua cheia':'Móvel raro da semana',price:now.fullMoon?Math.ceil(rare.price*.8):rare.price,item:piece.id,mark:now.fullMoon?'🌕':'✨',markText:now.fullMoon?'desconto de lua cheia':'móvel raro da semana'});
  // Full-moon night: one special offer that only appears under the full moon (the night seed).
  const fm=shelf.fullMoon;
  if(fm&&now.fullMoon&&now.available(fm.from)){
    const special=items.find(i=>fm.items.includes(i.id)&&!i.locked&&(!i.needsArt||now.drawn(i.id)));
    if(special&&!out.some(o=>o.item===special.id))out.push({id:'moon:'+special.id,name:special.name,detail:'Só na lua cheia',price:fm.price,item:special.id,mark:'🌕',markText:'só na lua cheia'});
  }
  return out;
}
