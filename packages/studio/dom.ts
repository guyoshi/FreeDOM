/** Minimal DOM helpers; authored text only ever goes through textContent. */
type Child=Node|string|null|undefined|false;
export function h<K extends keyof HTMLElementTagNameMap>(tag:K,props:Partial<HTMLElementTagNameMap[K]>={},...children:Child[]):HTMLElementTagNameMap[K]{
  const node=Object.assign(document.createElement(tag),props);
  node.append(...children.filter((c):c is Node|string=>!!c));
  return node;
}
export const button=(text:string,onclick:()=>void,extra:Partial<HTMLButtonElement>={})=>h('button',{type:'button',textContent:text,onclick,...extra});
export function select(options:readonly (readonly [string,string])[],value:string,onchange:(v:string)=>void){
  const s=h('select',{},...options.map(([v,t])=>h('option',{value:v,textContent:t})));
  if(!options.some(o=>o[0]===value))s.prepend(h('option',{value,textContent:value?value+' (inexistente)':'—'}));
  s.value=value;s.onchange=()=>onchange(s.value);return s;
}
