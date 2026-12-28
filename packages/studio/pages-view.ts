/** Manual editing of event pages; the AI writes the same data with the `event.pages` command. */
import {triggerNames,triggerKinds} from '../core/pages.ts';
import type {Page,TriggerKind} from '../core/pages.ts';
import type {Condition} from '../core/conditions.ts';
import {history} from './store.ts';
import {h,button,select,iconButton} from './dom.ts';
import {nextId} from './scene-view.ts';
import type {App} from './main.ts';
type Set=(pages:Page[]|null)=>void;
export function conditionFields(c:Condition|undefined,set:(c:Condition|undefined)=>void):Node{
  if(c&&!('key'in c))return h('p',{className:'muted'},'Condição composta (feita pela IA). ',button('Remover',()=>set(undefined)));
  const value=(e:Event)=>(e.target as HTMLInputElement).value.trim();
  const parse=(text:string)=>text==='sim'?true:text==='nao'||text==='não'?false:text!==''&&Number.isFinite(Number(text))?Number(text):text;
  const make=(op:string,key:string,v:string|number|boolean=true):Condition|undefined=>op===''?undefined:op==='exists'?{op,key}:op==='not'?{op,condition:{op:'exists',key}}:{op:op as 'eq',key,value:v};
  const op=c?.op??'',key=c&&'key'in c?c.key:'self-visto',current=c&&'value'in c?c.value:true;
  return h('div',{className:'row'},
    select([['','sempre'],['exists','se existe'],['eq','se é igual a'],['ne','se é diferente de'],['gte','se é pelo menos']],op,o=>set(make(o,key,o==='gte'?1:current))),
    c?h('input',{value:key,ariaLabel:'Variável',title:'Comece com self- para memória só deste personagem',onchange:e=>set(make(op,value(e),current))}):null,
    c&&'value'in c?h('input',{value:current===true?'sim':current===false?'não':String(current),ariaLabel:'Valor',className:'short',onchange:e=>set(make(op,key,parse(value(e))))}):null);
}
export function pagesEditor(app:App,holderId:string,eventId:string|undefined,pages:Page[]|undefined,set:Set):Node{
  const recipes=history.current.recipes.map(r=>r.id);
  const list=pages??[];
  const change=(i:number,patch:Partial<Page>)=>set(list.map((p,j)=>{
    if(j!==i)return p;
    const next={...p,...patch};for(const k of ['eventId','condition'] as const)if(next[k]===undefined)delete next[k];
    return next;
  }));
  return h('div',{},
    h('h3',{},'Páginas'),
    h('p',{className:'muted'},list.length?'Vale a última página cuja condição for verdadeira.':'Use páginas para outros gatilhos ou para mudar de fala depois de algo.'),
    ...list.map((p,i)=>h('div',{className:'step'},
      h('div',{className:'row'},h('strong',{},'Página '+(i+1)),iconButton('trash','Remover página',()=>set(list.length>1?list.filter((_,j)=>j!==i):null))),
      h('label',{},'Gatilho',select(triggerKinds.map(k=>[k,triggerNames[k]] as const),p.trigger,v=>change(i,{trigger:v as TriggerKind}))),
      h('label',{},'Evento',select([['','nenhum'],...recipes.map(r=>[r,r] as const)],p.eventId??'',v=>change(i,{eventId:v||undefined}))),
      h('label',{},'Quando'),conditionFields(p.condition,condition=>change(i,{condition})))),
    h('div',{className:'row'},
      button('+ página',()=>set([...list,...(!list.length&&eventId?[{trigger:'interact' as const,eventId}]:[]),{trigger:'interact'}])),
      list.length?null:button('Primeira vez / próximas vezes',()=>{
        const first=nextId(holderId+'-primeira',recipes),again=nextId(holderId+'-depois',recipes);
        app.commit(d=>{d.recipes.push(
          {id:first,steps:[{action:'dialogue.show',speaker:'Alguém',text:'Prazer em conhecer!'},{action:'state.set',key:'self-visto',value:true}]},
          {id:again,steps:[{action:'dialogue.show',speaker:'Alguém',text:'Que bom te ver de novo.'}]});});
        set([{trigger:'interact',eventId:first},{trigger:'interact',eventId:again,condition:{op:'exists',key:'self-visto'}}]);
      })));
}
