import {Simulation,skillLevel} from '../core/simulation.ts';
import type {SimEvent} from '../core/simulation.ts';
import {rulesSchema} from '../core/rules.ts';
import {key} from '../core/model.ts';
import {history} from './store.ts';
import {h,button,select} from './dom.ts';
import {drawScene,cellAt} from './canvas.ts';
import {playRegion,eventRunning,resetEventState} from './preview.ts';
import type {App} from './main.ts';
const SAVE='freedom:studio:sim:v1';
let sim:Simulation|null=null,built='',selected='',target='',timer=0,speed=300,priority=50,repeat=1,draft:string|null=null;
const log:string[]=[];
export function stopSimulation(){clearInterval(timer);timer=0;}
export function simView(app:App):Node[]{
  stopSimulation();
  const doc=history.current,signature=JSON.stringify([doc.project,doc.rules]);
  const fresh=()=>{sim=new Simulation(doc.project,doc.rules);built=signature;log.length=0;resetEventState();};
  if(signature!==built||!sim){try{fresh();}catch(e){app.message(e);sim=null;}}
  const rulesPanel=()=>{
    const area=h('textarea',{value:draft??JSON.stringify(doc.rules,null,2),spellcheck:false,oninput:()=>{draft=area.value;}});
    return h('details',{open:draft!==null},h('summary',{},'Regras: atributos, objetos, ações e autonomia (JSON)'),area,
      button('Validar e aplicar',()=>{try{const rules=rulesSchema.parse(JSON.parse(area.value));new Simulation(doc.project,rules);draft=null;app.commit(d=>{d.rules=rules;});}catch(e){app.message(e);}}),
      button('Descartar',()=>{draft=null;app.render();}));
  };
  if(!sim)return [h('div',{className:'panel'},'A simulação não pôde iniciar.',rulesPanel())];
  const canvas=h('canvas'),info=h('div'),logList=h('ul');
  if(!doc.project.scene.entities.some(e=>e.id===selected))selected=doc.project.scene.entities[0]?.id??'';
  const update=()=>{
    const state=sim!.state();
    drawScene(canvas,doc.project,{entities:state.world.entities,selected,cooling:state.cooldowns,regions:true});
    logList.replaceChildren(...log.slice(-8).reverse().map(l=>h('li',{},l)));
    const agent=state.agents[selected];
    const object=doc.project.scene.objects?.find(o=>o.id===target),type=doc.rules.objectTypes.find(t=>t.id===object?.type);
    const orderText=(o:typeof state.orders[number])=>{
      const i=o.input;return `#${o.seq} ${i.kind==='move'?`ir para ${i.x},${i.y}`:`${i.interaction} em ${i.objectId}${i.repeat>1?` (${o.completed}/${i.repeat})`:''}`} · ${o.assignee??i.agentId??'qualquer um'} · P${i.priority}${o.auto?' auto':''} · ${o.status}${o.reason?': '+o.reason:''}`;
    };
    info.replaceChildren(
      h('h2',{},`Turno ${state.world.tick} · ${doc.project.scene.entities.find(e=>e.id===selected)?.name??'sem personagem'}`),
      ...(agent?[
        ...doc.rules.attributes.map(a=>h('div',{className:'row'},a.id,h('progress',{max:a.max,value:agent.attributes[a.id]}),String(agent.attributes[a.id]))),
        h('div',{},'Inventário: '+(Object.entries(agent.inventory).filter(x=>x[1]).map(([k,v])=>`${k} ×${v}`).join(', ')||'vazio')),
        h('div',{},'Habilidades: '+(Object.entries(agent.skills).map(([k,v])=>`${k} nv ${skillLevel(v)}`).join(', ')||'nenhuma'))
      ]:[]),
      h('h2',{},object&&type?`${type.label} (${object.id})`:'Clique num objeto para ver as ações'),
      h('div',{className:'row'},...(object&&type?type.interactions.flatMap(i=>[
        button(i.label,()=>give(()=>sim!.order({kind:'interact',agentId:selected,objectId:object.id,interaction:i.id,priority,repeat}))),
        button(i.label+' (qualquer um)',()=>give(()=>sim!.order({kind:'interact',objectId:object.id,interaction:i.id,priority,repeat})))
      ]):[])),
      h('h2',{},'Ordens'),
      h('ul',{},...state.orders.slice(-12).reverse().map(o=>h('li',{},orderText(o)+' ',o.status==='queued'||o.status==='active'?button('Cancelar',()=>{sim!.cancel(o.seq);update();}):null))));
  };
  const give=(fn:()=>number)=>{try{fn();app.message('Ordem na fila.');update();}catch(e){app.message(e);}};
  const react=async(event:SimEvent)=>{
    if(event.type==='region.entered'){
      log.push(`${event.entityId} entrou em ${event.regionId}`);
      if(event.eventId&&!eventRunning()){
        const resume=!!timer;pause();
        try{await playRegion(event.regionId,event.entityId,doc.project.scene.regions??[],doc.recipes,doc.project.scene.entities.map(e=>e.id),l=>log.push(l));}catch(e){app.message(e);}
        if(canvas.isConnected){update();if(resume)play();}
      }
    }else log.push(`ordem #${event.seq} ${event.type==='order.done'?'concluída':'falhou: '+event.reason}`);
  };
  const step=async()=>{if(eventRunning())return;const events=sim!.tick();for(const e of events)await react(e);if(canvas.isConnected)update();};
  const playButton=button('▶ Rodar',()=>timer?pause():play());
  const pause=()=>{stopSimulation();playButton.textContent='▶ Rodar';};
  const play=()=>{stopSimulation();timer=window.setInterval(()=>void step(),speed);playButton.textContent='⏸ Pausar';};
  // A click selects a character or object; on free ground it orders a move.
  canvas.onpointerdown=e=>{
    const p=cellAt(canvas,e,doc.project),who=sim!.state().world.entities.find(x=>key(x)===key(p)),object=doc.project.scene.objects?.find(o=>key(o)===key(p));
    if(who)selected=who.id;else if(object)target=object.id;else if(selected){give(()=>sim!.order({kind:'move',agentId:selected,x:p.x,y:p.y,priority}));return;}
    update();
  };
  const number=(value:number,max:number,set:(n:number)=>void)=>{const i=h('input',{type:'number',min:'0',max:String(max),value:String(value),onchange:()=>{set(Math.max(0,Math.min(max,Math.trunc(Number(i.value)||0))));}});i.style.width='70px';return i;};
  const controls=h('div',{className:'row'},playButton,button('Passo',()=>void step()),
    select([['600','lento'],['300','normal'],['80','rápido']],String(speed),v=>{speed=Number(v);if(timer)play();}),
    'Prioridade',number(priority,100,n=>priority=n),'Repetir',number(repeat,999,n=>repeat=Math.max(1,n)),
    button('Reiniciar',()=>{pause();fresh();update();}),
    button('Salvar',()=>{try{localStorage.setItem(SAVE,JSON.stringify(sim!.snapshot()));app.message('Simulação salva.');}catch(e){app.message(e);}}),
    button('Carregar',()=>{try{const raw=localStorage.getItem(SAVE);if(!raw)throw Error('Nenhum save.');sim=new Simulation(doc.project,doc.rules,JSON.parse(raw));update();app.message('Simulação carregada.');}catch(e){app.message(e);}}));
  update();
  return [h('div',{className:'stage'},controls,canvas,logList,h('div',{},'Clique: personagem seleciona, objeto mostra ações, chão livre manda andar.')),h('div',{className:'panel'},info,rulesPanel())];
}
