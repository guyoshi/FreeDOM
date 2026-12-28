/** Minimal DOM helpers; authored text only ever goes through textContent. */
import {icon} from './icons.ts';
type Child=Node|string|null|undefined|false;
export function h<K extends keyof HTMLElementTagNameMap>(tag:K,props:Partial<HTMLElementTagNameMap[K]>&{'aria-pressed'?:string}={},...children:Child[]):HTMLElementTagNameMap[K]{
  const {'aria-pressed':pressed,...attributes}=props;
  const node=Object.assign(document.createElement(tag),attributes);
  if(pressed!==undefined)node.setAttribute('aria-pressed',pressed);
  node.append(...children.filter((c):c is Node|string=>!!c));
  return node;
}
export const button=(text:string,onclick:()=>void,extra:Partial<HTMLButtonElement>={})=>h('button',{type:'button',textContent:text,onclick,...extra});
export function select(options:readonly (readonly [string,string])[],value:string,onchange:(v:string)=>void){
  const s=h('select',{},...options.map(([v,t])=>h('option',{value:v,textContent:t})));
  if(!options.some(o=>o[0]===value))s.prepend(h('option',{value,textContent:value?value+' (inexistente)':'—'}));
  s.value=value;s.onchange=()=>onchange(s.value);return s;
}
/** Icon button: the label is always the accessible name and tooltip; shown as text only when asked. */
export function iconButton(name:string,label:string,onclick:()=>void,extra:Partial<HTMLButtonElement>={},text=false){
  const b=h('button',{type:'button',title:label,onclick,...extra},icon(name),text?h('span',{},label):null);
  b.setAttribute('aria-label',label);return b;
}
