/** One optional, readable affordance at a time; presentation only, never blocks an action. */
import type {DiscoveryHint} from '../core/first-steps.ts';
export type GuideContext={selected:boolean;ordering:boolean;choices:boolean;hasTarget?:boolean;queueFull:boolean;paused:boolean;placing:boolean;itemName?:string;buildingName?:string};
export function discoveryPresentation(h:DiscoveryHint,c:GuideContext):{text:string;target?:'people'|'order'|'choice'|'resource'|'bag'|'build'|'site'|'craft'|'inventory'|'shop'|'resume'}{
  if(h.kind==='select'||(['order','wood','stone','bag'].includes(h.kind)&&!c.selected))return {text:'Escolha um morador na ilha ou na lista de personagens.',target:'people'};
  if(c.paused&&['order','wood','stone','build','craft'].includes(h.kind))return {text:'Retome o tempo para o morador poder trabalhar.',target:'resume'};
  if(h.kind==='area')return c.ordering?{text:'Arraste no chão para marcar uma área e coletar tudo de uma vez.'}:{text:'Toque no + de Nova ordem e arraste no chão para coletar uma área inteira.',target:'order'};
  if(['order','wood','stone'].includes(h.kind)){
    const name=c.itemName??'material',progress=h.have!==undefined&&h.need!==undefined?' · '+Math.min(h.have,h.need)+'/'+h.need:'';
    if(c.ordering)return c.choices?{text:'Escolha a ação de recolher '+name+progress+'.',target:'choice'}:{text:(c.hasTarget?'Clique no recurso destacado para recolher ':'Encontre e clique em um recurso que dê ')+name+progress+'.',target:'resource'};
    if(c.queueFull)return {text:'A coleta está na fila. Você pode explorar enquanto espera.'};
    return {text:'Toque no + de Nova ordem para recolher '+name+progress+'.',target:'order'};
  }
  if(h.kind==='bag')return {text:'Abra a mochila do morador e entregue os materiais da construção.',target:'bag'};
  if(h.kind==='build')return h.site?{text:'Clique na obra da '+(c.buildingName??'estação')+' e escolha quem vai construir.',target:'site'}:{text:'Abra Construir e escolha '+(c.buildingName??'a estação')+'.',target:'build'};
  if(h.kind==='craft')return {text:'Clique em '+(c.buildingName??'sua estação')+' para experimentar uma receita.',target:'craft'};
  if(h.kind==='plant')return c.placing?{text:'Escolha um espaço livre no chão para plantar.'}:{text:'Abra o Inventário, escolha uma semente e coloque-a no chão.',target:'inventory'};
  return {text:'Abra a Loja, escolha Vender e negocie um excedente.',target:'shop'};
}

/** A real missing tool takes priority over a suggested discovery. No task is created here. */
export function missingToolGuide(people:readonly {id:string;name:string;missingItems?:readonly string[]}[],selected:string|undefined,tools:ReadonlySet<string>,stock:Readonly<Record<string,number>>,held:string){
  const ordered=[...people.filter(p=>p.id===selected),...people.filter(p=>p.id!==selected)];
  const available=(i:string)=>tools.has(i)&&(stock[i]??0)>0;
  if(held){const recipient=ordered.find(p=>p.missingItems?.includes(held)&&available(held));return recipient?{person:recipient.id,name:recipient.name,item:held,holding:true}:undefined;}
  for(const p of ordered){const item=p.missingItems?.find(available);if(item)return {person:p.id,name:p.name,item,holding:false};}
  return undefined;
}
