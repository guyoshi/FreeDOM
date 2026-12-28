/** Island content only: six dishes configured on the existing campfire recipe system. */
import {fishItems} from '../../packages/core/fish-sprite.ts';
import {interactionSchema} from '../../packages/core/rules.ts';
import type {Rules} from '../../packages/core/rules.ts';
import type {Project} from '../../packages/core/model.ts';
import {remapItemCounts} from '../../packages/core/storage.ts';
import art from './cooked-fish-art/art.json' with {type:'json'};
import kitchen from './cook-art/art.json' with {type:'json'};
export const FISH_WEIGHTS=[35,20,15,12,10,8];
export const FISH_DISHES=[
  {raw:'peixe',id:'sardinha-assada',name:'Sardinha assada',food:1500,work:10},
  {raw:'pargo',id:'pargo-grelhado',name:'Pargo grelhado',food:1850,work:12},
  {raw:'carpa',id:'carpa-cozida',name:'Carpa cozida',food:1700,work:13},
  {raw:'truta-arco-iris',id:'truta-frita',name:'Truta frita',food:1800,work:12},
  {raw:'atum-rabilho',id:'atum-grelhado',name:'Atum grelhado',food:2250,work:14},
  {raw:'peixe-palhaco',id:'peixe-palhaco-assado',name:'Peixe-palhaço assado',food:1300,work:9}
] as const;
export function canConfigureFishCooking(project:Project,rules:Rules){
  return !!project.economy&&!!project.packs?.some(p=>p.id==='ilha'&&p.props.some(d=>d.id==='fogueira'))&&rules.attributes.some(a=>a.id===(rules.needs?.food??'food'));
}
export function configureFishCooking(project:Project,rules:Rules){
  if(!canConfigureFishCooking(project,rules))throw Error('A cozinha de peixes precisa da fogueira e do sistema de fome da ilha.');
  const economy=project.economy!,food=rules.attributes.find(a=>a.id===(rules.needs?.food??'food'))!;
  const legacy=economy.items.find(i=>i.id==='fish');
  for(const fish of fishItems){
    let item=economy.items.find(i=>i.id===fish.id);
    if(!item){item=structuredClone(fish);economy.items.push(item);}
    delete item.eat;
    if(item.id==='peixe'&&/^peixe$/i.test(item.name))item.name=fish.name;
  }
  if(legacy){
    const canonical=economy.items.find(i=>i.id==='peixe')!;
    if(legacy.price!==undefined)canonical.price??=legacy.price;
    economy.items=economy.items.filter(i=>i.id!=='fish');
    (economy.aliases??={}).fish='peixe';
    for(const stock of [economy.inventory.start,economy.warehouse.start])if(stock)remapItemCounts(stock,{fish:'peixe'});
    for(const offer of economy.shop?.offers??[])if(offer.item==='fish')offer.item='peixe';
    for(const type of rules.objectTypes)for(const action of type.interactions)for(const stack of [...action.requires,...action.gives])if(stack.item==='fish')stack.item='peixe';
  }
  // Old saves can contain fish even if the old item was already replaced.
  (economy.aliases??={}).fish??='peixe';
  rules.fishing??=[];
  for(const [i,f] of fishItems.entries())if(!rules.fishing.some(s=>s.item===f.id))rules.fishing.push({item:f.id,weight:FISH_WEIGHTS[i]});
  rules.freeBagFood=true;
  let fire=rules.objectTypes.find(t=>t.id==='campfire');
  if(!fire){fire={id:'campfire',label:'Fogueira',interactions:[]};rules.objectTypes.push(fire);}
  if(!economy.items.some(i=>i.id==='fogueira'))economy.items.push({id:'fogueira',name:'Fogueira',icon:'🔥',category:'other',piece:{group:'fogueira',shape:'single',cost:[{item:'madeira',count:4},{item:'pedra',count:3}]},placement:{stages:[{pack:'ilha',prop:'fogueira',objectType:'campfire'}]}});
  for(const dish of FISH_DISHES){
    const eat=[{attribute:food.id,delta:Math.max(1,Math.round(dish.food*food.max/6000))}];
    const item=economy.items.find(i=>i.id===dish.id);
    if(!item)economy.items.push({id:dish.id,name:dish.name,icon:'🍽️',category:'crafted',image:art[dish.id],eat});
    else{item.eat=eat;item.image??=art[dish.id];}
    const recipe=interactionSchema.parse({id:'receita-'+dish.id,label:dish.name,recipe:true,work:dish.work,skill:'cooking',
      requires:[{item:dish.raw,count:1}],gives:[{item:dish.id,count:1}],givesTo:'agent',workVisual:{motion:'stir',image:kitchen.spoon,particles:kitchen.steam}});
    // These six IDs are reserved for this content. Existing unrelated recipes are left alone.
    const index=fire.interactions.findIndex(i=>i.id===recipe.id);
    if(index<0)fire.interactions.push(recipe);else fire.interactions[index]=recipe;
  }
  rules.recipeSlots??=30;
}
