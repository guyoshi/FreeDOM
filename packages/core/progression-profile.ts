/** Optional authored progression profile. All IDs, prices and lines belong to the game. */
import * as z from 'zod';
import {auditProgression,milestonesSchema} from './milestones.ts';
import {buildingSchema} from './construction.ts';
import {DISCOVERY_LINES,type DiscoveryLine} from './first-steps.ts';
import type {Project} from './model.ts';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/),qty=z.number().int().min(0).max(999999);
export const PROGRESSION_PATH='progression.json';
export const discoveryLinesSchema=z.record(id,z.record(z.enum(DISCOVERY_LINES),z.string().min(1).max(100)));
export type DiscoveryLines=z.infer<typeof discoveryLinesSchema>;
export const progressionProfileSchema=z.strictObject({version:z.literal(1),
  milestones:milestonesSchema,
  inventory:z.record(id,qty).optional(),
  buildings:z.record(id,buildingSchema.pick({cost:true,hours:true,builders:true,minBuilders:true}).partial()).optional(),
  offers:z.record(id,z.strictObject({price:qty.optional(),count:qty.optional()})).optional(),
  itemPrices:z.record(id,qty).optional(),
  starterProps:z.array(z.strictObject({id,pack:id,prop:id,x:z.number().int().min(0),y:z.number().int().min(0)})).max(100).optional(),
  guide:discoveryLinesSchema.optional()});
export type ProgressionProfile=z.infer<typeof progressionProfileSchema>;
export function applyProgression(project:Project,raw:unknown):Project{
  const p=progressionProfileSchema.parse(raw),e=project.economy;if(!project.settings)throw Error('Progressao requer settings.');if(!e)throw Error('Progressão requer economia.');
  // Authored-data traps the schema cannot see (origin pointing at a missing
  // achievement, duplicated reward, reward for a parked unlock, impossible
  // condition, future available without a real system) refuse here, at the
  // single validation gate every profile load/edit/play goes through, instead
  // of only surfacing when someone runs the audit by hand.
  const traps=auditProgression(p.milestones);
  if(traps.length)throw Error('Perfil de progressão com armadilha de dado: '+traps.join('; '));
  const known=new Set(e.items.map(i=>i.id)),builds=new Set((e.buildings??[]).map(b=>b.id)),offers=new Set(e.shop?.offers.map(o=>o.item)??[]);
  for(const item of [...Object.keys(p.inventory??{}),...Object.keys(p.itemPrices??{}),...Object.keys(p.milestones.offers??{}),...Object.keys(p.milestones.when??{})])if(!known.has(item))throw Error('Item de progressão desconhecido: '+item);
  for(const id of Object.keys(p.buildings??{}))if(!builds.has(id))throw Error('Construção de progressão desconhecida: '+id);
  for(const id of Object.keys(p.offers??{}))if(!offers.has(id))throw Error('Oferta de progressão desconhecida: '+id);
  for(const b of Object.values(p.buildings??{}))for(const c of b.cost??[])if(!known.has(c.item))throw Error('Material desconhecido: '+c.item);
  const scene=project.scene,existing=new Set((scene.packProps??[]).map(x=>x.id));
  /* Cena de teste (recorte de mapa, docs/TEST_SCENE.md) não recebe as peças iniciais do perfil:
     elas são do mapa de origem e cairiam fora do recorte. O jogo de verdade continua igual. */
  const props=project.settings.testScene?[]:(p.starterProps??[]).filter(x=>!existing.has(x.id));
  for(const x of props)if(x.x>=scene.width||x.y>=scene.height||!project.packs?.find(k=>k.id===x.pack)?.props.some(k=>k.id===x.prop))throw Error('Peça inicial inválida: '+x.id);
  return {...project,settings:{...project.settings,milestones:p.milestones},scene:{...scene,packProps:[...scene.packProps??[],...props]},
    economy:{...e,inventory:{...e.inventory,...p.inventory?{start:p.inventory}:{}},items:e.items.map(i=>p.itemPrices?.[i.id]===undefined?i:{...i,price:p.itemPrices[i.id]}),
      buildings:e.buildings?.map(b=>p.buildings?.[b.id]?buildingSchema.parse({...b,...p.buildings[b.id]}):b),shop:e.shop&&{...e.shop,offers:e.shop.offers.map(o=>({...o,...p.offers?.[o.item]}))}}};
}
export const discoveryLine=(lines:DiscoveryLines|undefined,model:string,step:DiscoveryLine)=>lines?.[model]?.[step];
