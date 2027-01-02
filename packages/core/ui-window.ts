/** A janela montada por dados: as linhas de uma lista, o filtro ligado, o detalhe da linha
 *  escolhida e quais botões podem ser apertados agora.
 *
 *  Dado puro: sem DOM, sem guardar nada. O motor entrega os dados (o que o jogador carrega e o
 *  catálogo); a tela só diz onde cada parte fica. Quem desenha é `runtime-phaser/ui.ts`, e o
 *  Studio usa esse mesmo renderizador — uma conta só para os dois (docs/UI-WINDOW.md).
 *
 *  A regra do descarte é a mesma de `core/storage.discard`: a quantidade precisa existir e a
 *  última de um grupo `keep` fica. Aqui ela só responde "pode?" para o botão; quem tira do
 *  inventário é o motor, nunca a tela. */
import type {Screen,Widget} from './ui.ts';
import type {Counts} from './storage.ts';

/** Uma linha do catálogo, o que a lista e o detalhe precisam saber. */
export type WindowItem={id:string;name:string;category?:string;description?:string;price?:number;
  /** Grupo que nunca é descartado até a última (core/storage.discard). */
  keep?:string};
export type WindowData={
  /** O que o jogador carrega, por item. */
  inventory:Counts;
  /** O catálogo na ordem em que a lista mostra. */
  items:readonly WindowItem[];
  /** Quantas unidades de cada grupo `keep` o jogador tem ao todo (core/storage keptCount / Game.kept). */
  kept?:Record<string,number>};
export type WindowState={
  /** Filtro ligado por lista (id da aba). */
  filter?:Record<string,string>;
  /** Linha escolhida por lista (id do item). */
  selected?:Record<string,string>;
  /** Quantos usar no botão (o passo do −/+), por lista; sem escolha vale 1. */
  amount?:Record<string,number>};
/** O que o jogo responde sobre si mesmo, por botão: pode agora? Se não, por quê?
 *  Só o hospedeiro sabe se dá para presentear, colocar no chão ou pegar na mão. */
export type HostAnswers=Record<string,{enabled:boolean;why?:string}>;
export type WindowRow={id:string;name:string;count:number;category:string};
export type WindowButton={id:string;label:string;enabled:boolean;why?:string};
export type WindowTab={id:string;label:string;count:number;active:boolean};
export type WindowPlan={
  /** Por lista: as linhas que passam no filtro, a escolhida, o teto de linhas e quantos usar. */
  lists:Record<string,{rows:WindowRow[];selected:string;visible:number;empty:string;amount:number}>;
  /** Por filtro: as abas com a contagem de cada uma e qual está ligada. */
  filters:Record<string,{of:string;tabs:WindowTab[]}>;
  /** Por detalhe: a linha escolhida, as linhas de texto dela e quantos usar. */
  details:Record<string,{of:string;row?:WindowRow;lines:string[];amount:number}>;
  /** Por botão: pode apertar agora? Se não, por quê. */
  buttons:Record<string,WindowButton>};

type FiltersWidget=Extract<Widget,{type:'filters'}>;
type ListWidget=Extract<Widget,{type:'list'}>;
type DetailWidget=Extract<Widget,{type:'detail'}>;
type ButtonWidget=Extract<Widget,{type:'button'}>;

/** Todos os componentes da tela, na ordem em que foram escritos. */
export const widgetsOf=(screen:Screen)=>screen.groups.flatMap(g=>g.widgets);
/** Achar um componente por id e tipo na tela, como o validador promete. */
export const widgetOf=<T extends Widget['type']>(screen:Screen,id:string,type:T)=>
  widgetsOf(screen).find((w):w is Extract<Widget,{type:T}>=>w.id===id&&w.type===type);

/** As linhas que um filtro deixa passar: o que o jogador tem, no catálogo, na ordem do catálogo. */
export function inventoryRows(data:WindowData,category?:string):WindowRow[]{
  const rows:WindowRow[]=[];
  for(const item of data.items){
    const count=data.inventory[item.id]??0;
    if(count<1)continue;
    if(category&&item.category!==category)continue;
    rows.push({id:item.id,name:item.name,count,category:item.category??'other'});
  }
  return rows;
}
/** Itens no inventário que o catálogo não conhece: a lista não tem nome nem ícone para eles. */
export function unknownItems(data:WindowData):string[]{
  const known=new Set(data.items.map(i=>i.id));
  return Object.entries(data.inventory).filter(([id,count])=>count>0&&!known.has(id)).map(([id])=>id);
}
/** Por que a linha escolhida não pode ser descartada (nada = pode). Mesma regra de
 *  `core/storage.discard`: a quantidade existe e a última de um grupo `keep` fica. */
