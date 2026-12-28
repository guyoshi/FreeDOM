/** Events of the thing selected on the map: a summary in the right panel and a window to configure them. */
import {actionCatalogue,actionCategories} from '../core/events.ts';
import {addStep} from '../core/event-editor.ts';
import {editMap} from '../core/scene-editor.ts';
import type {SceneCommand} from '../core/scene-editor.ts';
import {triggerNames,triggerKinds} from '../core/pages.ts';
import type {Page,TriggerKind} from '../core/pages.ts';
import {history,entityIds} from './store.ts';
import {h,button,select,iconButton} from './dom.ts';
import {stepsEditor,names} from './events-view.ts';
import {conditionFields} from './pages-view.ts';
import {nextId} from './scene-view.ts';
import type {App} from './main.ts';

type Kind='entity'|'object';
let open:{kind:Kind;id:string;page:number}|null=null,search='';

function holderOf(kind:Kind,id:string){
  const s=history.current.project.scene;
  return kind==='entity'?s.entities.find(x=>x.id===id):s.objects?.find(x=>x.id===id);
}
function titleOf(kind:Kind,id:string){
  const found=holderOf(kind,id);if(!found)return id;
  if('name' in found)return found.name;
  return history.current.rules.objectTypes.find(t=>t.id===(found as {type:string}).type)?.label??id;
}
/** Explicit pages, or the single "on interaction" event of a holder without pages. */
function pagesOf(holder:{eventId?:string;pages?:Page[]}):Page[]{
  return holder.pages?.length?holder.pages:holder.eventId?[{trigger:'interact',eventId:holder.eventId}]:[];
}

export function eventSection(app:App,kind:Kind,id:string):Node{
  const holder=holderOf(kind,id);if(!holder)return h('div');
  const pages=pagesOf(holder);
  if(open&&open.kind===kind&&open.id===id)queueMicrotask(()=>draw(app));
  return h('div',{className:'card'},
    h('h3',{},titleOf(kind,id)),
    h('p',{className:'muted'},pages.length?pages.length+(pages.length>1?' páginas de evento':' página de evento'):'Sem páginas de evento.'),
    ...pages.map((p,i)=>h('p',{},`${i+1}. ${triggerNames[p.trigger]} → ${p.eventId??'sem comandos'}`)),
    iconButton('gear','Configurar',()=>{open={kind,id,page:0};draw(app);},{className:'go'},true));
}

function close(){open=null;document.getElementById('event-window')?.remove();}

