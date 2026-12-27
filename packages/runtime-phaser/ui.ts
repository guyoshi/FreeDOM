/** Draws UI data as HTML over the game; the editor preview uses this same renderer. */
import type {Screen,Theme,Widget,Ui} from '../core/ui.ts';
export type UiData={name:string;map:string;title:string;attributes:{id:string;value:number;max:number}[];inventory:Record<string,number>};
export type ButtonAction=Extract<Widget,{type:'button'}>['action'];
const fonts={system:'system-ui,sans-serif',mono:'ui-monospace,Consolas,monospace',serif:'Georgia,serif'};
export function applyTheme(element:HTMLElement,t:Theme){
  const vars={'--ui-panel':t.panel,'--ui-border':t.border,'--ui-text':t.text,'--ui-accent':t.accent,'--ui-button':t.button,'--ui-radius':t.radius+'px','--ui-line':t.borderWidth+'px','--ui-font':fonts[t.font]};
  for(const [k,v] of Object.entries(vars))element.style.setProperty(k,v);
}
const el=(tag:string,className:string,text?:string)=>{const e=document.createElement(tag);e.className=className;if(text!==undefined)e.textContent=text;return e;};
export function renderScreen(ui:Ui,screen:Screen,onAction:(a:ButtonAction)=>void){
  const root=el('div','ui-screen ui-'+screen.kind);applyTheme(root,ui.theme);
  const updates:((d:UiData)=>void)[]=[],cells=new Map<string,HTMLElement>();
  for(const g of screen.groups){
    // Groups sharing an anchor stack inside one cell.
    let cell=cells.get(g.anchor);
    if(!cell){cell=el('div','ui-cell ui-'+g.anchor);cells.set(g.anchor,cell);root.append(cell);}
    const box=el('div',`ui-group ui-${g.direction}${g.panel?' ui-box':''} ui-anim-${g.animation.name}`);
    box.style.animationDuration=g.animation.durationMs+'ms';box.style.animationDelay=g.animation.delayMs+'ms';
    for(const w of g.widgets){
      if(w.type==='text'){
        const node=el('div','ui-text ui-'+(w.size??'normal'));box.append(node);
        updates.push(d=>{node.textContent=w.text.replace(/\{([a-z0-9_-]+)\}/g,(all,key)=>key==='nome'?d.name:key==='mapa'?d.map:key==='titulo'?d.title:String(d.attributes.find(a=>a.id===key)?.value??all));});
      }else if(w.type==='portrait'){
        const node=el('div','ui-portrait');box.append(node);
        updates.push(d=>{node.textContent=d.name.slice(0,1).toUpperCase();});
      }else if(w.type==='bars'){
        const node=el('div','ui-bars');box.append(node);
        updates.push(d=>{node.replaceChildren(...d.attributes.filter(a=>!w.attribute||a.id===w.attribute).map(a=>{
          const row=el('div','ui-bar'),track=el('i',''),fill=el('b','');
          fill.style.width=Math.max(0,Math.min(100,a.value/a.max*100))+'%';track.append(fill);row.append(el('span','',a.id),track);
          row.setAttribute('aria-label',`${a.id} ${a.value} de ${a.max}`);return row;}));});
      }else if(w.type==='inventory'){
        const node=el('div','ui-inventory');node.style.gridTemplateColumns=`repeat(${Math.min(w.slots,w.slots>8?5:4)},1fr)`;box.append(node);
        updates.push(d=>{const items=Object.entries(d.inventory).filter(x=>x[1]>0);node.replaceChildren(...Array.from({length:w.slots},(_,i)=>{
          const slot=el('div','ui-slot',items[i]?.[0]??'');if(items[i])slot.append(el('small','',String(items[i][1])));return slot;}));});
      }else{
        const b=el('button','ui-button',w.label) as HTMLButtonElement;b.type='button';b.onclick=()=>onAction(w.action);box.append(b);
      }
    }
    cell.append(box);
  }
  let last='';
  return {root,update(data:UiData){const next=JSON.stringify(data);if(next===last)return;last=next;for(const f of updates)f(data);}};
}
