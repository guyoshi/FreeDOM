/** Global NPCs: who they are and where they are at each hour. */
import {behaviorNames} from '../core/behavior.ts';
import type {Behavior} from '../core/behavior.ts';
import {defaultRoutine} from '../core/residents.ts';
import type {Resident,Slot} from '../core/residents.ts';
import {editMap} from '../core/scene-editor.ts';
import {history,maps} from './store.ts';
import {h,iconButton,select} from './dom.ts';
import {icon} from './icons.ts';
import {pagesEditor} from './pages-view.ts';
import {eventPicker} from './cast-view.ts';
import type {App} from './main.ts';
const put=(app:App,resident:Resident)=>app.commit(d=>{d.project=editMap(d.project,d.project.scene.id,[{type:'resident.put',resident}]);});
export function residentList(app:App,selected:string,select:(v:string)=>void):Node[]{
  const list=history.current.project.residents??[];
  return [h('h3',{},'NPCs globais'),...list.map(r=>{
    const b=h('button',{type:'button',className:'item',onclick:()=>{select('npc:'+r.id);app.render();}},icon('person'),h('span',{},r.name),h('small',{},r.id));
    b.setAttribute('aria-pressed',String(selected==='npc:'+r.id));return b;}),
    ...(list.length?[]:[h('p',{className:'muted'},'Selecione um personagem do mapa e use "Tornar NPC global".')])];
}
export function residentDetail(app:App,r:Resident,removed:()=>void):HTMLElement{
  const project=history.current.project,models=project.characters??[],recipes=history.current.recipes.map(x=>x.id);
  const routine=project.routine??defaultRoutine;
  const value=(e:Event)=>(e.target as HTMLInputElement).value.trim();
  const patch=(p:Partial<Resident>)=>{const next={...r,...p};for(const k of ['model','eventId','pages'] as const)if(next[k]===undefined)delete next[k];put(app,next);};
  const slot=(i:number,p:Partial<Slot>)=>patch({schedule:r.schedule.map((s,j)=>{
    if(j!==i)return s;const next={...s,...p};if(next.behavior===undefined)delete next.behavior;return next;})});
  const number=(label:string,current:number,max:number,apply:(n:number)=>void,step='1')=>h('label',{},label,h('input',{type:'number',className:'short',min:'0',max:String(max),step,value:String(current),onchange:e=>apply(Math.max(0,Math.min(max,Number(value(e))||0)))}));
  const setRoutine=(p:Partial<typeof routine>)=>app.commit(d=>{d.project.routine={...routine,...p};});
  const free=()=>{let hour=8;while(r.schedule.some(s=>s.hour===hour))hour=(hour+1)%24;return hour;};
  return h('div',{className:'panel wide'},
    h('h2',{},r.name),
    h('label',{},'Nome',h('input',{value:r.name,onchange:e=>{if(value(e))patch({name:value(e)});}})),
    h('label',{},'Modelo',select([['','nenhum (círculo)'],...models.map(m=>[m.id,m.name] as const)],r.model??'',v=>patch({model:v||undefined}))),
    h('h3',{},'Agenda'),
    h('p',{className:'muted'},'A partir de cada hora ele fica neste lugar, até a próxima.'),
    ...r.schedule.map((s,i)=>h('div',{className:'step'},
      h('div',{className:'row'},
        number('Hora',s.hour,23.5,hour=>slot(i,{hour}),'0.5'),
        h('label',{},'Mapa',select(maps(project).map(m=>[m.id,m.id] as const),s.mapId,mapId=>slot(i,{mapId}))),
        number('x',s.x,999999,x=>slot(i,{x:Math.trunc(x)})),number('y',s.y,999999,y=>slot(i,{y:Math.trunc(y)})),
        r.schedule.length>1?iconButton('trash','Remover horário',()=>patch({schedule:r.schedule.filter((_,j)=>j!==i)})):null),
      h('label',{},'Faz o quê',select(Object.entries(behaviorNames) as [Behavior['type'],string][],s.behavior?.type??'fixed',type=>slot(i,{behavior:type==='fixed'?undefined:{...s.behavior,type:type as Behavior['type']}}))))),
    iconButton('new','Novo horário',()=>patch({schedule:[...r.schedule,{...r.schedule.at(-1)!,hour:free()}]}),{},true),
    ...(r.pages?.length?[]:[h('label',{},'Ao interagir',select([['','nada'],...recipes.map(x=>[x,x] as const)],r.eventId??'',id=>patch({eventId:id||undefined}))),eventPicker(app,r.eventId??'',id=>patch({eventId:id}))]),
    pagesEditor(app,r.id,r.eventId,r.pages,pages=>patch({pages:pages??undefined})),
    h('h3',{},'Relógio das agendas'),
    h('p',{className:'muted'},'Vale para todos. Se o mapa tiver ciclo de dia e noite, a agenda segue o ciclo.'),
    h('div',{className:'row'},number('Começa às',routine.startHour,23.5,startHour=>setRoutine({startHour}),'0.5'),
      number('Minutos reais por dia',routine.dayLengthMs/60000,1440,v=>setRoutine({dayLengthMs:Math.max(1,Math.round(v))*60000}))),
    iconButton('trash','Excluir NPC global',()=>{removed();app.commit(d=>{d.project=editMap(d.project,d.project.scene.id,[{type:'resident.remove',id:r.id}]);});},{},true));
}
