/** The free pot: a station takes any few ingredients and always answers with something to make.
 * Exact recipe first, then a recipe with one thing standing in for another, then a dish made up
 * on the spot. Pure data and choice; which foods and recipes exist comes from the project's rules. */
import * as z from 'zod';
import type {Interaction,Rules} from './rules.ts';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/),int=z.number().int();
const png=z.string().startsWith('data:image/png;base64,').max(200000);
const recipeSchema=z.strictObject({
  id,label:z.string().min(1).max(60),item:id,count:int.min(1).max(99).optional(),
  /** Kind of place it needs; see `stations`. */ place:id,
  needs:z.array(z.strictObject({item:id,count:int.min(1).max(99)})).min(1).max(12),
  /** Which of its ingredients another of the same group may stand in for. */ swap:z.array(id).max(12).optional(),
  work:int.min(1).max(10000),
  /** Chance of burning at skill level 0, only once the player has made it before. */ burn:int.min(0).max(100).optional(),
  /** Tab of the book. */ section:id.optional(),
  /** Characters whose favourite dish this is. */ favoriteOf:z.array(id).max(60).optional(),
  /** Legacy project flag, kept so old projects still load. It no longer unlocks
   * the recipe: every recipe appears in the book only once it has been made. */ known:z.literal(true).optional()
});
export const potSchema=z.strictObject({
  /** Most different ingredients at once. */ max:int.min(1).max(12),
  /** What each object type is: the places whose recipes it makes. */ stations:z.record(id,z.array(id).min(1).max(12)),
  skill:id.optional(),burnt:id.optional(),
  workVisual:z.strictObject({motion:z.enum(['strike','pour','stir']).optional(),reaction:z.enum(['shake']).optional(),image:png.optional(),particles:png.optional()}).optional(),
  sections:z.array(z.strictObject({id,label:z.string().min(1).max(60),icon:z.string().min(1).max(8)})).max(24).optional(),
  /** Legacy project flag, kept so old projects still load. It no longer shows
   * recipes from the start: each one unlocks only once it has been made. */ allKnown:z.boolean().optional(),
  recipes:z.array(recipeSchema).max(1000).refine(l=>new Set(l.map(r=>r.id)).size===l.length,'Duplicate recipe'),
  /** Things of a kind: any of them does for another where the recipe allows it. */
  groups:z.array(z.array(id).min(2).max(60)).max(60).default([]),
  /** Also welcome in a made-up dish, without deciding which. */ extras:z.array(id).max(300).default([]),
  /** Made-up dishes, the first that fits. `any`: one of these is in; `most`: at least half; `all`: nothing else.
   * The last one takes whatever is left. `items` go from the plainest to the richest. */
  improvised:z.array(z.strictObject({id,label:z.string().min(1).max(60),match:z.enum(['any','most','all']),of:z.array(id).max(300),items:z.array(id).min(1).max(12)})).max(40).default([]),
  improvisedWork:int.min(1).max(10000).default(30)
});
export type Pot=z.infer<typeof potSchema>;
export type PotRecipe=z.infer<typeof recipeSchema>;
/** What an item is worth and how much it feeds, so that a made-up dish never loses anything. */
export type Worth=(item:string)=>{price:number;food:number};
export type Mix={kind:'exact'|'swap'|'improvised';/** The recipe, or the made-up dish. */ key:string;interaction:Interaction;
  /** One more of this and it would have been a recipe. */ missing?:string;/** It is a recipe, but of another kind of station. */ elsewhere?:string};
