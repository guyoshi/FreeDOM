/** A economia numa tela só (Lote D, item D5): oferta, preço, custo e desbloqueio legíveis e
 *  editáveis num lugar, com o mesmo validador do resto (`validateProject`: `economySchema` e
 *  `milestonesSchema`). Dai puro, sem DOM: o Studio e a linha de comando leem e editam por aqui. */
import * as z from 'zod';
import {validateProject} from './model.ts';
import type {Project} from './model.ts';

const id=z.string().regex(/^[a-z][a-z0-9_-]*$/),amount=z.number().int().min(0).max(999999);
const stackSchema=z.strictObject({item:id,count:z.number().int().min(1).max(999)});
export type Stack={item:string;count:number};

export const costKinds=['obra','peça','terreno'] as const;
export type CostKind=typeof costKinds[number];
export const unlockKinds=['prateleira','melhoria','rara','lua','oferta','obra'] as const;
export type UnlockKind=typeof unlockKinds[number];

export type CurrencyRow={id:string;name:string;initial:number;icon:string};
export type OfferRow={item:string;name:string;price:number;count:number};
export type PriceRow={id:string;what:'Item'|'Rara'|'Lua cheia'|'Melhoria';name:string;price:number;currency:string;note?:string};
export type CostRow={id:string;what:'Obra'|'Peça'|'Terreno';name:string;items:Stack[];hours?:number};
export type UnlockRow={key:string;what:'Prateleira'|'Melhoria'|'Rara'|'Lua cheia'|'Oferta'|'Obra';id:string;name:string;from:number|undefined;marco:string};
export type EconomyScreen={currency:string;currencies:CurrencyRow[];offers:OfferRow[];prices:PriceRow[];costs:CostRow[];unlocks:UnlockRow[];problems:string[]};

type WithEconomy=Pick<Project,'economy'|'settings'|'characters'>;
const listOf=<T>(value:T[]|undefined):T[]=>value??[];
/** "madeira:2, pedra:1", como o criador lê e escreve. */
export const stacksText=(items:readonly Stack[])=>items.map(i=>`${i.item}:${i.count}`).join(', ');
export function parseStacks(text:string):Stack[]{
  return text.split(',').map(x=>x.trim()).filter(Boolean).map(x=>{
    const [item,count='1']=x.split(':');
    return {item:(item??'').trim().toLowerCase().replace(/\s+/g,'-'),count:Math.max(1,Math.trunc(Number(count)||1))};
  }).filter(x=>x.item);
}
/** O marco em palavras: 1 é o primeiro da Jornada. */
export function marcoOf(project:WithEconomy,from:number|undefined):string{
  if(from===undefined)return 'sempre';
  const named=listOf(project.settings?.milestones?.list)[from-1]?.name;
  return named?`marco ${from} — «${named}»`:`marco ${from}`;
}
/** A moeda que a loja usa; sem loja, a primeira do projeto. */
export const shopCurrency=(project:WithEconomy)=>project.economy?.shop?.currency??project.economy?.currencies[0]?.id??'';

