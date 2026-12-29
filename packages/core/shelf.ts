/** The shelf of the rare currency: fixed upgrades and a few furniture offers that change every week. */
import type {Item} from './houses.ts';
import type {Economy,Store} from './storage.ts';
export type ShelfOffer={id:string;name:string;detail:string;price:number;/** House item it gives. */ item?:string;/** Why it cannot be bought now. */ off?:string;mark?:string};
export type ShelfMoment={day:number;fullMoon:boolean;storm:boolean;/** Whether a piece without art of its own can be drawn. */ drawn:(id:string)=>boolean;available:(from:number|undefined)=>boolean};
const roll=(text:string)=>{let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);return h>>>0;};
export function shelfOffers(economy:Economy,store:Store,items:readonly (Item&{price:number})[],now:ShelfMoment):ShelfOffer[]{
  const shelf=economy.shop?.shelf;if(!shelf||!now.available(shelf.from))return [];
  const out:ShelfOffer[]=[];
  for(const u of shelf.upgrades){
    if(!now.available(u.from))continue;
    const have=store.upgrades?.[u.id]??0,price=u.prices[Math.min(have,u.prices.length-1)];
    const off=u.kind==='pockets'&&have>=u.prices.length?'Já comprado':u.kind==='rain'&&store.rainDay!==undefined&&store.rainDay>now.day?'Já tocado hoje':undefined;
    out.push({id:u.id,name:u.name,detail:u.detail,price,off});
  }
  const week=Math.floor((now.day-1)/7),pool=items.filter(i=>i.currency===shelf.currency&&!i.locked&&(!i.needsArt||now.drawn(i.id)))
    .sort((a,b)=>roll(week+':'+a.id)-roll(week+':'+b.id));
  pool.slice(0,shelf.weekly+(now.fullMoon?1:0)).forEach((i,n)=>{
    const half=now.storm&&n===0,extra=n>=shelf.weekly;
    out.push({id:'item:'+i.id,name:i.name,detail:half?'Metade do preço na tempestade':extra?'Só na lua cheia':'Oferta da semana',price:half?Math.ceil(i.price/2):i.price,item:i.id,mark:half?'⛈️':extra?'🌕':undefined});
  });
  return out;
}