function draw(app:App){
  if(!open)return;
  const {kind,id}=open,holder=holderOf(kind,id);
  if(!holder){close();return;}
  let dialog=document.getElementById('event-window') as HTMLDialogElement|null;
  if(!dialog){
    dialog=h('dialog',{id:'event-window',className:'event-window'});
    dialog.addEventListener('close',close);
    // The "open event" button of a command goes to the events tab: leave this window first.
    dialog.addEventListener('click',e=>{if((e.target as HTMLElement).closest('button')?.textContent?.startsWith('abrir '))close();},true);
    document.body.append(dialog);
  }
  const scrolls=Array.from(dialog.querySelectorAll('.event-col'),x=>x.scrollTop);
  const doc=history.current,recipes=doc.recipes,mapId=doc.project.scene.id;
  const pages=pagesOf(holder),index=Math.min(open.page,Math.max(0,pages.length-1));open.page=index;
  const page=pages[index],recipe=recipes.find(r=>r.id===page?.eventId);
  /** One plain "interact" page stays as the simple eventId; anything else becomes real pages.
      A new event is created in the same step, so one undo removes both. */
  const save=(next:Page[],newEvent?:string)=>{
    const simple=!holder.pages?.length&&next.length===1&&next[0].trigger==='interact'&&!next[0].condition&&!next[0].important;
    const command:SceneCommand=simple?{type:'event.attach',target:kind,id,eventId:next[0].eventId}:{type:'event.pages',target:kind,id,pages:next.length?next:null};
    return app.commit(d=>{if(newEvent)d.recipes.push({id:newEvent,steps:[]});d.project=editMap(d.project,mapId,[command]);});
  };
  const change=(patch:Partial<Page>,newEvent?:string)=>save(pages.map((p,j)=>{
    if(j!==index)return p;
    const next={...p,...patch};for(const k of ['eventId','condition','important'] as const)if(next[k]===undefined)delete next[k];
    return next;
  }),newEvent);
  const freshId=()=>nextId('evento',recipes.map(r=>r.id));
  /** New page, already with its own empty event so commands can be added at once. */
  const addPage=()=>{
    const eventId=freshId();open!.page=pages.length;
    save([...pages,{trigger:'interact',eventId}],eventId);
  };
  const createEvent=()=>{const eventId=freshId();change({eventId},eventId);};
  const add=(action:string)=>app.commit(d=>addStep(d.recipes,recipe!.id,action,
    {entityIds:entityIds(d.project),sceneIds:[...d.project.maps??[],d.project.scene].map(m=>m.id),attributes:d.rules.attributes.map(a=>a.id)}));
  const results=h('div');
  const listActions=()=>{
    const found=actionCatalogue().filter(a=>(a.category+' '+(names[a.id]??'')+' '+a.id+' '+a.description).toLowerCase().includes(search.toLowerCase()));
    results.replaceChildren(...actionCategories.filter(c=>found.some(a=>a.category===c)).map(c=>h('div',{},h('h3',{},c),h('div',{className:'row'},
      ...found.filter(a=>a.category===c).map(a=>button(names[a.id]??a.id,()=>add(a.id),{title:a.description,disabled:!recipe}))))));
  };
  listActions();
  dialog.replaceChildren(
    h('div',{className:'event-head'},h('h2',{},'Eventos de '+titleOf(kind,id)),iconButton('back','Fechar',close,{},true)),
    h('div',{className:'event-body'},
      h('div',{className:'event-col'},h('h3',{},'Páginas'),
        ...pages.map((p,i)=>h('button',{type:'button',className:'item',ariaPressed:String(i===index),onclick:()=>{open!.page=i;draw(app);}},
          h('span',{},'Página '+(i+1)),h('small',{},triggerNames[p.trigger]))),
        iconButton('new','Nova página',addPage,{},true),
        h('p',{className:'muted'},'Vale a última página cuja condição for verdadeira.')),
      h('div',{className:'event-col'},...(page?[
        h('div',{className:'row'},h('h3',{},'Página '+(index+1)),iconButton('trash','Remover página',()=>{open!.page=0;save(pages.filter((_,j)=>j!==index));})),
        h('label',{},'Gatilho',select(triggerKinds.map(k=>[k,triggerNames[k]] as const),page.trigger,v=>change({trigger:v as TriggerKind}))),
        h('label',{},'Quando'),conditionFields(page.condition,condition=>change({condition})),
        ...(page.trigger==='interact'?[h('label',{},h('input',{type:'checkbox',checked:!!page.important,onchange:e=>change({important:(e.target as HTMLInputElement).checked||undefined})}),' Mensagem importante (bolinha vermelha)')]:[]),
        h('label',{},'Evento',select([['','nenhum'],...recipes.map(r=>[r.id,r.id] as const)],page.eventId??'',v=>change({eventId:v||undefined}))),
        h('h3',{},'Comandos'),
        ...(recipe?[...stepsEditor(app,recipe.id),recipe.steps.length?null:h('p',{className:'muted'},'Sem comandos. Adicione pela lista à direita.')]
          :[iconButton('new','Criar evento',createEvent,{},true)]),
      ].filter((n):n is HTMLElement=>!!n):[h('p',{className:'muted'},'Nenhuma página. Crie a primeira em "Nova página".')])),
      h('div',{className:'event-col'},h('h3',{},'Adicionar comando'),
        h('input',{placeholder:'buscar (diálogo, câmera…)',value:search,oninput:e=>{search=(e.target as HTMLInputElement).value;listActions();}}),results)));
  if(!dialog.open)dialog.showModal();
  dialog.querySelectorAll('.event-col').forEach((x,i)=>{x.scrollTop=scrolls[i]??0;});
}