/** Lê a economia inteira numa tela: moedas, ofertas, preços, custos e desbloqueios. */
export function economyScreen(project:WithEconomy):EconomyScreen{
  const eco=project.economy,ms=project.settings?.milestones,currency=shopCurrency(project);
  const items=listOf(eco?.items),known=new Set(items.map(i=>i.id));
  const currencies=listOf(eco?.currencies).map(c=>({id:c.id,name:c.name,initial:c.initial,icon:c.icon}));
  const offers=listOf(eco?.shop?.offers).map(o=>({item:o.item,name:o.name,price:o.price,count:o.count}));
  const prices:PriceRow[]=[];
  for(const i of items)if(i.price!==undefined)prices.push({id:i.id,what:'Item',name:i.name,price:i.price,currency});
  const shelf=eco?.shop?.shelf;
  if(shelf){
    for(const u of shelf.upgrades)prices.push({id:u.id,what:'Melhoria',name:u.name,price:u.prices[0]??0,currency:shelf.currency,
      ...(u.prices.length>1?{note:'preços: '+u.prices.join(' → ')}:{})});
    if(shelf.rare)prices.push({id:'rara',what:'Rara',name:'Móvel raro da semana',price:shelf.rare.price,currency:shelf.currency});
    if(shelf.fullMoon)prices.push({id:'lua',what:'Lua cheia',name:'Oferta só de lua cheia',price:shelf.fullMoon.price,currency:shelf.currency});
  }
  const costs:CostRow[]=[];
  for(const b of listOf(eco?.buildings))costs.push({id:b.id,what:'Obra',name:b.name,items:b.cost,hours:b.hours});
  for(const i of items)if(i.piece)costs.push({id:i.id,what:'Peça',name:i.name,items:i.piece.cost});
  for(const t of listOf(eco?.terrain))costs.push({id:t.id,what:'Terreno',name:t.name,items:t.cost});
  const unlocks:UnlockRow[]=[];
  const unlock=(what:UnlockRow['what'],key:string,id:string,name:string,from:number|undefined)=>
    unlocks.push({key,what,id,name,from,marco:marcoOf(project,from)});
  if(shelf){
    unlock('Prateleira','prateleira','prateleira','Prateleira das conchas',shelf.from);
    for(const u of shelf.upgrades)unlock('Melhoria','melhoria:'+u.id,u.id,u.name,u.from);
    if(shelf.rare)unlock('Rara','rara','rara','Móvel raro da semana',shelf.rare.from);
    if(shelf.fullMoon)unlock('Lua cheia','lua','lua','Oferta só de lua cheia',shelf.fullMoon.from);
  }
  for(const o of offers)unlock('Oferta','oferta:'+o.item,o.item,o.name,ms?.offers?.[o.item]);
  for(const b of listOf(eco?.buildings))unlock('Obra','obra:'+b.id,b.id,b.name,ms?.buildings?.[b.id]);
  // O que o validador do projeto não pega sozinho: oferta sem item, custo com material que não
  // existe, moeda que não está na lista e marco além da Jornada.
  const problems:string[]=[],milestones=listOf(ms?.list).length;
  if(eco?.shop&&!currencies.some(c=>c.id===eco.shop!.currency))problems.push(`A moeda da loja (${eco.shop.currency}) não está na lista de moedas.`);
  const seen=new Set<string>();
  for(const o of offers){
    if(seen.has(o.item))problems.push(`A oferta de ${o.name} aparece duas vezes.`);
    seen.add(o.item);
    if(!known.has(o.item))problems.push(`A oferta de ${o.name} usa um item que não está no catálogo (${o.item}).`);
  }
  for(const c of costs)for(const s of c.items)if(!known.has(s.item))problems.push(`O custo de ${c.name} usa um item que não existe: ${s.item}.`);
  for(const u of unlocks)if(u.from!==undefined&&(u.from<1||u.from>milestones))
    problems.push(`${u.name} abre no marco ${u.from}, mas a Jornada tem ${milestones} marco(s).`);
  return {currency,currencies,offers,prices,costs,unlocks,problems};
}

const whole=z.number().int().min(1).max(999);
/** As edições da tela e da linha de comando. Tudo ou nada, como o resto: um comando inválido não muda nada. */
export const economyCommandSchema=z.discriminatedUnion('type',[
  z.strictObject({type:z.literal('currency.initial'),id,amount}),
  z.strictObject({type:z.literal('offer.put'),item:id,price:amount,count:whole}),
  z.strictObject({type:z.literal('offer.remove'),item:id}),
  z.strictObject({type:z.literal('offer.price'),item:id,price:amount}),
  z.strictObject({type:z.literal('offer.count'),item:id,count:whole}),
  z.strictObject({type:z.literal('item.price'),item:id,price:amount.nullable()}),
  z.strictObject({type:z.literal('upgrade.prices'),id,prices:z.array(amount).min(1).max(10)}),
  z.strictObject({type:z.literal('shelf.price'),what:z.enum(['rara','lua']),price:amount}),
  z.strictObject({type:z.literal('cost.set'),what:z.enum(costKinds),id,items:z.array(stackSchema).min(1).max(8)}),
  z.strictObject({type:z.literal('unlock.set'),what:z.enum(unlockKinds),id,from:amount.nullable()})
]);
export type EconomyCommand=z.input<typeof economyCommandSchema>;

