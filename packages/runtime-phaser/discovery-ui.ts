/** One optional, readable affordance at a time; presentation only, never blocks an action. */
import type {DiscoveryHint} from '../core/first-steps.ts';
import {t as tx} from '../core/strings.ts';
export type GuideContext={selected:boolean;ordering:boolean;choices:boolean;hasTarget?:boolean;queueFull:boolean;paused:boolean;placing:boolean;itemName?:string;buildingName?:string};
export function discoveryPresentation(h:DiscoveryHint,c:GuideContext):{text:string;target?:'people'|'order'|'choice'|'resource'|'bag'|'build'|'site'|'craft'|'inventory'|'shop'|'resume'}{
  if(h.kind==='select'||(['order','wood','stone','bag'].includes(h.kind)&&!c.selected))return {text:tx('descoberta.escolha_um_morador_na_ilha_ou_na_lista_de_personagens'),target:'people'};
  if(c.paused&&['order','wood','stone','build','craft'].includes(h.kind))return {text:tx('descoberta.retome_o_tempo_para_o_morador_poder_trabalhar'),target:'resume'};
  if(h.kind==='area')return c.ordering?{text:tx('descoberta.arraste_no_chao_para_marcar_uma_area_e_coletar_tudo_de_uma_vez')}:{text:'Toque no + de Nova ordem e arraste no chão para coletar uma área inteira.',target:'order'};
  if(['order','wood','stone'].includes(h.kind)){
    const name=c.itemName??'material',progress=h.have!==undefined&&h.need!==undefined?' · '+Math.min(h.have,h.need)+'/'+h.need:'';
    if(c.ordering)return c.choices?{text:tx('descoberta.escolha_a_acao_de_recolher')+name+progress+'.',target:'choice'}:{text:(c.hasTarget?'Clique no recurso destacado para recolher ':tx('descoberta.encontre_e_clique_em_um_recurso_que_de'))+name+progress+'.',target:'resource'};
    if(c.queueFull)return {text:tx('descoberta.a_coleta_esta_na_fila_voce_pode_explorar_enquanto_espera')};
    return {text:'Toque no + de Nova ordem para recolher '+name+progress+'.',target:'order'};
  }
  if(h.kind==='bag')return {text:tx('descoberta.abra_a_mochila_do_morador_e_entregue_os_materiais_da_construcao'),target:'bag'};
  if(h.kind==='build')return h.site?{text:'Clique na obra da '+(c.buildingName??tx('descoberta.estacao'))+' e escolha quem vai construir.',target:'site'}:{text:'Abra Construir e escolha '+(c.buildingName??tx('descoberta.a_estacao'))+'.',target:'build'};
  if(h.kind==='craft')return {text:'Clique em '+(c.buildingName??tx('descoberta.sua_estacao'))+' para experimentar uma receita.',target:'craft'};
  if(h.kind==='plant')return c.placing?{text:tx('descoberta.escolha_um_espaco_livre_no_chao_para_plantar')}:{text:tx('descoberta.abra_o_inventario_escolha_uma_semente_e_coloque_a_no_chao'),target:'inventory'};
  return {text:tx('descoberta.abra_a_loja_escolha_vender_e_negocie_um_excedente'),target:'shop'};
}

/** A real missing tool takes priority over a suggested discovery. No task is created here. */
export function missingToolGuide(people:readonly {id:string;name:string;missingItems?:readonly string[]}[],selected:string|undefined,tools:ReadonlySet<string>,stock:Readonly<Record<string,number>>,held:string){
  const ordered=[...people.filter(p=>p.id===selected),...people.filter(p=>p.id!==selected)];
  const available=(i:string)=>tools.has(i)&&(stock[i]??0)>0;
  if(held){const recipient=ordered.find(p=>p.missingItems?.includes(held)&&available(held));return recipient?{person:recipient.id,name:recipient.name,item:held,holding:true}:undefined;}
  for(const p of ordered){const item=p.missingItems?.find(available);if(item)return {person:p.id,name:p.name,item,holding:false};}
  return undefined;
}
