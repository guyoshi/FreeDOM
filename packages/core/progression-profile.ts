/** Optional authored progression profile. All IDs, prices and lines belong to the game. */
import * as z from 'zod';
import {auditProgression,milestonesSchema,type Goal} from './milestones.ts';
import {buildingSchema} from './construction.ts';
import {itemGroup} from './collection.ts';
import {farmSpecies} from './farm-animals.ts';
import {houseCatalog} from './houses.ts';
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
  // Cross-references the pure audit cannot see without the project: a gate, origin, reward, grant or
  // goal naming a building/offer/house piece/item that does not exist parses fine and then silently
  // never opens, never delivers or never counts. House keys are catalogue item ids plus `wall:<paint>`
  // and `floor:<paint>` (the forms the house lock actually consults). A parked origin
  // (`available:false`) is prepared content whose target may not exist yet, so it is not checked;
  // raw unlock keys of other kinds (`discovery:<id>`, future systems) belong to their owning system.
  const catalog=houseCatalog(project.settings.houses);
  const houseKeys=new Set([...catalog.items.map(i=>i.id),
    ...catalog.paints.wall.map(paint=>'wall:'+paint.id),...catalog.paints.floor.map(paint=>'floor:'+paint.id)]);
  const dead:string[]=[];
  const checkKey=(owner:string,key:string)=>{
    const cut=key.indexOf(':');if(cut<1)return;
    const kind=key.slice(0,cut),target=key.slice(cut+1);
    if(kind==='building'&&!builds.has(target))dead.push(`${owner} aponta para construção inexistente: ${key}`);
    else if(kind==='offer'&&!known.has(target))dead.push(`${owner} aponta para oferta de item inexistente: ${key}`);
    else if(kind==='house'&&!houseKeys.has(target))dead.push(`${owner} aponta para peça de casa inexistente: ${key}`);
  };
  const m=p.milestones;
  for(const id of Object.keys(m.buildings??{}))checkKey('portão',`building:${id}`);
  for(const id of Object.keys(m.house??{}))checkKey('portão',`house:${id}`);
  for(const [key,origin] of Object.entries(m.origins??{}))
    if(origin.available!==false)checkKey('origem',key);
  // A `stock` goal counts a category/collection group (`of`) and an `animals`
  // goal counts one farm species (`of`): a name no item/species carries counts
  // zero forever, exactly like a missing item id.
  const stockGroups=new Set(e.items.flatMap(item=>[item.category??'',
    itemGroup({id:item.id,name:item.name??item.id,category:item.category??''})]));
  const species=new Set(farmSpecies(project.settings.farmAnimals).map(s=>s.id));
  const checkGoal=(owner:string,goal:Goal)=>{
    if(goal.kind==='built'&&goal.of&&!builds.has(goal.of))
      dead.push(`${owner} pede construir ${goal.of}, construção inexistente: nunca conta`);
    if(goal.kind==='stock'&&goal.of&&!goal.items?.length&&!stockGroups.has(goal.of))
      dead.push(`${owner} conta o estoque da categoria/grupo ${goal.of}, que nenhum item do projeto tem: nunca conta`);
    if(goal.kind==='animals'&&goal.of&&!species.has(goal.of))
      dead.push(`${owner} conta animais da espécie ${goal.of}, que não existe nas espécies de fazenda do projeto: nunca conta`);
    if(goal.kind==='stock'||goal.kind==='placed')
      for(const item of goal.items??[])if(!known.has(item))
        dead.push(`${owner} conta o item inexistente ${item}: nunca conta`);
  };
  m.list.forEach((milestone,i)=>{
    const owner=`marco ${i+1} (${milestone.name})`;
    for(const goal of [...(milestone.required??[]),...(milestone.optional??[])])checkGoal(owner,goal);
    for(const item of Object.keys(milestone.grants??{}))if(!known.has(item))
      dead.push(`${owner} entrega o item inexistente ${item}`);
  });
  for(const [kind,entries] of [['achievement',m.achievements],['discovery',m.discoveries]] as const)
    for(const entry of entries??[]){
      const owner=`${kind}:${entry.id}`;
      for(const goal of [...(entry.condition.all??[]),...(entry.condition.any??[])])checkGoal(owner,goal);
      for(const id of entry.rewards?.house??[])checkKey(`recompensa de ${owner}`,`house:${id}`);
      for(const id of entry.rewards?.buildings??[])checkKey(`recompensa de ${owner}`,`building:${id}`);
      for(const id of entry.rewards?.offers??[])checkKey(`recompensa de ${owner}`,`offer:${id}`);
      for(const key of entry.rewards?.unlocks??[])checkKey(`recompensa de ${owner}`,key);
      for(const item of Object.keys(entry.rewards?.items??{}))if(!known.has(item))
        dead.push(`recompensa de ${owner} entrega o item inexistente ${item}`);
    }
  // A sale season the project's calendar never declares never matches the
  // sale moment; the rain shortcut is the one exception (`onSale` returns
  // true in the rain before the season check), so a rain window naming an
  // undeclared season still sells when it rains and is not refused.
  const declaredSeasons=new Set((project.settings.calendar?.seasons??[]).map(season=>season.id));
  for(const [item,when] of Object.entries(m.when??{}))
    if(!when.rain)for(const season of when.seasons??[])
      if(!declaredSeasons.has(season))
        dead.push(`janela de venda de ${item} nomeia a estação ${season}, que o calendário do projeto não declara: nunca entra`);
  if(dead.length)throw Error('Perfil de progressão com referência morta: '+dead.join('; '));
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