const setFrom=(holder:{from?:number},from:number|null)=>{if(from===null)delete holder.from;else holder.from=from;};
/** Aplica as edições no projeto e passa pelo mesmo validador (`validateProject`). */
export function editEconomy(project:Project,commands:readonly unknown[]):Project{
  const next=structuredClone(project),eco=next.economy;
  if(!eco)throw Error('Este projeto não tem economia.');
  const shop=()=>{
    if(!eco.shop){
      const currency=eco.currencies[0]?.id;
      if(!currency)throw Error('Crie antes uma moeda para abrir a loja.');
      eco.shop={title:'Loja',currency,offers:[]};
    }
    return eco.shop;
  };
  const shelf=()=>{const s=shop().shelf;if(!s)throw Error('A loja não tem prateleira de moeda rara.');return s;};
  for(const raw of commands){
    const c=economyCommandSchema.parse(raw);
    if(c.type==='currency.initial'){
      const cur=eco.currencies.find(x=>x.id===c.id);if(!cur)throw Error('Moeda inexistente: '+c.id);
      cur.initial=c.amount;
    }else if(c.type==='offer.put'){
      const item=eco.items.find(i=>i.id===c.item);if(!item)throw Error('Item inexistente: '+c.item);
      const offers=shop().offers,have=offers.find(o=>o.item===c.item);
      if(have){have.price=c.price;have.count=c.count;}
      else{
        if(offers.length>=60)throw Error('A loja já tem 60 ofertas (o máximo) — tire uma antes de pôr outra.');
        offers.push({item:c.item,name:item.name,price:c.price,count:c.count});
      }
    }else if(c.type==='offer.remove'){
      const s=shop();s.offers=s.offers.filter(o=>o.item!==c.item);
    }else if(c.type==='offer.price'||c.type==='offer.count'){
      const offer=shop().offers.find(o=>o.item===c.item);if(!offer)throw Error('Oferta inexistente: '+c.item);
      if(c.type==='offer.price')offer.price=c.price;else offer.count=c.count;
    }else if(c.type==='item.price'){
      const item=eco.items.find(i=>i.id===c.item);if(!item)throw Error('Item inexistente: '+c.item);
      if(c.price===null)delete item.price;else item.price=c.price;
    }else if(c.type==='upgrade.prices'){
      const u=shelf().upgrades.find(x=>x.id===c.id);if(!u)throw Error('Melhoria inexistente: '+c.id);
      u.prices=c.prices;
    }else if(c.type==='shelf.price'){
      const s=shelf(),holder=c.what==='rara'?s.rare:s.fullMoon;
      if(!holder)throw Error(c.what==='rara'?'A prateleira não tem oferta rara.':'A prateleira não tem oferta de lua cheia.');
      holder.price=c.price;
    }else if(c.type==='cost.set'){
      const cost=c.what==='obra'?eco.buildings?.find(b=>b.id===c.id)?.cost
        :c.what==='peça'?eco.items.find(i=>i.id===c.id)?.piece?.cost
        :eco.terrain?.find(t=>t.id===c.id)?.cost;
      if(!cost)throw Error(`Custo inexistente: ${c.what} ${c.id}`);
      cost.splice(0,cost.length,...c.items);
    }else{
      if(c.what==='prateleira')setFrom(shelf(),c.from);
      else if(c.what==='melhoria'){const u=shelf().upgrades.find(x=>x.id===c.id);if(!u)throw Error('Melhoria inexistente: '+c.id);setFrom(u,c.from);}
      else if(c.what==='rara'||c.what==='lua'){const s=shelf(),holder=c.what==='rara'?s.rare:s.fullMoon;if(!holder)throw Error('Oferta inexistente: '+c.what);setFrom(holder,c.from);}
      else{
        const ms=next.settings?.milestones;
        if(!ms?.list?.length)throw Error('Crie antes um marco na Jornada para abrir por marco.');
        const map=c.what==='oferta'?(ms.offers??={}):(ms.buildings??={});
        if(c.from===null)delete map[c.id];else map[c.id]=c.from;
      }
    }
  }
  validateProject(next);
  return next;
}
