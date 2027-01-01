/** FreeDOM UI kit: the pieces every game screen is made of (windows, tabs, buttons, bars, icons).
 *  Plain DOM, no game rules. Colors come from the --gk-* variables in ui-kit.css. See docs/UI_KIT.md. */
import './ui-kit.css';
export type Props=Record<string,unknown>;
export function el<K extends keyof HTMLElementTagNameMap>(tag:K,props:Props={},...children:(Node|string|null|undefined)[]):HTMLElementTagNameMap[K]{
  const node=document.createElement(tag);
  for(const [k,v] of Object.entries(props))if(k==='style')node.setAttribute('style',String(v));else (node as unknown as Props)[k]=v;
  node.append(...children.filter((c):c is Node|string=>c!=null));
  return node;
}
export const icons={
  book:'<path d="M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14"/>',
  people:'<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M17 5a4 4 0 010 7M19 15c2 1 3 3 3 6"/>',
  bag:'<path d="M6 9a6 6 0 0112 0v11H6zM9 4.5V3h6v1.5M9 14h6v6H9z"/>',
  map:'<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>',
  routines:'<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  hammer:'<path d="M14 4l6 6-3 3-6-6zM12 9l-8 8 3 3 8-8"/>',
  shop:'<path d="M5 8h14l-1 13H6zM9 8V6a3 3 0 016 0v2"/>',
  flag:'<path d="M5 22V3M5 4h13l-3 4 3 4H5"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/>',
  card:'<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2.5"/><path d="M5.5 16c.5-2 2-3 3.5-3s3 1 3.5 3M15 9h3M15 13h3"/>',
  chat:'<path d="M4 5h16v11H10l-5 4v-4H4z"/>',
  great:'<circle cx="12" cy="12" r="9"/><path d="M7.5 13.5c1.2 2.6 2.8 3.8 4.5 3.8s3.3-1.2 4.5-3.8M8.5 9.5c.8-1 1.8-1 2.5 0M13 9.5c.8-1 1.8-1 2.5 0"/>',
  happy:'<circle cx="12" cy="12" r="9"/><path d="M8 14c1 2 2.5 3 4 3s3-1 4-3M9 9h.01M15 9h.01"/>',
  meh:'<circle cx="12" cy="12" r="9"/><path d="M8 15h8M9 9h.01M15 9h.01"/>',
  sad:'<circle cx="12" cy="12" r="9"/><path d="M8 16.5c1-1.8 2.4-2.7 4-2.7s3 .9 4 2.7M9 9h.01M15 9h.01"/>',
  pencil:'<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 013 3L8 19zM14.5 6.5l3 3"/>',
  target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.5 4.5l2 2M17.5 17.5l2 2M19.5 4.5l-2 2M6.5 17.5l-2 2"/>',
  snow:'<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M12 3l-2 2.5M12 3l2 2.5M12 21l-2-2.5M12 21l2-2.5"/>',
  rain:'<path d="M7 15a5 5 0 111-9.8A6 6 0 0119.5 8 4.5 4.5 0 0118 15zM8 18l-1 3M12.5 18l-1 3M17 18l-1 3"/>',
  bed:'<path d="M3 18v-8M3 14h18v4M3 16h18M6 14v-2h6v2"/>',
  star:'<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6L12 16.7 6.6 19.6l1.1-6L3.2 9.4l6.1-.8z"/>',
  flame:'<path d="M12 3c1 4-4 6-4 10a4.5 4.5 0 009 0c0-2-1-3.5-2-5-.3 1.2-1 2-2 2.5C13.5 8 13 5.5 12 3z"/>',
  lonely:'<circle cx="12" cy="8" r="3.5"/><path d="M5 21c1-4 3.5-6 7-6s6 2 7 6M19 4l.01 0"/>',
  'broken-heart':'<path d="M12 20s-8-5-8-11a4.5 4.5 0 018-2.5A4.5 4.5 0 0120 9c0 6-8 11-8 11zM12 7l-1.5 3 3 2-2 3"/>',
  axe:'<path d="M14 3c4 1 7 4 7 8-3 0-6-1-8-3zM13 8L4 20M10 11l3 3"/>',
  fish:'<path d="M3 12c3-4 7-6 11-6 3 0 5 2 7 6-2 4-4 6-7 6-4 0-8-2-11-6zM7 10h.01M17 8l4-3v14l-4-3"/>',
  pot:'<path d="M4 10h16l-1.5 10h-13zM2 10h20M8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4"/>',
  bread:'<path d="M5 10a4 4 0 014-4h6a4 4 0 014 4c0 2-1 3-2 3v7H7v-7c-1 0-2-1-2-3zM9 10l2 2M13 10l2 2"/>',
  boot:'<path d="M7 3v10l-3 3v5h13v-4H9V3zM7 7h2"/>',
  sprout:'<path d="M12 21v-9M12 13C12 8 8 6 4 6c0 5 3 7 8 7zM12 11c0-4 3-7 8-7 0 5-3 7-8 7z"/>',
  water:'<path d="M10 9h7l-1 10H11z"/><path d="M10 11L5 6"/><path d="M3 4l4 1-1 4z"/><path d="M17 11c2.5.5 3.5 2.5 2.5 5"/><path d="M10 9c0-3 7-3 7 0"/><path d="M5 13v.01M8 16v.01M4 17v.01"/>',
  'remove-plant':'<path d="M11 21v-8"/><path d="M11 14c0-3.5-2.5-5.5-6-5.5 0 3.5 2.5 5.5 6 5.5z"/><path d="M11 12c0-3 2-5 5.5-5 0 3.5-2 5-5.5 5z"/><path d="M16.5 2.5l5 5M21.5 2.5l-5 5"/>',
  basket:'<path d="M3 10h18l-2 10H5zM8 10l3-6M16 10l-3-6"/>',
  pick:'<path d="M4 8c5-5 11-5 16 0M12 5v3M12 8l-7 13"/>',
  moon:'<path d="M20 14A8 8 0 1110 4a6 6 0 0010 10z"/>',
  stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>',
  close:'<path d="M6 6l12 12M18 6L6 18"/>',check:'<path d="M4 13l5 5L20 6"/>',
  pin:'<path d="M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  gift:'<path d="M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7C8 7 7 3 9.5 3S12 7 12 7zM12 7c4 0 5-4 2.5-4S12 7 12 7z"/>',
  heart:'<path d="M12 20s-8-5-8-11a4.5 4.5 0 018-2.5A4.5 4.5 0 0120 9c0 6-8 11-8 11z"/>',
  pause:'<path d="M7 4h3v16H7zM14 4h3v16h-3z" fill="currentColor" stroke="none"/>',
  play:'<path d="M7 4l13 8-13 8z" fill="currentColor" stroke="none"/>',
  bolt:'<path d="M13 2L4 14h7l-1 8 10-13h-7z" fill="currentColor" stroke="none"/>',plus:'<path d="M12 5v14M5 12h14"/>',
  fast:'<path d="M3 5l9 7-9 7zM12 5l9 7-9 7z" fill="currentColor" stroke="none"/>',
  fastest:'<path d="M1 5l7 7-7 7zM8.5 5l7 7-7 7zM16 5l7 7-7 7z" fill="currentColor" stroke="none"/>',
  right:'<path d="M4 12h16M14 6l6 6-6 6"/>',left:'<path d="M20 12H4M10 6l-6 6 6 6"/>',
  save:'<path d="M5 3h12l4 4v14H3V3z"/><path d="M7 3v6h10V3M7 21v-8h10v8"/>',
  folder:'<path d="M3 7h7l2 2h9v12H3z"/><path d="M12 12v6m-3-3 3 3 3-3"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>',
  exit:'<path d="M3 4h11v16H3zM11 12h10m-3-3 3 3-3 3"/>',
  sync:'<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5 10a7 7 0 0 1 12-4l3 6M4 12l3 6a7 7 0 0 0 12-4"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
  alert:'<path d="M12 4v11m0 4h.01"/>',
  lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3M12 15v2"/>',
  unlock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 017.8-1.2M12 15v2"/>',
  boat:'<path d="M4 15h16l-2.5 5h-11zM12 15V4M12 4l6 8h-6M12 7L7 12h5"/>',
  'hud-bag':'<path d="M9 6.5V5a3 3 0 016 0v1.5"/><path d="M7 6.5h10a3 3 0 013 3v8.7a3.3 3.3 0 01-3.3 3.3H7.3A3.3 3.3 0 014 18.2v-8.7a3 3 0 013-3z"/><path d="M7.5 12h9v6.5a2 2 0 01-2 2h-5a2 2 0 01-2-2zM10 15h4"/>',
  'hud-map':'<path d="M3.5 5.5l5.5-2 6 2 5.5-2v15l-5.5 2-6-2-5.5 2z"/><path d="M9 3.5v15M15 5.5v15"/><path d="M6.2 15.2c2.2.2 2.7-2 4.8-2.2 1.8-.2 2.3 1.4 4 .9"/><circle cx="17.2" cy="9" r="1.7"/><path d="M17.2 10.7l-.9 2.2.9-1 1 1z"/>',
  'hud-collection':'<path d="M12 6.2C9.8 4.4 6.7 3.9 3.5 4.6v14.3c3.2-.7 6.3-.2 8.5 1.6 2.2-1.8 5.3-2.3 8.5-1.6V4.6c-3.2-.7-6.3-.2-8.5 1.6zM12 6.2v14.3"/><path d="M6.8 8.4c1.3-.2 2.5 0 3.6.7M6.8 11.8c1.3-.2 2.5 0 3.6.7M13.6 9.1c1.1-.7 2.3-.9 3.6-.7M13.6 12.5c1.1-.7 2.3-.9 3.6-.7"/><path d="M17.8 14.8v5l-1.8-1.4-1.8 1.4v-5"/>',
  'hud-build':'<path d="M3.5 11L12 3.8 20.5 11"/><path d="M6 9.5V21h12V9.5"/><path d="M10 21v-6.5h4V21M6 15h4M14 15h4M16.5 6.8V4h3v5"/>',
  'hud-shop':'<path d="M4 10l1.2-5h13.6L20 10"/><path d="M4 10a2.7 2.7 0 005.3 0 2.7 2.7 0 005.4 0A2.7 2.7 0 0020 10"/><path d="M5.5 12.5V21h13v-8.5M9 21v-5h6v5M9 16h6"/>',
  'hud-milestones':'<path d="M5 21.5c2.8-1.2 4.5-3 5.2-5.5.6-2.2 2-3.6 4.3-4.2"/><path d="M14.5 11.8V3.5"/><path d="M14.5 4c2-1.2 4-.8 6 .5-1.5 1-1.8 2.2-1 3.8-1.8-1-3.4-1.1-5-.3"/><path d="M3.5 21.5h17"/><circle cx="6" cy="17.5" r="1.4"/>',
  coin:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.6"/><path d="M12 8.2l1 2.2 2.4.3-1.8 1.6.5 2.4-2.1-1.2-2.1 1.2.5-2.4-1.8-1.6 2.4-.3z"/>',
  'hud-treasure':'<path d="M3.5 5.5l5.5-2 6 2 5.5-2v15l-5.5 2-6-2-5.5 2z"/><path d="M9 3.5v15M15 5.5v15"/><path d="M6 15c2.5.5 3-2.5 5.5-2.5 1.8 0 2.5 1.5 4.5 1"/><path d="M16.5 7.5l3 3M19.5 7.5l-3 3"/>',
  bell:'<path d="M6 16v-5a6 6 0 0112 0v5l1.5 3h-15z"/><path d="M10 21a2.2 2.2 0 004 0M12 5V3"/>',
  shell:'<path d="M12 21c-4.8-.7-8-4-8-8.5C4 7.6 7.6 4 12 4s8 3.6 8 8.5c0 4.5-3.2 7.8-8 8.5z"/><path d="M12 21L6.2 7.2M12 21V4.2M12 21l5.8-13.8M12 21l-8-8.5M12 21l8-8.5"/><path d="M8.5 20.2h7"/>'
};
export function icon(name:keyof typeof icons,size=24,color='var(--gk-ink)'){
  const s=el('span',{className:'gh-icon',style:`width:${size}px;height:${size}px;color:${color}`});
  s.innerHTML=`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
  return s;
}
export const coin='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.6"/><path d="M12 8.2l1 2.2 2.4.3-1.8 1.6.5 2.4-2.1-1.2-2.1 1.2.5-2.4-1.8-1.6 2.4-.3z"/></svg>';
export const shell='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21c-4.8-.7-8-4-8-8.5C4 7.6 7.6 4 12 4s8 3.6 8 8.5c0 4.5-3.2 7.8-8 8.5z"/><path d="M12 21L6.2 7.2M12 21V4.2M12 21l5.8-13.8M12 21l-8-8.5M12 21l8-8.5"/></svg>';
export const button=(className:string,label:string,onclick:()=>void,...children:(Node|string)[])=>{
  const b=el('button',{type:'button',className,title:label,onclick},...(children.length?children:[label]));
  b.setAttribute('aria-label',label);return b;
};
/** `when` given: disabled only then (e.g. time paused), no "em breve" added. */
export const off=<T extends HTMLButtonElement>(b:T,when?:boolean)=>{if(when===undefined){b.disabled=true;b.title+=' (em breve)';}else if(when)b.disabled=true;return b;};
export const face=(p:{name:string;portrait?:string},size=52)=>el('span',{className:'gh-face',style:`width:${size}px;height:${size}px;`+(p.portrait?`background-image:url("${p.portrait}")`:'')},p.portrait?'':p.name[0]);
export const bar=(value:number,height=8)=>el('div',{className:'gh-track',style:`height:${height}px`},el('div',{style:`width:${Math.round(Math.max(0,Math.min(1,value))*100)}%`}));
export const div=(className:string,...children:(Node|string|null)[])=>el('div',{className},...children);
export const span=(className:string,...children:(Node|string|null)[])=>el('span',{className},...children);
export const chip=(t:string)=>span('gh-chip',t);
export const hint=(key:string,text:string)=>span('gh-hint',span('gh-key',key),text);

/** A dialog window: title, close button, content and a line for messages. */
export function windowBox(title:string,onClose:()=>void,notice:string,...body:(Node|null)[]){
  const box=div('gh-window',div('gh-head',div('gh-title',title),button('gh-x','Fechar',onClose,icon('close',22))),...body,el('p',{className:'gh-notice',role:'status'},notice));
  box.setAttribute('role','dialog');return box;
}
/** A row of tabs; the chips name the controller buttons that switch them. */
export const tabs=(list:[string,string][],current:string,pick:(id:string)=>void,left='L',right='R')=>
  div('gh-tabs',chip(left),...list.map(([id,label])=>button('gh-tab'+(current===id?' on':''),label,()=>pick(id))),chip(right));
/** Scales a stage drawn for width×height so it fits the parent; the edges stay on the edges. */
export function fitStage(stage:HTMLElement,parent:HTMLElement,width=1280,height=800){
  const w=parent.clientWidth,h=parent.clientHeight;if(!w||!h)return;
  const scale=Math.min(w/width,h/height);
  stage.style.width=w/scale+'px';stage.style.height=h/scale+'px';stage.style.transform=`scale(${scale})`;
  return {scale,width:w/scale,height:h/scale};
}
export type Colors={ink?:string;panel?:string;accent?:string;good?:string;track?:string};
/** Project colors over the kit's own. */
export function applyColors(root:HTMLElement,colors:Colors={}){for(const [name,value] of Object.entries(colors))if(value)root.style.setProperty('--gk-'+name,value);}