export function discardBlock(data:WindowData,row:WindowRow|undefined,amount=1):string|undefined{
  if(!row)return 'Escolha um item.';
  if(amount<1||amount>row.count)return 'Não há essa quantidade.';
  const group=data.items.find(i=>i.id===row.id)?.keep;
  if(group!==undefined&&(data.kept?.[group]??row.count)-amount<1)return 'Esta é a sua última: não dá para descartar.';
  return undefined;
}
const tabOf=(w:FiltersWidget|undefined,asked:string|undefined)=>w?w.tabs.find(t=>t.id===asked)??w.tabs[0]:undefined;
/** Quantos usar: o que o jogador pediu, limitado ao que existe na linha (nunca zero). */
const amountOf=(asked:number|undefined,row:WindowRow|undefined)=>Math.max(1,Math.min(asked??1,row?.count??1));

/** O retrato da janela agora: listas, filtros, detalhes e botões. `host` é o que o jogo responde
 *  sobre si mesmo (pode vender? pode presentear?); sem resposta, a ação de hospedeiro fica apagada. */
/** A pergunta que a janela faz antes de jogar fora: o texto pronto, ou undefined quando não há o
 *  que perguntar (nada escolhido, quantidade zero, ou o motor já barra o descarte — nesse caso a
 *  janela mostra o motivo em `discardBlock` e não pergunta nada). */
export function discardAsk(data:WindowData,row:WindowRow|undefined,amount=1):{title:string;body:string;ok:string;cancel:string}|undefined{
  if(!row||amount<1||discardBlock(data,row,amount))return undefined;
  const what=`${amount} ${row.name}`;
  return {title:'Jogar fora?',body:`Isto joga fora ${what} para sempre. Não dá para recuperar.`,ok:'Jogar fora',cancel:'Deixar como está'};
}
export function planWindow(screen:Screen,data:WindowData,state:WindowState={},host:HostAnswers={}):WindowPlan{
  const widgets=widgetsOf(screen),plan:WindowPlan={lists:{},filters:{},details:{},buttons:{}};
  const filtersFor=(listId:string)=>widgets.find((w):w is FiltersWidget=>w.type==='filters'&&w.of===listId);
  const activeTab=(listId:string)=>tabOf(filtersFor(listId),state.filter?.[listId]);
  // Filtros primeiro: a lista precisa saber qual aba está ligada.
  for(const w of widgets){
    if(w.type!=='filters')continue;
    const on=tabOf(w,state.filter?.[w.of]);
    plan.filters[w.id]={of:w.of,tabs:w.tabs.map(t=>({id:t.id,label:t.label,count:inventoryRows(data,t.category).length,active:t.id===on?.id}))};
  }
  for(const w of widgets){
    if(w.type!=='list')continue;
    const rows=inventoryRows(data,activeTab(w.id)?.category);
    const asked=state.selected?.[w.id],selected=rows.some(r=>r.id===asked)?asked!:(rows[0]?.id??'');
    const row=rows.find(r=>r.id===selected);
    plan.lists[w.id]={rows,selected,visible:Math.max(1,Math.min(w.visible??40,Math.max(1,rows.length))),empty:w.empty??'Nada aqui ainda.',amount:amountOf(state.amount?.[w.id],row)};
  }
  for(const w of widgets){
    if(w.type!=='detail')continue;
    const list=plan.lists[w.of],row=list?.rows.find(r=>r.id===list.selected);
    const line=row?data.items.find(i=>i.id===row.id)?.description:undefined;
    plan.details[w.id]={of:w.of,row,amount:list?.amount??1,
      lines:row?[row.count===1?'1 unidade':`${row.count} unidades`,...(line?[line]:[])]:[list?.empty??'Nada aqui ainda.']};
  }
  for(const w of widgets){
    if(w.type!=='button')continue;
    if(w.action.kind==='discard'){
      const list=plan.lists[w.action.of],row=list?.rows.find(r=>r.id===list.selected);
      const why=discardBlock(data,row,list?.amount??1);
      plan.buttons[w.id]={id:w.id,label:w.label,enabled:!why,why};
    }else if(w.action.kind==='host'){
      // Quem sabe é o jogo: ele responde por este botão; sem resposta, não é hora.
      const answer=host[w.id];
      plan.buttons[w.id]={id:w.id,label:w.label,enabled:answer?.enabled??false,
        why:answer?.why??(answer?'':'O jogo ainda não respondeu por esta ação.')};
    }else plan.buttons[w.id]={id:w.id,label:w.label,enabled:true};
  }
  return plan;
}
/** A linha escolhida numa lista, do jeito que quem chama precisa (o descarte, por exemplo). */
export function selectedRow(plan:WindowPlan,listId:string):WindowRow|undefined{
  const list=plan.lists[listId];
  return list?.rows.find(r=>r.id===list.selected);
}
/** Os componentes da janela por tipo, para o Studio e os testes lerem a tela sem vasculhar grupos. */
export const windowLists=(screen:Screen)=>widgetsOf(screen).filter((w):w is ListWidget=>w.type==='list');
export const windowFilters=(screen:Screen)=>widgetsOf(screen).filter((w):w is FiltersWidget=>w.type==='filters');
export const windowDetails=(screen:Screen)=>widgetsOf(screen).filter((w):w is DetailWidget=>w.type==='detail');
export const windowButtons=(screen:Screen)=>widgetsOf(screen).filter((w):w is ButtonWidget=>w.type==='button');
