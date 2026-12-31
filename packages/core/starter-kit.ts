/** Starting kit and one-off progression grants.
 *
 * A game may author `settings.start.seedGift` (the seed the starting
 * resident hands over after the first talk, varying by resident model) and
 * `grants` on a milestone (items handed over once when that milestone is
 * reached). The island game predates both fields, so `installStarterKit`
 * recognises its economy in memory — the same way tide/starter drops are
 * installed — and applies the agreed kit without rewriting the game file:
 * a new game starts with only the axe, the starting resident brings the
 * seed, and bed/table/chair/chest arrive with milestone 2 ("Um teto").
 * A loaded save is never touched here: only the project data is prepared,
 * and the game marks already-reached milestones as granted on load. */
import type {Project} from './model.ts';
import {accepts,type Store} from './storage.ts';

export type Counts=Record<string,number>;

/** Seed each starting resident brings. Carrot for Conélio the rabbit, as
 * asked; the others follow their character among the milestone-1 seeds. */
export const ISLAND_SEED_GIFT:Record<string,Counts>={
  lina:{'seed-wheat':3},        // Tavares, the founder: wheat to begin the plan
  noah:{'seed-carrot':2},       // Conélio the rabbit: carrot
  mira:{'semente-morango':5},   // Mira the owl: strawberry
  dora:{'seed-potato':2},       // Dora the capybara: potato
  violeta:{'semente-morango':5},
  bruno:{'seed-potato':2},
  theo:{'seed-wheat':3},
  rafa:{'seed-carrot':2},
  lola:{'semente-morango':5},
  otto:{'seed-wheat':3},
  rosa:{'semente-morango':5},
};
export const ISLAND_SEED_FALLBACK:Counts={'seed-wheat':3};
/** Furniture that used to sit in the starting inventory: it now arrives
 * with the first house, at milestone 2. */
export const ISLAND_HOUSE_KIT:Counts={cama_simples:1,mesa_pequena:1,cadeira:1,bau:1};

const ISLAND_SIGNATURE=['machado','seed-wheat','seed-carrot','cama_simples','mesa_pequena','cadeira','bau'];

/** Prepares the island kit in memory. Returns whether the project is the
 * island game (recognised by its economy and milestones). Idempotent, and
 * authored `seedGift`/`grants` in the data always win over the defaults. */
export function installStarterKit(project:Project):boolean{
  const economy=project.economy,milestones=project.settings?.milestones;
  if(!economy||!milestones||milestones.list.length<2)return false;
  const items=new Set(economy.items.map(i=>i.id));
  if(!ISLAND_SIGNATURE.every(id=>items.has(id)))return false;
  // Only the axe in hand, nothing hidden in the warehouse or house stock.
  economy.inventory.start={machado:1};
  economy.warehouse.start={};
  const stock=project.settings?.houses?.stock;
  if(stock)for(const id of Object.keys(ISLAND_HOUSE_KIT))delete stock[id];
  project.settings!.start??={};
  project.settings!.start.seedGift??={byResident:structuredClone(ISLAND_SEED_GIFT),fallback:{...ISLAND_SEED_FALLBACK}};
  const second=milestones.list[1];
  second.grants={...ISLAND_HOUSE_KIT,...second.grants};
  return true;
}

/** What the starting resident hands over, by resident model. */
export function seedGiftFor(project:Project,model:string|undefined):Counts|undefined{
  const gift=project.settings?.start?.seedGift;
  if(!gift)return undefined;
  const counts=(model&&gift.byResident?.[model])||gift.fallback;
  return counts&&Object.values(counts).some(n=>n>0)?{...counts}:undefined;
}

/** Hands items to the player once: inventory first, warehouse when the
 * inventory has no free slot for a kind, and never lost — if both are
 * full the item still lands in the inventory, over the slot limit. */
export function grantItems(store:Store,slots:{inventory:number;warehouse:number},counts:Counts):void{
  for(const [item,n] of Object.entries(counts)){
    if(!Number.isInteger(n)||n<=0)continue;
    const into=accepts(store.inventory,slots.inventory,item)?store.inventory
      :accepts(store.warehouse,slots.warehouse,item)?store.warehouse:store.inventory;
    into[item]=(into[item]??0)+n;
  }
}
