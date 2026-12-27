/** Characters and objects of the open map, with in-place event authoring. */
import {behaviorNames} from '../core/behavior.ts';
import type {Behavior} from '../core/behavior.ts';
import {editMap} from '../core/scene-editor.ts';
import type {SceneCommand} from '../core/scene-editor.ts';
import {history,scene,entityIds,maps} from './store.ts';
import {h,iconButton,select} from './dom.ts';
import {icon} from './icons.ts';
import {stepsEditor} from './events-view.ts';
import {pagesEditor} from './pages-view.ts';
import {nextId} from './scene-view.ts';
import type {App} from './main.ts';
import {characterDetail,runCharacters} from './characters-view.ts';
import {residentList,residentDetail} from './residents-view.ts';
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
/** How this character moves on its own. */
function behaviorFields(b:Behavior|undefined,set:(b:Behavior|null)=>void):Node[]{
  const type=b?.type??'fixed',value=(e:Event)=>(e.target as HTMLInputElement).value;
  const patch=(p:Partial<Behavior>)=>set({...b,type,...p});
  const number=(label:string,current:number,min:number,max:number,apply:(n:number)=>void)=>h('label',{},label,h('input',{type:'number',className:'short',min:String(min),max:String(max),value:String(current),onchange:e=>apply(Math.max(min,Math.min(max,Math.trunc(Number(value(e))||min))))}));
  return [
    h('label',{},'Comportamento',select(Object.entries(behaviorNames) as [Behavior['type'],string][],type,v=>set({...b,type:v as Behavior['type']}))),
    ...(['wander','look','flee'].includes(type)?[number('Raio (casas)',b?.radius??3,1,20,radius=>patch({radius}))]:[]),
    ...(['wander','patrol'].includes(type)?[number('Pausa no destino (ms)',b?.pauseMs??1500,0,60000,pauseMs=>patch({pauseMs}))]:[]),
    ...(type==='patrol'?[h('label',{},'Pontos (x,y; x,y)',h('input',{value:(b?.points??[]).map(p=>p.x+','+p.y).join('; '),onchange:e=>patch({points:[...value(e).matchAll(/(\d+)\s*,\s*(\d+)/g)].slice(0,32).map(m=>({x:Number(m[1]),y:Number(m[2])}))})}))]:[])
  ];
}
export function castView(app:App):Node[]{
  const doc=history.current,s=scene(),ids=entityIds(doc.project);
  const items=[...s.entities.map(e=>({kind:'entity' as const,id:e.id,name:e.name,eventId:e.eventId,type:''})),...(s.objects??[]).map(o=>({kind:'object' as const,id:o.id,name:doc.rules.objectTypes.find(t=>t.id===o.type)?.label??o.type,eventId:o.eventId,type:o.type}))];
  const models=doc.project.characters??[];
  const globals=doc.project.residents??[];
  if(!items.some(i=>i.kind+':'+i.id===selected)&&!globals.some(r=>'npc:'+r.id===selected)&&!models.some(m=>'model:'+m.id===selected))selected=items[0]?items[0].kind+':'+items[0].id:'';
  const item=items.find(i=>i.kind+':'+i.id===selected);
  const run=(...c:SceneCommand[])=>app.commit(d=>{d.project=editMap(d.project,s.id,c);});
  const list=h('div',{className:'panel'},h('h3',{},'No mapa '+s.id),...items.map(i=>{
    const b=h('button',{type:'button',className:'item',onclick:()=>{selected=i.kind+':'+i.id;app.render();}},icon(i.kind==='entity'?'person':'inventory'),h('span',{},i.name),h('small',{},i.id));
    b.setAttribute('aria-pressed',String(selected===i.kind+':'+i.id));return b;}),
    items.length?null:h('p',{className:'muted'},'Vazio. Coloque personagens e objetos na aba Mundo.'),
    ...residentList(app,selected,v=>{selected=v;}),
    h('h3',{},'Modelos de personagem'),...models.map(m=>{
      const b=h('button',{type:'button',className:'item',onclick:()=>{selected='model:'+m.id;app.render();}},icon('people'),h('span',{},m.name),h('small',{},m.id));
      b.setAttribute('aria-pressed',String(selected==='model:'+m.id));return b;}),
    iconButton('new','Novo modelo',()=>{
      const id=nextId('modelo',models.map(m=>m.id));
      selected='model:'+id;runCharacters(app,{type:'character.put',character:{id,name:id.replace('modelo-','Modelo ')}});
    },{},true));
  const model=models.find(m=>'model:'+m.id===selected);
  if(model){
    const used=maps(doc.project).flatMap(m=>m.entities).filter(e=>e.model===model.id).length;
    return [list,characterDetail(app,model,used,()=>{selected='';})];
  }
  const global=globals.find(r=>'npc:'+r.id===selected);
  if(global)return [list,residentDetail(app,global,()=>{selected='';})];
  if(!item)return [list];
  const events=[['','nada'],...doc.recipes.map(r=>[r.id,r.id])] as [string,string][];
  const attach=(id:string)=>run({type:'event.attach',target:item.kind,id:item.id,eventId:id||undefined});
  const entity=s.entities.find(e=>e.id===item.id);
  const pages=(entity??s.objects?.find(o=>o.id===item.id))?.pages;
  const detail=h('div',{className:'panel wide'},
    h('h2',{},item.name),
    item.kind==='entity'&&entity?h('label',{},'Nome',h('input',{value:entity.name,onchange:e=>{const name=(e.target as HTMLInputElement).value.trim();if(name)run({type:'entity.place',x:entity.x,y:entity.y,id:entity.id,name});}})):
      h('p',{className:'muted'},'Ações deste tipo: '+(doc.rules.objectTypes.find(t=>t.id===item.type)?.interactions.map(i=>i.label).join(', ')||'nenhuma (crie em Sistemas)')),
    entity?h('label',{},'Modelo',select([['','nenhum (círculo)'],...models.map(m=>[m.id,m.name] as const)],entity.model??'',v=>runCharacters(app,{type:'character.assign',sceneId:s.id,entityId:entity.id,model:v||null}))):null,
    entity?.model?h('label',{},'Velocidade só deste (vazio = a do modelo)',h('input',{type:'number',className:'short',min:'1',max:'10',step:'0.5',value:entity.speed===undefined?'':String(entity.speed),onchange:e=>{const v=(e.target as HTMLInputElement).value;runCharacters(app,{type:'character.assign',sceneId:s.id,entityId:entity.id,speed:v?Number(v):null});}})):null,
    ...(entity&&entity.id!=='player'?behaviorFields(entity.behavior,behavior=>run({type:'entity.behavior',id:entity.id,behavior})):[]),
    entity&&entity.id!=='player'?iconButton('clock','Tornar NPC global (com agenda)',()=>{selected='npc:'+entity.id;run({type:'resident.promote',id:entity.id});},{},true):null,
    ...(pages?.length?[]:[h('label',{},'Ao interagir',select(events,item.eventId??'',attach)),eventPicker(app,item.eventId??'',attach)]),
    ...(item.id==='player'?[]:[pagesEditor(app,item.id,item.eventId,pages,next=>run({type:'event.pages',target:item.kind,id:item.id,pages:next}))]),
    h('p',{className:'muted'},`${ids.length} personagens no jogo. No teste, chegue perto e aperte E.`));
  return [list,detail];
}