const PREFIX='receita-livre__';
/** The chosen ingredients travel inside the interaction id, so orders, queues and saves need nothing new. */
export const mixId=(items:readonly string[])=>PREFIX+[...new Set(items)].sort().join('__');
export const mixItems=(interaction:string):string[]|undefined=>interaction.startsWith(PREFIX)?interaction.slice(PREFIX.length).split('__').filter(Boolean):undefined;
const asInteraction=(pot:Pot,r:Pick<PotRecipe,'id'|'label'|'needs'|'work'|'burn'>,gives:{item:string;count:number}[]):Interaction=>({
  id:r.id,label:r.label,work:r.work,...(pot.skill?{skill:pot.skill}:{}),requires:r.needs.map(n=>({...n})),gives,givesTo:'agent',effects:[],cooldown:0,recipe:true,
  ...(r.burn?{burn:r.burn,...(pot.burnt?{burnt:pot.burnt}:{})}:{}),...(pot.workVisual?{workVisual:pot.workVisual}:{})
});
const lists=new WeakMap<Rules,Map<string,Interaction[]>>();
/** Everything that can be ordered by name from an object type: its own work and its pot recipes. */
export function interactionsOf(rules:Rules,type:string|undefined):Interaction[]{
  const own=rules.objectTypes.find(t=>t.id===type)?.interactions??[],pot=rules.pot,places=type===undefined?undefined:pot?.stations[type];
  if(!pot||!places)return own;
  let byType=lists.get(rules);if(!byType)lists.set(rules,byType=new Map());
  let made=byType.get(type!);
  if(!made)byType.set(type!,made=pot.recipes.filter(r=>places.includes(r.place)).map(r=>asInteraction(pot,r,[{item:r.item,count:r.count??1}])));
  return [...own,...made];
}
/** What may go in the pot. */
export function potItems(pot:Pot):Set<string>{
  return new Set([...pot.recipes.flatMap(r=>r.needs.map(n=>n.item)),...pot.groups.flat(),...pot.extras,...pot.improvised.flatMap(i=>i.of)]);
}
/** The chosen things as this recipe's ingredients, in as few swaps as possible; `short` of them may be missing. */
function fit(pot:Pot,r:PotRecipe,chosen:readonly string[],short=0):{needs:{item:string;count:number}[];swaps:number;missing:string[]}|undefined{
  if(chosen.length!==r.needs.length-short)return;
  const left=new Set(chosen),needs=r.needs.map(n=>left.delete(n.item)?{...n}:undefined);
  // Each leftover takes the first open place that accepts it; groups do not overlap, so order does not matter.
  for(const item of left){
    const at=r.needs.findIndex((n,i)=>!needs[i]&&r.swap?.includes(n.item)&&pot.groups.some(g=>g.includes(n.item)&&g.includes(item)));
    if(at<0)return;
    needs[at]={item,count:r.needs[at].count};
  }
  return {needs:needs.filter(n=>!!n),swaps:left.size,missing:r.needs.filter((_,i)=>!needs[i]).map(n=>n.item)};
}
/** The fewest portions, of the plainest dish, worth and feeding at least as much as what went in. */
function portions(dishes:readonly string[],price:number,food:number,worth:Worth){
  let best:{item:string;count:number;price:number}|undefined;
  for(const item of dishes){
    const w=worth(item),count=Math.max(1,w.price?Math.ceil(price/w.price):1,w.food?Math.ceil(food/w.food):1),total=count*w.price;
    if(!best||total<best.price||total===best.price&&count<best.count)best={item,count,price:total};
  }
  return best!;
}
/** What these ingredients make at this station; undefined only when nothing among them is food. */
export function resolveMix(rules:Rules,type:string,items:readonly string[],worth:Worth):Mix|undefined{
  const pot=rules.pot,places=pot?.stations[type];if(!pot||!places)return;
  const accepted=potItems(pot),chosen=[...new Set(items)].filter(i=>accepted.has(i));
  if(!chosen.length||chosen.length>pot.max)return;
  const found=pot.recipes.flatMap(r=>{const f=fit(pot,r,chosen);return f?[{r,f}]:[];})
    .sort((a,b)=>a.f.swaps-b.f.swaps||worth(b.r.item).price-worth(a.r.item).price||(a.r.id<b.r.id?-1:1));
  const here=found.find(x=>places.includes(x.r.place));
  if(here){
    const {r,f}=here,count=r.count??1,paid=f.needs.reduce((n,i)=>n+worth(i.item).price*i.count,0),price=worth(r.item).price;
    // A dearer stand-in makes the dish go further instead of being wasted.
    const more=f.swaps&&price?Math.max(count,Math.ceil(paid/price)):count;
    return {kind:f.swaps?'swap':'exact',key:r.id,interaction:asInteraction(pot,{...r,needs:f.needs},[{item:r.item,count:more}])};
  }
  const kinds=pot.improvised.map(i=>new Set(i.of)),welcome=new Set([...pot.extras,...pot.groups.flat(),...pot.improvised.flatMap(i=>i.of)]);
  // What nobody eats stays in the bag.
  const used=chosen.filter(i=>welcome.has(i));if(!used.length||!pot.improvised.length)return;
  const n=pot.improvised.findIndex((d,i)=>{
    const hits=used.filter(x=>kinds[i].has(x)).length;
    return i===pot.improvised.length-1||(d.match==='any'?hits>0:d.match==='all'?hits===used.length:hits*2>=used.length);
  });
  const dish=pot.improvised[n],sum=(of:'price'|'food')=>used.reduce((t,i)=>t+worth(i)[of],0),out=portions(dish.items,sum('price'),sum('food'),worth);
  // The nearest recipe that only lacked one thing: the easiest one to complete.
  const near=used.length<2?undefined:pot.recipes.filter(r=>places.includes(r.place)).flatMap(r=>{const f=fit(pot,r,used,1);return f?[{f,r}]:[];})
    .sort((a,b)=>a.f.swaps-b.f.swaps||worth(a.f.missing[0]).price-worth(b.f.missing[0]).price||(a.r.id<b.r.id?-1:1))[0];
  return {kind:'improvised',key:dish.id,
    interaction:asInteraction(pot,{id:dish.id,label:dish.label,work:pot.improvisedWork,needs:used.map(item=>({item,count:1}))},[{item:out.item,count:out.count}]),
    ...(found.length?{elsewhere:found[0].r.place}:near?{missing:near.f.missing[0]}:{})};
}
/** An interaction by its id, whether written in the rules, a pot recipe or a free mix. */
export function interactionOf(rules:Rules,type:string|undefined,interaction:string,worth:Worth):Interaction|undefined{
  const mix=type===undefined?undefined:mixItems(interaction);
  return mix?resolveMix(rules,type!,mix,worth)?.interaction:interactionsOf(rules,type).find(i=>i.id===interaction);
}
