/** The collection book: what the community has already found, by first finished interaction.
 * Pure data and classification; the game records discoveries and the HUD only presents them. */
import * as z from 'zod';
import {propTags} from './tags.ts';
import type {PropDef} from './tileset-pack.ts';

export const collectionSchema=z.record(z.string().min(1).max(160),
  z.strictObject({count:z.number().int().min(1).max(999999),day:z.number().int().min(0).max(999999),seen:z.boolean().optional()}));
export type CollectionState=z.infer<typeof collectionSchema>;
export type CollectionTab='items'|'recipes'|'nature';
export type CollectionEntry={
  key:string;/** Stable number inside its tab, by catalog order: shown as 001, 002… */ number:number;tab:CollectionTab;group:string;name:string;type:string;description:string;
  icon:string;image?:string;ref?:string;known:boolean;count:number;day?:number;isNew?:boolean;source?:string;hint?:string;
  needs?:{id:string;name:string;icon:string;image?:string;count:number}[];
};

/** Records one discovery; the first day stays, later finds only add to the count. */
export function discoverIn(state:CollectionState,key:string,day:number,amount=1):boolean{
  const n=Math.max(1,Math.floor(amount)||1),old=state[key];
  if(old){old.count=Math.min(999999,old.count+n);return false;}
  state[key]={count:n,day:Math.max(0,Math.floor(day)||0)};return true;
}

const plain=(text:string)=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const MINERAL=/pedra|rocha|minerio|cristal|quartzo|ametista|esmeralda|rubi|safira|diamante|ouro|cobre|ferro|carvao|argila|areia|sal|seixo|stone|rock|ore|crystal|quartz|gem|gold|iron|copper|coal|clay|sand/;
/** The filter an item sits in; minerals get their own, out of plain materials. */
export function itemGroup(item:{id:string;name:string;category:string}):string{
  if(item.category==='material'&&MINERAL.test(plain(item.id+' '+item.name)))return 'minerals';
  return item.category;
}
export const ITEM_GROUPS:[string,string][]=[['all','Tudo'],['crop','Colheitas'],['minerals','Minerais'],
  ['material','Materiais'],['crafted','Fabricados'],['seed','Sementes'],['tool','Ferramentas'],['other','Outros']];
export const NATURE_GROUPS:[string,string][]=[['all','Tudo'],['trees','Árvores'],['flowers','Flores'],
  ['mushrooms','Cogumelos'],['beach','Praia']];
export const itemType=(group:string)=>ITEM_GROUPS.find(([id])=>id===group)?.[1].replace(/s$/,'')??'Item';
export const natureType=(group:string)=>NATURE_GROUPS.find(([id])=>id===group)?.[1].replace(/s$/,'')??'Natureza';

/** Young, stump and cut variants are the same species in the book. */
export function natureBase(prop:string):string{
  return plain(prop)
    .replace(/^(jovem|muda|toco|tronco|pequena|pequeno|grande)-/,'')
    .replace(/-(jovem|muda|toco|tronco|cortada|cortado|queimada|queimado|seca|seco)$/,'');
}
export const natureKey=(pack:string,prop:string)=>'nature:'+pack+':'+natureBase(prop);

/** Which nature shelf a piece belongs on, or nothing when it is not nature at all. */
export function natureGroup(def:PropDef):string|undefined{
  const said=plain(def.id+' '+def.name+' '+(def.category??'')),tags=propTags(def);
  if(/cogumelo|mushroom|amanita|porcini|shiitake|champignon/.test(said))return 'mushrooms';
  if(/concha|shell|estrela-do-mar|caranguejo|crab/.test(said))return 'beach';
  if(/flor|flower|lavanda|girassol|margarida|tulipa|rosa/.test(said))return 'flowers';
  if(def.fruit||tags.includes('cortavel')||/arvore|tree|macieira|carvalho|pinheiro|palmeira|coqueiro|bananeira|limoeiro|cerejeira|pessegueiro|oliveira|figueira|abacateiro|mangueira|laranjeira|pereira|ameixeira|salgueiro|betula|jacaranda|castanheiro|bambu|eucalipto/.test(said))return 'trees';
  return undefined;
}
const variant=(def:PropDef)=>natureBase(def.id)!==plain(def.id);
/** One entry per species: the grown piece stands for its young and stump variants. */
export function natureCatalog(packs:readonly {id:string;props:readonly PropDef[]}[]):{pack:string;def:PropDef;group:string}[]{
  const byKey=new Map<string,{pack:string;def:PropDef;group:string}>();
  for(const pack of packs)for(const def of pack.props){
    const group=natureGroup(def);if(!group)continue;
    const key=natureKey(pack.id,def.id),old=byKey.get(key);
    if(!old||(variant(old.def)&&!variant(def)))byKey.set(key,{pack:pack.id,def,group});
  }
  return [...byKey.values()];
}

/** 001, 002… for the corner of each collection cell. */
export const collectionNumber=(n:number)=>String(n).padStart(3,'0');
