/** Portable, data-driven inventory items placed on the map. Growth is a timed
 * stage transition triggered by a completed ordinary simulation interaction. */
import * as z from 'zod';
import type {Economy} from './storage.ts';
import type {Point,Project,Scene} from './model.ts';
import type {Rules} from './rules.ts';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/);
export const placementSchema=z.strictObject({
  /** Seed must replace this prepared plot, rather than a free tile. */
  requiresPlot:z.strictObject({item:id,stage:z.number().int().min(0)}).optional(),
  stages:z.array(z.strictObject({
    pack:id,prop:id,objectType:id.optional(),
    advanceOn:id.optional(),waitTicks:z.number().int().min(0).max(1000000).optional(),
    /** The same wait in game days, the readable way to pace a plant: 2 is two days,
     * 0.5 half a day. Converted with the project's day length; waitTicks wins if both. */
    waitDays:z.number().min(0).max(3650).optional(),
    /** Start the timer without an interaction, or when the simulation weather matches. */
    autoAdvance:z.boolean().optional(),advanceOnWeather:z.array(z.enum(['clear','rain','storm'])).min(1).max(3).optional(),
    removeOn:id.optional(),
    /** The object can be harvested directly by the player using this interaction. */
    playerAction:id.optional(),
    batchAction:id.optional(),
    /** Stage shown during timed growth, such as wet soil. */
    waitingProp:id.optional(),
    /** Restore a prepared plot when the crop is removed or harvested. */
    restorePlot:z.strictObject({item:id,stage:z.number().int().min(0)}).optional()
  })).min(1).max(16)
});
export const placedSchema=z.array(z.strictObject({
  id,mapId:id,item:id,x:z.number().int().min(0),y:z.number().int().min(0),
  stage:z.number().int().min(0),remaining:z.number().int().min(1).optional(),
  /** Grown with fertilizer: the harvest is bigger. */ rich:z.literal(true).optional(),
  /** Interaction already paid for the next stage: a tool that waters twice carries one watering ahead. */ soaked:id.optional(),
  /** Ticks an empty prepared plot has sat unplanted. */ idle:z.number().int().min(0).optional()
})).max(100000);
export type Placed=z.infer<typeof placedSchema>[number];
export type Placement=z.infer<typeof placementSchema>;
/** A stage's wait in simulation ticks, from waitTicks or waitDays. */
export const stageWaitTicks=(s:{waitTicks?:number;waitDays?:number},dayTicks:number)=>
  s.waitTicks??(s.waitDays===undefined?undefined:s.waitDays>0?Math.max(1,Math.round(s.waitDays*dayTicks)):0);
