/** Places the map window lists, derived from live world state. Pure data:
 *  the view only draws them. Farm animals are not residents: the chickens,
 *  cows and sheep the player keeps, never the talking neighbours. This
 *  generation was lost once when a copy without it was published over the
 *  map (29/12/2026); it lives here, tested, so the "Animais da fazenda"
 *  tab cannot silently go empty again while animals exist. */
import type {FarmAnimal,FarmSpecies} from './farm-animals.ts';

export type FarmMapPlace={id:string;kind:'farm';x:number;y:number;name:string;detail:string};

/** One map place per farm animal on the map, named by species, with its
 *  variant and region as the detail. Animals under fog are filtered by the
 *  caller, like every other place. */
export function farmMapPlaces(
  animals:readonly (FarmAnimal&{speciesDef:FarmSpecies})[],
  region:(x:number,y:number)=>string,
):FarmMapPlace[]{
  return animals.map(a=>{
    const variant=a.speciesDef.variants.find(v=>v.id===a.variant)?.name;
    return {id:'fazenda:'+a.id,kind:'farm' as const,x:a.x,y:a.y,
      name:a.speciesDef.name,
      detail:(variant?variant+' · ':'')+region(a.x,a.y)};
  });
}
