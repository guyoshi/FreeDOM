/** Screens of the scheduled gatherings: the new-event window, the date under the clock, its card,
 * the warning before it and the buttons over a place. Plain DOM; rules stay in core. */
import {button,div,el,face,icon,span,windowBox} from './ui-kit.ts';
import type {GatheringRules,Gathering} from '../core/gatherings.ts';
import {iconNode,iconVersion} from './icon-resolver.ts';
import './gathering-ui.css';
import {t as tx} from '../core/strings.ts';

export type GatheringView={rules:GatheringRules;day:number;hour:number;firstDay:number;people:string[];
  next?:Gathering&{phase:'waiting'|'soon'|'now';working:string[]}};
export type GatheringHost={
  view:()=>GatheringView|undefined;
  person:(id:string)=>{name:string;portrait?:string};
  date:(day:number)=>{day:number;month:string;label:string};
  plan:(p:{mapId:string;x:number;y:number;place:string;kind:string;day:number;hour:number;invited:string[]})=>void;
  cancel:()=>void;/** Sets aside the tasks of everyone coming. */ release:()=>void;
  /** Brings the camera to it. */ show:()=>void;
};
export type GatheringSpot={mapId:string;x:number;y:number;place:string};
type Draft=GatheringSpot&{kind:string;day:number;hour:number;invited:Set<string>;page:number};
const PAGE=7;
const clock=(h:number)=>String(h).padStart(2,'0')+':00';
const svg=(path:string,color='var(--gk-ink)')=>{const s=span('gh-icon');s.innerHTML=`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;return s;};
const PENCIL='<path d="M4 20l1-5L16 4l4 4L9 19zM13 7l4 4"/>',TRASH='<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>';

export function createGatheringUi(host:GatheringHost,redraw:()=>void){
  let draft:Draft|undefined,open=false,dismissed='',asking=false;
  const stamp=(n:Gathering)=>n.day+':'+n.hour;
  const placeOf=(id:string)=>host.view()?.rules.places.find(p=>p.id===id);
  const portrait=(id:string,size:number,mark?:'yes'|'no'|'busy')=>{
    const who=host.person(id),box=span('gv-face',face(who,size));box.title=who.name;
    if(mark)box.append(span('gv-mark '+mark,icon(mark==='yes'?'check':mark==='no'?'close':'hammer',12)));return box;
  };
  const act=(fn:()=>void)=>{fn();redraw();};
  /** Starts a new one at this spot, or edits the one already set. */
  const start=(spot:GatheringSpot)=>{
    const v=host.view();if(!v)return false;
    const n=v.next,place=placeOf(n?.place??spot.place)!,{from,to,first}=v.rules.hours;
    const day=n?.day??Math.max(v.firstDay,Math.floor(v.hour)<first?v.day:v.day+1);
    const last=v.day+v.rules.daysAhead;
    draft={...(n?{mapId:n.mapId,x:n.x,y:n.y,place:n.place}:spot),kind:n?.kind??place.kinds[0].id,day:Math.min(day,last),hour:Math.min(to,Math.max(from,n?.hour??first)),
      invited:new Set(n?Object.keys(n.replies):[]),page:0};
    draft.page=Math.floor((draft.day-v.day)/PAGE);
    open=false;return true;
  };
  const view=(close:()=>void,notice:string,submit:(fn:()=>void)=>void)=>{
    const v=host.view(),d=draft;if(!v||!d)return windowBox(tx('colher.evento'),close,notice);
    const place=placeOf(d.place)!,n=v.next;
    const set=(fn:()=>void)=>()=>act(fn);
    const kinds=div('gv-row',...place.kinds.map(k=>button('gv-kind'+(d.kind===k.id?' on':''),k.name,set(()=>{d.kind=k.id;}),iconNode(k.icon,{className:'gv-emoji'}),span('',k.name))));
    const last=v.day+v.rules.daysAhead,pages=Math.floor((last-v.day)/PAGE)+1,from=v.day+d.page*PAGE;
    const days=Array.from({length:PAGE},(_,i)=>from+i).filter(x=>x<=last);
    const cells=days.map(x=>{const date=host.date(x),b=button('gv-day'+(d.day===x?' on':'')+(x===v.day?' today':''),date.label,set(()=>{d.day=x;}),String(date.day));
      b.disabled=x<v.firstDay;return b;});
    const turn=pages>1?button('gv-round',tx('colher.outros_dias'),set(()=>{d.page=(d.page+1)%pages;}),icon(d.page+1<pages?'right':'left',18)):null;
    const months=div('gv-row',span('gv-month',host.date(days.includes(d.day)?d.day:days[0]).month),...cells,turn);
    const hours=div('gv-row',button('gv-round',tx('colher.mais_cedo'),set(()=>{d.hour=Math.max(v.rules.hours.from,d.hour-1);}),icon('minus',18)),
      span('gv-hour',iconNode(d.hour>=18||d.hour<6?'🌙':'☀️',{size:20}),' '+clock(d.hour)),button('gv-round',tx('colher.mais_tarde'),set(()=>{d.hour=Math.min(v.rules.hours.to,d.hour+1);}),icon('plus',18)));
    const all=v.people.every(p=>d.invited.has(p));
    const who=(label:string,on:boolean,toggle:()=>void,picture:Node)=>{const b=button('gv-guest'+(on?' on':''),label,set(toggle),picture,span('gv-name',label));
      if(on)b.append(span('gv-mark yes',icon('check',12)));return b;};
    const ok=button('gv-ok',tx('colher.marcar_evento'),()=>submit(()=>{host.plan({mapId:d.mapId,x:d.x,y:d.y,place:d.place,kind:d.kind,day:d.day,hour:d.hour,invited:[...d.invited]});draft=undefined;dismissed='';}),icon('check',30));
    ok.disabled=!d.invited.size;
    const guests=div('gv-row gv-guests',who(tx('colher.todos'),all&&v.people.length>0,()=>{d.invited=new Set(all?[]:v.people);},span('gv-all',icon('people',30))),
      ...v.people.map(p=>who(host.person(p).name,d.invited.has(p),()=>{if(!d.invited.delete(p))d.invited.add(p);},face(host.person(p),40))));
    const wait=!n&&v.firstDay>v.day?div('gv-note',tx('colher.proximo_a_partir_de')+host.date(v.firstDay).label):null;
    return windowBox(n?tx('colher.mudar_evento'):tx('colher.novo_evento'),close,notice,div('gv-form',kinds,months,wait,hours,guests,div('gv-row',ok)));
  };
  /** The date under the clock, its card and the warning before it starts. */
  const overlay=():Node[]=>{
    const v=host.view(),n=v?.next;
    if(!v||!n){open=false;return [];}
    const place=placeOf(n.place),kind=place?.kinds.find(k=>k.id===n.kind);if(!place||!kind)return [];
    const date=host.date(n.day),out:Node[]=[];
    const chip=button('gv-chip'+(open?' on':''),kind.name,()=>act(()=>{open=!open;asking=false;}),iconNode(place.icon,{className:'gv-emoji small'}),span('',n.phase==='now'?tx('colher.agora'):`${date.label} · ${clock(n.hour)}`));
    out.push(chip);
    if(open){
      const when=n.day===v.day?'hoje':n.day===v.day+1?tx('colher.amanha'):date.label;
      const busy=new Set(n.working),answers=Object.entries(n.replies).sort((a,b)=>Number(b[1])-Number(a[1]));
      const buttons=asking?[span('gv-ask',tx('colher.cancelar')),button('gv-btn danger','Sim, cancelar',()=>act(()=>{host.cancel();open=asking=false;}),icon('check',22,'#c0392b')),
          button('gv-btn',tx('colher.nao'),()=>act(()=>{asking=false;}),icon('close',22))]
        :[button('gv-btn',tx('colher.ver_o_lugar'),()=>host.show(),icon('pin',22)),
          ...(n.started?[]:[button('gv-btn',tx('colher.editar'),()=>{if(start(n))redraw();},svg(PENCIL)),button('gv-btn',tx('colher.cancelar_evento'),()=>act(()=>{asking=true;}),svg(TRASH,'#c0392b'))])];
      // Editing opens the window, which the HUD shows as its own screen.
      out.push(div('gv-card',div('gv-title',iconNode(kind.icon,{className:'gv-emoji small'}),kind.name),div('gv-note',iconNode(place.icon,{size:16}),` ${place.name} · ${when}, ${clock(n.hour)}`),
        div('gv-row',...answers.map(([id,yes])=>portrait(id,40,!yes?'no':busy.has(id)&&n.phase!=='waiting'?'busy':'yes'))),div('gv-row',...buttons)));
    }
    if(n.phase!=='waiting'&&n.working.length&&dismissed!==stamp(n)&&!open){
      const busy=new Set(n.working),going=Object.entries(n.replies).filter(([,yes])=>yes).map(([id])=>id);
      out.push(div('gv-warning',iconNode(place.icon,{className:'gv-emoji'}),div('gv-when',span('gv-hour',clock(n.hour)),span('gv-note',n.phase==='now'?tx('colher.comecou'):'falta pouco')),
        ...going.map(id=>portrait(id,40,busy.has(id)?'busy':'yes')),
        button('gv-release',tx('colher.liberar_todos'),()=>act(()=>host.release()),icon('pause',24)),
        button('gv-round',tx('colher.fechar_aviso'),()=>act(()=>{dismissed=stamp(n);}),icon('close',18))));
    }
    return out;
  };
  return {
    start,view,overlay,
    editing:()=>!!draft,
    close(){draft=undefined;},
    /** Changes whenever something on these screens would. */
    key(){const v=host.view();return v?[v.day,Math.floor(v.hour),v.firstDay,v.people,v.next,open,asking,dismissed,draft&&[draft.kind,draft.day,draft.hour,draft.page,[...draft.invited]],iconVersion()]:0;},
  };
}
/** Small buttons over a place that was clicked. */
export function placeButtons(items:{label:string;icon:Node;run:()=>void}[],gone:()=>void){
  const box=el('div',{className:'gv-pop'},...items.map(i=>button('gv-pop-btn',i.label,()=>{gone();i.run();},i.icon)));
  return box;
}
