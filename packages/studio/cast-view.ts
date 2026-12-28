/** The project's character catalogue. What belongs to one map is edited in Mundo. */
import {behaviorNames} from '../core/behavior.ts';
import type {Behavior} from '../core/behavior.ts';
import {history,scene,maps} from './store.ts';
import {h,iconButton,select} from './dom.ts';
import {stepsEditor} from './events-view.ts';
import {nextId,showOnMap} from './scene-view.ts';
import {imageOf} from './canvas.ts';
import {clipFor} from '../core/characters.ts';
import type {Character} from '../core/characters.ts';
import type {App} from './main.ts';
import {characterDetail,runCharacters} from './characters-view.ts';
import {residentDetail} from './residents-view.ts';
let selected='',search='',filter:'all'|'map'|'unused'='all';
/** Create an event, or open the chosen one, without leaving the current screen. */
export function eventPicker(app:App,eventId:string,attach:(id:string)=>void){
  const exists=history.current.recipes.some(r=>r.id===eventId);
  return h('div',{},exists?h('details',{},h('summary',{},`Editar "${eventId}" aqui`),...stepsEditor(app,eventId)):
    iconButton('new','Criar evento aqui',()=>{
      const id=nextId('evento',history.current.recipes.map(r=>r.id));
      if(app.commit(d=>{d.recipes.push({id,steps:[{action:'dialogue.show',speaker:'Alguém',text:'Olá!'}]});}))attach(id);
    },{},true));
}
/** How this character moves on its own. `inherits`: the character has a default this map can override. */
export function behaviorFields(b:Behavior|undefined,set:(b:Behavior|null)=>void,inherits=false):Node[]{
  const type=b?.type??(inherits?'':'fixed'),value=(e:Event)=>(e.target as HTMLInputElement).value;
  const patch=(p:Partial<Behavior>)=>set({...b,type:b?.type??'fixed',...p});
  const number=(label:string,current:number,min:number,max:number,apply:(n:number)=>void)=>h('label',{},label,h('input',{type:'number',className:'short',min:String(min),max:String(max),value:String(current),onchange:e=>apply(Math.max(min,Math.min(max,Math.trunc(Number(value(e))||min))))}));
  const names=[...(inherits?[['','o da ficha']]:[]),...Object.entries(behaviorNames)] as [string,string][];
  return [
    h('label',{},'Movimento',select(names,type,v=>set(v?{...b,type:v as Behavior['type']}:null))),
    ...(['wander','look','flee'].includes(type)?[number('Raio (casas)',b?.radius??3,1,20,radius=>patch({radius}))]:[]),
    ...(['wander','patrol'].includes(type)?[number('Pausa no destino (ms)',b?.pauseMs??1500,0,60000,pauseMs=>patch({pauseMs}))]:[]),
    ...(type==='patrol'?[h('label',{},'Pontos (x,y; x,y)',h('input',{value:(b?.points??[]).map(p=>p.x+','+p.y).join('; '),onchange:e=>patch({points:[...value(e).matchAll(/(\d+)\s*,\s*(\d+)/g)].slice(0,32).map(m=>({x:Number(m[1]),y:Number(m[2])}))})}))]:[])
  ];
}
/** First standing frame, so the list shows who is who. */
function face(model:Character|undefined,size:number){
  const canvas=h('canvas',{width:size,height:size,className:'face-canvas'}),sprite=model?.sprite;
  if(!sprite)return canvas;
  const img=imageOf(sprite),found=clipFor(sprite,'idle','down'),f=sprite.frames[found?.clip.frames[0]??0];
  const paint=()=>{const g=canvas.getContext('2d')!,k=Math.min(size/f.w,size/f.h);g.imageSmoothingEnabled=false;g.clearRect(0,0,size,size);g.drawImage(img,f.x,f.y,f.w,f.h,(size-f.w*k)/2,size-f.h*k,f.w*k,f.h*k);};
  if(img.complete&&img.naturalWidth)paint();else img.addEventListener('load',paint,{once:true});
  return canvas;
}
export function castView(app:App):Node[]{
  const doc=history.current,project=doc.project,models=project.characters??[],globals=project.residents??[];
  const placed=maps(project).flatMap(m=>m.entities.map(e=>({map:m.id,e})));
  const loose=placed.filter(p=>!p.e.model&&p.e.id!=='player');
  if(!models.some(m=>'model:'+m.id===selected)&&!globals.some(r=>'npc:'+r.id===selected))selected=models[0]?'model:'+models[0].id:globals[0]?'npc:'+globals[0].id:'';
  const uses=(id:string)=>placed.filter(p=>p.e.model===id).length+globals.filter(r=>r.model===id).length;
  const matches=(m:Character)=>m.name.toLowerCase().includes(search.toLowerCase())
    &&(filter==='all'||(filter==='map'?scene().entities.some(e=>e.model===m.id):!uses(m.id)));
  const entry=(key:string,name:string,about:string,picture:Node)=>h('button',{type:'button',className:'entry',ariaPressed:String(selected===key),onclick:()=>{selected=key;app.render();}},picture,h('span',{},h('strong',{},name),h('small',{},about)));
  const found=models.filter(matches);
  const list=h('div',{className:'panel side catalog'},
    h('input',{type:'search',value:search,placeholder:'Procurar personagem…',ariaLabel:'Procurar personagem',onchange:e=>{search=(e.target as HTMLInputElement).value;app.render();}}),
    h('div',{className:'filters'},...([['all','Todos'],['map','No mapa atual'],['unused','Sem uso']] as const).map(([id,label])=>h('button',{type:'button',textContent:label,ariaPressed:String(filter===id),onclick:()=>{filter=id;app.render();}}))),
    h('h3',{},'Catálogo do projeto · '+found.length),
    ...found.map(m=>entry('model:'+m.id,m.name,uses(m.id)+' no jogo',face(m,40))),
    ...(globals.length?[h('h3',{},'Com agenda (NPC global)'),...globals.map(r=>entry('npc:'+r.id,r.name,r.schedule.length+' horário(s)',face(models.find(m=>m.id===r.model),40)))]:[]),
    ...(loose.length?[h('h3',{},'Nos mapas, sem ficha'),...loose.map(p=>h('button',{type:'button',className:'entry',title:'Criar ficha',onclick:()=>{
      const id=nextId('modelo',models.map(m=>m.id));selected='model:'+id;
      runCharacters(app,{type:'character.put',character:{id,name:p.e.name}},{type:'character.assign',sceneId:p.map,entityId:p.e.id,model:id});
    }},face(undefined,40),h('span',{},h('strong',{},p.e.name),h('small',{},p.map+' · criar ficha'))))]:[]),
    iconButton('new','Novo personagem',()=>{
      const id=nextId('modelo',models.map(m=>m.id));
      selected='model:'+id;search='';filter='all';runCharacters(app,{type:'character.put',character:{id,name:id.replace('modelo-','Personagem ')}});
    },{className:'go'},true));
  const global=globals.find(r=>'npc:'+r.id===selected);
  if(global)return [list,residentDetail(app,global,()=>{selected='';})];
  const model=models.find(m=>'model:'+m.id===selected);
  if(!model)return [list,h('div',{className:'sheet'},h('p',{className:'muted'},'Crie o primeiro personagem. Depois coloque-o no mapa pela aba Mundo.'))];
  const here=placed.filter(p=>p.e.model===model.id);
  const eventIds=[...new Set(here.flatMap(p=>[p.e.eventId,...(p.e.pages??[]).map(page=>page.eventId)]).filter((x):x is string=>!!x))];
  const where=h('div',{className:'panel side where'},h('h3',{},'Onde aparece'),
    ...here.map(p=>h('button',{type:'button',className:'entry',onclick:()=>{showOnMap(p.map,p.e.id);app.go('scene');}},h('span',{},h('strong',{},p.e.name+' · '+p.map),h('small',{},'abrir no Mundo')))),
    here.length?null:h('p',{className:'muted'},'Ainda não está em nenhum mapa.'),
    h('h3',{},'Eventos · '+eventIds.length),
    ...eventIds.map(id=>h('button',{type:'button',className:'entry',onclick:()=>app.go('events')},h('span',{},h('strong',{},id),h('small',{},'abrir em Eventos')))),
    eventIds.length?null:h('p',{className:'muted'},'Nenhum evento ligado.'));
  return [list,characterDetail(app,model,here.length,()=>{selected='';},id=>{selected='model:'+id;}),where];
}