export const stageOf=(economy:Economy|undefined,p:Placed)=>economy?.items.find(i=>i.id===p.item)?.placement?.stages[p.stage];
/** Which drawing a fence or gate uses, from the neighbours of the same group: N=1, E=2, S=4, W=8. */
export function pieceProp(economy:Economy,p:Placed,here:readonly Placed[],base:string){
  const items=economy.items,piece=items.find(i=>i.id===p.item)?.piece!;
  const links=(x:number,y:number)=>here.some(o=>o.x===x&&o.y===y&&items.find(i=>i.id===o.item)?.piece?.group===piece.group);
  const mask=(links(p.x,p.y-1)?1:0)|(links(p.x+1,p.y)?2:0)|(links(p.x,p.y+1)?4:0)|(links(p.x-1,p.y)?8:0);
  if(piece.shape==='single')return base;
  // A gate stands across the line it closes: vertical only when the fence runs north-south.
  return piece.shape==='gate'?base+((mask&5)&&!(mask&10)?'-v':'-h'):base+'-'+mask;
}
export function withPlacements(map:Scene,economy:Economy|undefined,placements:readonly Placed[]):Scene{
  const here=placements.filter(p=>p.mapId===map.id);if(!here.length)return map;
  const objects=[...map.objects??[]],packProps=[...map.packProps??[]];
  for(const p of here){
    const s=stageOf(economy,p);if(!s)continue;
    const def=economy!.items.find(i=>i.id===p.item);
    packProps.push({id:p.id,pack:s.pack,prop:def?.piece?pieceProp(economy!,p,here,s.prop):p.remaining&&s.waitingProp?s.waitingProp:s.prop,x:p.x,y:p.y});
    if(s.objectType)objects.push({id:p.id,type:s.objectType,x:p.x,y:p.y});
  }
  return {...map,objects,packProps};
}
export function validatePlacements(project:Project,rules?:Rules){
  if(rules)for(const type of rules.objectTypes)for(const action of type.interactions){
    const r=action.replacement;if(!r)continue;
    const def=project.packs?.find(p=>p.id===r.pack)?.props.find(p=>p.id===r.prop);
    if(!def)throw Error('Arte de substituição ausente: '+r.pack+':'+r.prop);
    if(r.followUp&&!rules.objectTypes.find(t=>t.id===def.interactionType)?.interactions.some(a=>a.id===r.followUp))throw Error('Continuação de substituição inválida: '+r.followUp);
  }
  const items=project.economy?.items??[];
  for(const pack of project.packs??[])for(const def of pack.props)if(def.fruit){
    if(!items.some(i=>i.id===def.fruit!.item))throw Error('Item de recurso renovável ausente: '+def.fruit.item);
    if(rules&&!rules.objectTypes.find(t=>t.id===def.interactionType)?.interactions.some(a=>a.fruitHarvest))throw Error('Interação de colheita ausente: '+pack.id+':'+def.id);
  }
  if(rules&&project.economy)for(const f of [...rules.fishing??[],...rules.fishingSpots?.species??[]])if(!items.some(i=>i.id===f.item))throw Error('Peixe do catálogo ausente: '+f.item);
  if(project.economy){
    const need=(where:string,...ids:(string|undefined)[])=>{for(const id of ids)if(id&&!items.some(i=>i.id===id))throw Error('Item ausente em '+where+': '+id);};
    need('adubo',project.economy.fertilizer?.item);need('desgaste',rules?.wear?.repair.item);
    for(const b of project.economy.buildings??[])for(const r of b.recycle?.items??[]){
      need(b.name,r.item,...r.gives.map(g=>g.item));
      if(r.money&&!project.economy.currencies.some(c=>c.id===r.money!.currency))throw Error('Moeda ausente em '+b.name+': '+r.money.currency);
    }
    for(const t of rules?.objectTypes??[])for(const a of t.interactions)need(t.label,...(a.finds??[]).map(f=>f.item));
  }
  const validPlot=(ref:{item:string;stage:number})=>!!items.find(i=>i.id===ref.item)?.placement?.stages[ref.stage];
  const prep=project.economy?.groundPreparation;
  for(const s of project.economy?.soils??[]){
    const [pack,material]=s.material.split(':');if(!project.packs?.find(p=>p.id===pack)?.materials.some(m=>m.id===material))throw Error('Chão inexistente em soils: '+s.material);
    for(const item of s.plants)if(!items.some(i=>i.id===item))throw Error('Item inexistente em soils: '+item);
  }
  if(prep&&(!items.find(i=>i.id===prep.item)?.placement?.stages[0]?.advanceOn))throw Error('Preparo de solo inválido.');
  for(const item of items)if(item.placement?.requiresPlot&&!validPlot(item.placement.requiresPlot))throw Error('Solo exigido inválido: '+item.id);
  for(const item of items)for(const [i,s] of (item.placement?.stages??[]).entries()){
    // A piece names a family of drawings (cerca-0…15, portao-h/-v), not a single one.
    const first=item.piece&&item.piece.shape!=='single'?s.prop+(item.piece.shape==='gate'?'-h':'-0'):s.prop;
    const def=project.packs?.find(p=>p.id===s.pack)?.props.find(p=>p.id===first);
    if(s.waitingProp&&!project.packs?.find(p=>p.id===s.pack)?.props.some(p=>p.id===s.waitingProp))throw Error('Arte de crescimento ausente');
    if(s.restorePlot&&!validPlot(s.restorePlot))throw Error('Solo restaurado inválido');
    if(!def)throw Error('Arte de colocação ausente: '+s.pack+':'+s.prop);
    if((s.advanceOn||s.autoAdvance||s.advanceOnWeather)&&((s.waitTicks===undefined&&s.waitDays===undefined)||i===item.placement!.stages.length-1))throw Error('Próxima etapa de colocação inválida: '+item.id);
    if((s.autoAdvance||s.advanceOnWeather)&&!(s.waitTicks!==undefined?s.waitTicks>0:(s.waitDays??0)>0))throw Error('Transição automática requer tempo positivo: '+item.id);
    if((s.advanceOn||s.removeOn||s.playerAction||s.batchAction)&&!s.objectType)throw Error('Interação de colocação sem tipo: '+item.id);
    if(rules&&s.objectType){
      const type=rules.objectTypes.find(t=>t.id===s.objectType);
      if(!type||[s.advanceOn,s.removeOn,s.playerAction,s.batchAction].filter(Boolean).some(a=>!type.interactions.some(x=>x.id===a)))throw Error('Interação de colocação ausente: '+item.id);
    }
  }
}
