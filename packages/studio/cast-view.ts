/** Characters and objects of the open map, with in-place event authoring. */
import {editMap} from '../core/scene-editor.ts';
import type {SceneCommand} from '../core/scene-editor.ts';
import {history,scene,entityIds} from './store.ts';
import {h,iconButton,select} from './dom.ts';
import {icon} from './icons.ts';
import {stepsEditor} from './events-view.ts';
import {nextId} from './scene-view.ts';
import type {App} from './main.ts';
let selected='';
/** Create an event, or open the chosen one, without leaving the current screen. */
export function eventPicker(app:App,eventId:string,attach:(id:string)=>void){
  const exists=history.current.recipes.some(r=>r.id===eventId);
  return h('div',{},exists?h('details',{},h('summary',{},`Editar "${eventId}" aqui`),...stepsEditor(app,eventId)):
    iconButton('new','Criar evento aqui',()=>{
      const id=nextId('evento',history.current.recipes.map(r=>r.id));
      if(app.commit(d=>{d.recipes.push({id,steps:[{action:'dialogue.show',speaker:'Alguém',text:'Olá!'}]});}))attach(id);
    },{},true));
}
export function castView(app:App):Node[]{
  const doc=history.current,s=scene(),ids=entityIds(doc.project);
  const items=[...s.entities.map(e=>({kind:'entity' as const,id:e.id,name:e.name,eventId:e.eventId,type:''})),...(s.objects??[]).map(o=>({kind:'object' as const,id:o.id,name:doc.rules.objectTypes.find(t=>t.id===o.type)?.label??o.type,eventId:o.eventId,type:o.type}))];
  if(!items.some(i=>i.kind+':'+i.id===selected))selected=items[0]?items[0].kind+':'+items[0].id:'';
  const item=items.find(i=>i.kind+':'+i.id===selected);
  const run=(...c:SceneCommand[])=>app.commit(d=>{d.project=editMap(d.project,s.id,c);});
  const list=h('div',{className:'panel'},h('h3',{},'No mapa '+s.id),...items.map(i=>{
    const b=h('button',{type:'button',className:'item',onclick:()=>{selected=i.kind+':'+i.id;app.render();}},icon(i.kind==='entity'?'person':'inventory'),h('span',{},i.name),h('small',{},i.id));
    b.setAttribute('aria-pressed',String(selected===i.kind+':'+i.id));return b;}),
    items.length?null:h('p',{className:'muted'},'Vazio. Coloque personagens e objetos na aba Mundo.'));
  if(!item)return [list];
  const events=[['','nada'],...doc.recipes.map(r=>[r.id,r.id])] as [string,string][];
  const attach=(id:string)=>run({type:'event.attach',target:item.kind,id:item.id,eventId:id||undefined});
  const entity=s.entities.find(e=>e.id===item.id);
  const detail=h('div',{className:'panel wide'},
    h('h2',{},item.name),
    item.kind==='entity'&&entity?h('label',{},'Nome',h('input',{value:entity.name,onchange:e=>{const name=(e.target as HTMLInputElement).value.trim();if(name)run({type:'entity.place',x:entity.x,y:entity.y,id:entity.id,name});}})):
      h('p',{className:'muted'},'Ações deste tipo: '+(doc.rules.objectTypes.find(t=>t.id===item.type)?.interactions.map(i=>i.label).join(', ')||'nenhuma (crie em Sistemas)')),
    h('label',{},'Ao interagir',select(events,item.eventId??'',attach)),
    eventPicker(app,item.eventId??'',attach),
    h('p',{className:'muted'},`${ids.length} personagens no jogo. No teste, chegue perto e aperte E.`));
  return [list,detail];
}
