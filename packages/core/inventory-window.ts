/** A cola entre o inventário do jogo e a janela montada por dados (docs/UI-WINDOW.md).
 *
 *  O HUD já tem o que a janela precisa: o `store` (o que o jogador carrega), o catálogo do
 *  projeto (`economy.items`) e a tela declarada (`project.ui`). Aqui não há DOM nem estado: são
 *  duas funções puras que montam os dados e as respostas do jogo. Quem desenha continua sendo
 *  `runtime-phaser/ui.ts`; quem age continua sendo o jogo. */
import {itemDescription,keptCount} from './storage.ts';
import type {Economy,Store} from './storage.ts';
import {uiOf} from './ui.ts';
import type {Screen,Ui} from './ui.ts';
import type {HostAnswers,WindowData} from './ui-window.ts';

/** A tela que o projeto declarou para o inventário: a primeira de menu com uma lista e um detalhe.
 *  Sem tela declarada, devolve undefined e o jogo segue com a janela que já tem. */
export function inventoryScreen(ui:Ui):Screen|undefined{
  return ui.screens.find(s=>s.kind==='menu'&&s.groups.some(g=>g.widgets.some(w=>w.type==='list'))
    &&s.groups.some(g=>g.widgets.some(w=>w.type==='detail')));
}
/** Os dados da janela do inventário, do jeito que o jogador está agora. */
export function inventoryData(store:Store,economy:Economy):WindowData{
  const kept:Record<string,number>={};
  for(const item of economy.items)if(item.keep&&kept[item.keep]===undefined)kept[item.keep]=keptCount(store,economy,item.keep);
  return {inventory:store.inventory,
    items:economy.items.map(item=>({id:item.id,name:item.name,category:item.category,
      description:itemDescription(item),price:item.price,keep:item.keep})),
    kept};
}
/** O que o jogo sabe responder sobre cada botão de hospedeiro (vender, presentear, pegar na mão,
 *  colocar no chão, abrir o armazém). O que não vier respondido fica apagado na janela. */
export type InventoryHostState={
  /** Vender: id do item → pode vender agora? e por quê não. */
  sell?:(item:string)=>{ok:boolean;why?:string};
  /** Presentear: há alguém escolhido para receber? */
  gift?:boolean;
  /** Pegar na mão: o item é o da mão de agora? */
  take?:(item:string)=>boolean;
  /** Colocar no chão: pode colocar este item? */
  place?:(item:string)=>boolean;
  /** Abrir o armazém: sempre que a janela do armazém existir. */
  open?:boolean};
/** As respostas por botão, para `planWindow(screen, data, state, host)`. */
export function inventoryAnswers(screen:Screen,state:InventoryHostState,itemOf:(listId:string)=>string|undefined):HostAnswers{
  const out:HostAnswers={};
  for(const g of screen.groups)for(const w of g.widgets){
    if(w.type!=='button'||w.action.kind!=='host')continue;
    const item=itemOf(w.action.of);
    if(w.action.do==='sell'){
      const r=item&&state.sell?state.sell(item):{ok:false,why:'Escolha um item.'};
      out[w.id]={enabled:!!r.ok,why:r.why};
    }else if(w.action.do==='gift')out[w.id]={enabled:!!state.gift&&!!item,why:item?(state.gift?undefined:'Escolha quem vai receber.'):'Escolha um item.'};
    else if(w.action.do==='take')out[w.id]={enabled:!!item&&!!state.take?.(item),why:item?'Este item não vai para a mão agora.':'Escolha um item.'};
    else if(w.action.do==='place')out[w.id]={enabled:!!item&&!!state.place?.(item),why:item?'Este item não pode ir para o chão.':'Escolha um item.'};
    else if(w.action.do==='open')out[w.id]={enabled:!!state.open,why:state.open?undefined:'O armazém não está disponível.'};
  }
  return out;
}
/** Atalho para quem hospeda: a tela declarada, se houver (a mesma que `uiOf` devolve). */
export const declaredInventory=(project:{ui?:Ui})=>{const screen=inventoryScreen(uiOf(project));return screen;};
