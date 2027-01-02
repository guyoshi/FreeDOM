/** Draws UI data as HTML over the game; the editor preview uses this same renderer. */
import type {Screen,Theme,Widget,Ui} from '../core/ui.ts';
import {planWindow} from '../core/ui-window.ts';
import type {HostAnswers,WindowData,WindowPlan,WindowState} from '../core/ui-window.ts';
import {uiScale} from '../core/display.ts';
export type UiData={name:string;map:string;title:string;attributes:{id:string;value:number;max:number}[];inventory:Record<string,number>;
  /** The catalogue the window lists read (name, category, description, keep). */
  items?:WindowData['items'];
  /** How many of each kept group the player owns anywhere; without it only the inventory is counted. */
  kept?:Record<string,number>};
export type ButtonAction=Extract<Widget,{type:'button'}>['action'];
const fonts={system:'system-ui,sans-serif',mono:'ui-monospace,Consolas,monospace',serif:'Georgia,serif'};
// The screen grows with the window (largura/1920, mínimo 0,6): one number for the whole game, so
// the HUD is not tiny on a 2560 monitor nor huge on a 1280 laptop. The published layout check
// (core/ui-fit.ts) uses the same number.
const zoomRoot=typeof document==='undefined'?undefined:document.documentElement;
if(zoomRoot){
  const apply=()=>zoomRoot.style.setProperty('--ui-zoom',String(uiScale(window.innerWidth)));
  apply();window.addEventListener('resize',apply);
}
export function applyTheme(element:HTMLElement,t:Theme){
  const vars={'--ui-panel':t.panel,'--ui-border':t.border,'--ui-text':t.text,'--ui-accent':t.accent,'--ui-button':t.button,'--ui-radius':t.radius+'px','--ui-line':t.borderWidth+'px','--ui-font':fonts[t.font]};
  for(const [k,v] of Object.entries(vars))element.style.setProperty(k,v);
}
const el=(tag:string,className:string,text?:string)=>{const e=document.createElement(tag);e.className=className;if(text!==undefined)e.textContent=text;return e;};
export function renderScreen(ui:Ui,screen:Screen,onAction:(a:ButtonAction)=>void,translate?:(key:string,source:string)=>string,host?:HostAnswers){
  const root=el('div','ui-screen ui-'+screen.kind);applyTheme(root,ui.theme);
  const updates:((d:UiData)=>void)[]=[],cells=new Map<string,HTMLElement>();
  // Which filter is on and which row is picked, per list: the window's own state, never the save.
  const state:WindowState={filter:{},selected:{},amount:{}};
  let answers:HostAnswers=host??{};
  const paints:((plan:WindowPlan,d:UiData)=>void)[]=[];
  const dataOf=(d:UiData):WindowData=>({inventory:d.inventory,items:d.items??[],kept:d.kept});
  let shown:UiData|undefined;
  const refresh=()=>{if(!shown)return;const plan=planWindow(screen,dataOf(shown),state,answers);for(const paint of paints)paint(plan,shown);};
  const pick=(listId:string,rowId:string)=>{state.selected={...state.selected,[listId]:rowId};state.amount={...state.amount,[listId]:1};refresh();};
  const narrow=(listId:string,tabId:string)=>{state.filter={...state.filter,[listId]:tabId};state.amount={...state.amount,[listId]:1};refresh();};
  const setAmount=(listId:string,n:number)=>{state.amount={...state.amount,[listId]:Math.max(1,n)};refresh();};
  for(const g of screen.groups){
    // Groups sharing an anchor stack inside one cell.
    let cell=cells.get(g.anchor);
    if(!cell){cell=el('div','ui-cell ui-'+g.anchor);cells.set(g.anchor,cell);root.append(cell);}
    const box=el('div',`ui-group ui-${g.direction}${g.panel?' ui-box':''} ui-anim-${g.animation.name}`);
    box.style.animationDuration=g.animation.durationMs+'ms';box.style.animationDelay=g.animation.delayMs+'ms';
    for(const w of g.widgets){
      if(w.type==='text'){
        const node=el('div','ui-text ui-'+(w.size??'normal'));box.append(node);
        // The project's own text comes from the localization table when the player chose another language.
        const template=translate?.(`tela:${screen.id}:${w.id}:text`,w.text)??w.text;
        updates.push(d=>{node.textContent=template.replace(/\{([a-z0-9_-]+)\}/g,(all,key)=>key==='nome'?d.name:key==='mapa'?d.map:key==='titulo'?d.title:String(d.attributes.find(a=>a.id===key)?.value??all));});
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
      }else if(w.type==='list'){
        // Rows of a real source; picking one shows it in the detail on the other side.
        const node=el('div','ui-list');node.setAttribute('role','listbox');box.append(node);
        paints.push(plan=>{
          const list=plan.lists[w.id];if(!list)return;
          const rows=list.rows.slice(0,list.visible);
          if(!rows.length){node.replaceChildren(el('span','ui-empty',list.empty));return;}
          node.replaceChildren(...rows.map(r=>{
            const b=document.createElement('button');b.type='button';b.className='ui-row'+(r.id===list.selected?' on':'');
            b.setAttribute('role','option');b.setAttribute('aria-selected',String(r.id===list.selected));
            b.replaceChildren(el('span','ui-row-name',r.name),el('small','',String(r.count)));
            b.onclick=()=>pick(w.id,r.id);return b;}));
        });
      }else if(w.type==='filters'){
        // Chips that narrow the list they name; the number says how many rows each one holds.
        const node=el('div','ui-filters');node.setAttribute('role','tablist');box.append(node);
        paints.push(plan=>{
          const filters=plan.filters[w.id];if(!filters)return;
          node.replaceChildren(...filters.tabs.map(t=>{
            const b=document.createElement('button');b.type='button';b.className='ui-tab'+(t.active?' on':'');
            b.setAttribute('role','tab');b.setAttribute('aria-selected',String(t.active));
            b.replaceChildren(el('span','',translate?.(`tela:${screen.id}:${w.id}:${t.id}`,t.label)??t.label),el('small','',String(t.count)));
            b.onclick=()=>narrow(filters.of,t.id);return b;}));
        });
      }else if(w.type==='detail'){
        const node=el('div','ui-detail');box.append(node);
        paints.push(plan=>{
          const detail=plan.details[w.id];if(!detail)return;
          if(!detail.row){node.replaceChildren(el('span','ui-empty',detail.lines[0]??''));return;}
          const parts:HTMLElement[]=[el('b','ui-detail-name',detail.row.name),...detail.lines.map(t=>el('span','ui-detail-line',t))];
          // The quantity step the buttons use instead of one unit (core/ui-window.ts, amount).
          if(w.amount){
            const step=el('div','ui-amount');
            const minus=document.createElement('button');minus.type='button';minus.className='ui-step';minus.textContent='−';
            minus.setAttribute('aria-label','Menos um');minus.onclick=()=>setAmount(detail.of,detail.amount-1);
            const plus=document.createElement('button');plus.type='button';plus.className='ui-step';plus.textContent='+';
            plus.setAttribute('aria-label','Mais um');plus.onclick=()=>setAmount(detail.of,detail.amount+1);
            minus.disabled=detail.amount<=1;plus.disabled=detail.amount>=(detail.row.count??1);
            step.append(minus,el('span','ui-amount-n',String(detail.amount)),plus);
            parts.push(step);
          }
          node.replaceChildren(...parts);
        });
      }else{
        const b=el('button','ui-button',translate?.(`tela:${screen.id}:${w.id}:label`,w.label)??w.label) as HTMLButtonElement;b.type='button';b.onclick=()=>onAction(w.action);box.append(b);
        // A discard only fires when there is something it may throw away (core/ui-window.ts);
        // a host action only fires when the game says it can (sell, gift, take, place, open).
        if(w.action.kind==='discard'||w.action.kind==='host')paints.push(plan=>{const s=plan.buttons[w.id];if(!s)return;b.disabled=!s.enabled;
          if(s.why)b.title=s.why;else b.removeAttribute('title');});
      }
    }
    cell.append(box);
  }
  let last='';
  return {root,
    update(data:UiData){const next=JSON.stringify(data);if(next===last)return;last=next;shown=data;for(const f of updates)f(data);refresh();},
    /** Pick a row of a list — the same thing a click does; the host and the tests use it. */
    select:pick,
    /** Turn a filter of a list on. */
    filter:narrow,
    /** How many to use in the buttons (− plus +), by list. */
    amount:setAmount,
    /** The game says which host actions it can do right now (host actions only fire when it says yes). */
    host(next:HostAnswers){answers=next;refresh();},
    /** What the window shows right now, without drawing: lists, filters, details and buttons. */
    plan(){return shown?planWindow(screen,dataOf(shown),state,answers):undefined;}};
}
