/** The island's six fish, for its installers and tests. Data and pictures in ./fish-art/items.json. */
import items from './fish-art/items.json' with {type:'json'};
import type {Economy} from '../../packages/core/storage.ts';
type FishItem=Economy['items'][number];
export const fishItems=items as readonly FishItem[];
export const fishSprite=fishItems[0].image!;
/** Older island documents may still call their first fish `fish`. */
export const fishArt=(id:string)=>fishItems.find(i=>i.id===(id==='fish'?'peixe':id));
/** Fill in image and species name for existing generic items; keep authored properties. */
export function fishDisplay(item:FishItem):FishItem{
  const art=fishArt(item.id);if(!art)return item;
  return {...item,name:/^peixe$/i.test(item.name)?art.name:item.name,image:item.image??art.image};
}
