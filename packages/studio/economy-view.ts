/** Editor de economia (Lote D, item D5): oferta, preço, custo e desbloqueio numa tela só, sobre as
 *  mesmas funções puras da linha de comando (`core/economy-screen.ts`). O desbloqueio aparece pelo
 *  nome do marco da Jornada ("marco 3 — «Primeiro vizinho»"), não por um número solto. */
import {economyScreen,editEconomy,parseStacks,stacksText} from '../core/economy-screen.ts';
import type {EconomyCommand} from '../core/economy-screen.ts';
import {history} from './store.ts';
import {h,select,iconButton} from './dom.ts';
import type {App} from './main.ts';

let filter='';
const kindOf={Prateleira:'prateleira',Melhoria:'melhoria',Rara:'rara','Lua cheia':'lua',Oferta:'oferta',Obra:'obra'} as const;
const num=(value:number,label:string,set:(v:number)=>void)=>h('input',{type:'number',className:'short',min:'0',value:String(value),ariaLabel:label,
  onchange:e=>set(Math.max(0,Math.trunc(Number((e.target as HTMLInputElement).value)||0)))});

export function economyView(app:App):Node[]{
  const {project}=history.current;
  if(!project.economy)return [h('div',{className:'panel wide'},h('p',{className:'muted'},'Este projeto ainda não tem economia: itens, moedas e loja entram pela aba Sistemas ou por um modelo de jogo.'))];
  const screen=economyScreen(project),items=project.economy.items;
  const run=(...commands:EconomyCommand[])=>app.commit(d=>{d.project=editEconomy(d.project,commands);});
  const matches=(name:string)=>!filter||name.toLowerCase().includes(filter.toLowerCase());
  const marks=project.settings?.milestones?.list??[];
  const marcos=[['0','sempre'] as const,...marks.map((m,i)=>[String(i+1),`marco ${i+1} — «${m.name}»`] as const)];
  const setUnlock=(what:keyof typeof kindOf,id:string,value:string)=>
    run({type:'unlock.set',what:kindOf[what],id,from:value==='0'?null:Number(value)});
  const head=h('div',{className:'panel wide'},
    h('h2',{},'Economia'),
    h('p',{className:'muted'},`Moeda da loja: ${screen.currency||'—'} · ${screen.offers.length} oferta(s) · ${screen.prices.length} preço(s) · ${screen.costs.length} custo(s) · ${screen.unlocks.filter(u=>u.from!==undefined).length} desbloqueio(s) por marco`),
    ...(screen.problems.length?[h('div',{className:'card'},h('strong',{},'O que não fecha:'),...screen.problems.slice(0,8).map(p=>h('p',{className:'muted'},p)))]:[]),
    h('label',{className:'row'},h('span',{},'Filtrar por nome'),h('input',{value:filter,ariaLabel:'Filtrar por nome',
      onchange:e=>{filter=(e.target as HTMLInputElement).value.trim();app.render();}})));
  const moedas=h('div',{className:'card'},h('h3',{},'Moedas'),
    ...screen.currencies.map(c=>h('div',{className:'step row'},h('strong',{},c.name),h('small',{},c.id),
      h('label',{},'Começa com',num(c.initial,'Quanto começa',v=>run({type:'currency.initial',id:c.id,amount:v}))))));
  const semOferta=items.filter(i=>!screen.offers.some(o=>o.item===i.id));
  const ofertas=h('div',{className:'card'},h('h3',{},`Ofertas da loja (${screen.offers.length})`),
    h('p',{className:'muted'},'Preço em moeda da loja e quantas unidades entram por compra.'),
    ...screen.offers.filter(o=>matches(o.name)).map(o=>h('div',{className:'step row'},
      h('strong',{},o.name),
      h('label',{},'Preço',num(o.price,'Preço',v=>run({type:'offer.price',item:o.item,price:v}))),
      h('label',{},'Quantos',num(o.count,'Quantos',v=>run({type:'offer.count',item:o.item,count:Math.max(1,v)}))),
      iconButton('trash','Tirar da loja',()=>run({type:'offer.remove',item:o.item})))),
    ...(semOferta.length?[h('div',{className:'row'},h('span',{},'Pôr na loja:'),
      select(semOferta.slice(0,300).map(i=>[i.id,`${i.name} (${i.id})`] as const),'',v=>{if(v)run({type:'offer.put',item:v,price:items.find(i=>i.id===v)?.price??10,count:1});}))]:[]));
  const shown=screen.prices.filter(p=>matches(p.name));
  const precos=h('div',{className:'card'},h('h3',{},'Preços'),
    ...shown.slice(0,60).map(p=>p.what==='Item'
      ?h('div',{className:'step row'},h('strong',{},p.name),h('label',{},'Preço',num(p.price,'Preço do item',v=>run({type:'item.price',item:p.id,price:v}))))
      :h('div',{className:'step row'},h('strong',{},`${p.what}: ${p.name}`),
        h('label',{},'Preço',num(p.price,'Preço',v=>p.what==='Melhoria'?run({type:'upgrade.prices',id:p.id,prices:[v]}):run({type:'shelf.price',what:p.what==='Rara'?'rara':'lua',price:v}))),
        p.note?h('small',{className:'muted'},p.note):null)),
    ...(shown.length>60?[h('p',{className:'muted'},'Mostrando 60. Use o filtro para achar o resto.')]:[]));
  const custos=h('div',{className:'card'},h('h3',{},'Custos'),
    h('p',{className:'muted'},'O que cada obra, peça e terreno pede (item:quantos, separados por vírgula).'),
    ...screen.costs.filter(c=>matches(c.name)).map(c=>h('div',{className:'step row'},h('strong',{},`${c.what}: ${c.name}`),
      h('label',{},'Materiais',h('input',{value:stacksText(c.items),ariaLabel:'Materiais de '+c.name,
        onchange:e=>{const list=parseStacks((e.target as HTMLInputElement).value);if(list.length)run({type:'cost.set',what:c.what==='Obra'?'obra':c.what==='Peça'?'peça':'terreno',id:c.id,items:list});}})),
      c.hours!==undefined?h('small',{className:'muted'},`${c.hours} h de trabalho`):null)));
  const desbloqueios=h('div',{className:'card'},h('h3',{},'Desbloqueios'),
    h('p',{className:'muted'},'Em que marco da Jornada cada coisa abre; “sempre” fica disponível desde o começo.'),
    ...screen.unlocks.filter(u=>matches(u.name)).map(u=>h('div',{className:'step row'},h('strong',{},`${u.what}: ${u.name}`),
      h('label',{},'Abre em',select(marcos,String(u.from??0),v=>setUnlock(u.what,u.id,v))),
      u.from===undefined?null:h('small',{className:'muted'},u.marco))));
  const side=h('div',{className:'panel side'},h('h3',{},'Economia'),
    h('p',{className:'muted'},'Oferta, preço, custo e desbloqueio no mesmo lugar. Cada mudança passa pelo validador do projeto.'),
    h('p',{},'Moedas'),h('p',{},'Ofertas da loja'),h('p',{},'Preços'),h('p',{},'Custos'),h('p',{},'Desbloqueios'));
  return [side,h('div',{},head,moedas,ofertas,precos,custos,desbloqueios)];
}
