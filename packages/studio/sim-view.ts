/** "Testar jogo": play with the keyboard, watch characters work, and optionally give orders. */
import {Game} from '../core/game.ts';
import type {GameEvent,GameSave} from '../core/game.ts';
import {skillLevel} from '../core/simulation.ts';
import {key} from '../core/model.ts';
import {history,entityIds} from './store.ts';
import {h,iconButton,select} from './dom.ts';
import {drawScene,cellAt} from './canvas.ts';
import {playEvent,eventRunning,resetEventState,cancelEvent,stage,eventRunner,restoreEventState} from './preview.ts';
import {previewPort} from './preview-port.ts';
import {movementPort} from '../core/event-movement.ts';
import {worldPort,emotes,animationPose} from '../core/event-world.ts';
import type {ActorAnimation} from '../core/event-world.ts';
import {Parallels} from '../core/parallel.ts';
import {screenEffects} from '../runtime-phaser/extensions.ts';
import {startStorm} from './weather-fx.ts';
import {systemsOn} from './systems-view.ts';
import {controlsOf} from '../core/input.ts';
import {projectSettings} from '../core/model.ts';
import {uiOf} from '../core/ui.ts';
import {renderScreen} from '../runtime-phaser/ui.ts';
import type {ButtonAction} from '../runtime-phaser/ui.ts';
import {Input,dialogInput} from '../runtime-phaser/input.ts';
import type {App} from './main.ts';
const SAVE='freedom:studio:game:v1';
let game:Game|null=null,built='',selected='',target='',timer=0,speed=300,priority=50,repeat=1,paused=false,pending='';
const log:string[]=[];
let input:Input|null=null,frame=0;
let parallels:Parallels|undefined,overlays:ReturnType<typeof screenEffects>|undefined,stopStorm:(()=>void)|undefined;
export const requestEvent=(id:string)=>{pending=id;};
export function stopSimulation(){clearInterval(timer);timer=0;cancelAnimationFrame(frame);frame=0;input?.dispose();input=null;stage.head=stage.actions=stage.finish=undefined;parallels?.stop();parallels=undefined;overlays?.dispose();overlays=undefined;stopStorm?.();stopStorm=undefined;}
export function simView(app:App):Node[]{
  stopSimulation();
  const doc=history.current,signature=JSON.stringify([doc.project,doc.rules]);
  const fresh=()=>{game=new Game(doc.project,doc.rules);built=signature;log.length=0;selected=game.playerId;resetEventState();};
  if(signature!==built||!game){try{game=null;fresh();}catch(e){app.message(e);return [h('div',{className:'panel'},h('p',{},'O teste não pôde começar.'),iconButton('back','Voltar ao mapa',()=>app.go('scene'),{},true))];}}
  const canvas=h('canvas'),info=h('div'),logList=h('ul',{className:'log'});
  const orders=systemsOn().includes('orders'),names=()=>new Map(game!.characters().map(c=>[c.id,c.name]));
  game!.variables=()=>eventRunner().read();
  const effects=overlays=screenEffects(()=>canvas),hops=new Map<string,number>();
  const sleep=(ms:number,signal?:AbortSignal)=>new Promise<void>((resolve,reject)=>{
    signal?.throwIfAborted();
    const stop=()=>{clearTimeout(t);reject(signal!.reason);},t=setTimeout(()=>{signal?.removeEventListener('abort',stop);resolve();},ms);
    signal?.addEventListener('abort',stop,{once:true});
  });
  const movement=(parallel:boolean)=>movementPort(game!,{parallel,sleep,changed:(id,jump)=>{if(jump)hops.set(id,performance.now()+340);else update();}});
  const world=(parallel:boolean)=>worldPort(game!,{parallel,changed:()=>update()});
  const poses=new Map<string,{name:ActorAnimation;start:number;ms:number}>();
  let saveRequested=false;
  const saveNow=()=>{localStorage.setItem(SAVE,JSON.stringify(game!.save(eventRunner().snapshot())));app.message('Partida salva.');};
  stage.actions={...movement(false),...world(false),
    emote:(who,emote,ms,signal)=>{game!.actorCell(who);return effects.emote(emotes[emote],()=>stage.head?.(who,''),ms,signal);},
    animateActor:async(who,name,ms,signal)=>{game!.actorCell(who);poses.set(who,{name,start:performance.now(),ms});try{await sleep(ms,signal);}finally{poses.delete(who);}},
    showImage:async(id,source,position,width)=>effects.image(id,source,position,width),clearImage:async id=>effects.clearImage(id),
    saveGame:async()=>{saveRequested=true;},
    transferPlayer:async(sceneId,x,y)=>{
      if(sceneId!==game!.mapId)game!.travelTo(sceneId,{x,y});else await movement(false).teleportActor(game!.playerId,x,y);
      update();
    },
    setCutscene:async on=>effects.cutscene(on),runExtension:(name,params,signal)=>effects.run(name,params,signal),clearExtensions:async()=>effects.clear()};
  stage.finish=()=>effects.cutscene(false);
  parallels=new Parallels(eventRunner(),async(page,runner)=>{
    const recipe=doc.recipes.find(r=>r.id===page.eventId);if(!recipe)throw Error('Evento não encontrado: '+page.eventId);
    const port=previewPort({showDialogue:async()=>{}},()=>{},{...stage.actions,...movement(true),...world(true)});
    await runner.run(recipe,port,entityIds(doc.project),doc.recipes.filter(r=>r!==recipe),{owner:page.owner,parallel:true});
  },e=>app.message(e));
  // What is on screen glides towards the simulation, so nobody jumps from cell to cell.
  const shown=new Map<string,{x:number;y:number;map:string}>();
  const actors=(seconds:number)=>{
    const g=game!;
    return g.characters().map(c=>{
      // A hop lifts the drawing for a moment.
      const up=Math.max(0,(hops.get(c.id)??0)-performance.now()),lift=up?Math.sin(up/340*Math.PI)*.45:0;
      const acting=poses.get(c.id),pose=acting&&animationPose(acting.name,Math.min(1,(performance.now()-acting.start)/Math.max(1,acting.ms)));
      const posed=(x:number,y:number)=>({...c,x:x+(pose?.dx??0),y:y-lift+(pose?.dy??0),angle:pose?.angle,scale:pose?.scale});
      if(c.id===g.playerId&&!eventRunning()){const p=g.precise;shown.set(c.id,{...p,map:g.mapId});return posed(p.x,p.y);}
      let at=shown.get(c.id);
      const distance=at?Math.hypot(c.x-at.x,c.y-at.y):0;
      if(!at||at.map!==g.mapId||distance>2){at={x:c.x,y:c.y,map:g.mapId};shown.set(c.id,at);}
      else if(distance){const step=Math.min(distance,seconds*1000/(eventRunning()?g.stepMs(c.id):(c.stepMs??g.stepMs(c.id))*speed/300));at.x+=(c.x-at.x)/distance*step;at.y+=(c.y-at.y)/distance*step;}
      return posed(at.x,at.y);
    });
  };
  let drawn='';
  const draw=(seconds=0,force=true)=>{const g=game!,list=actors(seconds),signature=JSON.stringify(list);if(!force&&signature===drawn)return;drawn=signature;
    const res=projectSettings(doc.project).resolution;canvas.style.width='min(100%,calc((100dvh - 150px) * '+res.width+' / '+res.height+'))';canvas.style.maxHeight='calc(100dvh - 150px)';drawScene(canvas,doc.project,g.map,{actors:list,selected,cooling:g.sim.state().cooldowns,lights:true,ambient:ambient||undefined});};
  let ambient='';
  app.repaint=()=>draw();
  stage.head=(entityId,speaker)=>{
    const g=game!,who=actors(0).find(c=>entityId?c.id===entityId:c.name===speaker);
    if(!who||!canvas.isConnected)return;
    const box=canvas.getBoundingClientRect(),cell=box.width/g.map.width;
    return {x:box.left+(who.x+.5)*cell,y:box.top+who.y*cell};
  };
  const update=()=>{
    const g=game!,state=g.sim.state();draw();
    logList.replaceChildren(...log.slice(-6).reverse().map(l=>h('li',{},l)));
    if(!state.agents[selected])selected=g.playerId;
    const agent=state.agents[selected],object=g.map.objects?.find(o=>o.id===target),type=doc.rules.objectTypes.find(t=>t.id===object?.type);
    const give=(fn:()=>void)=>{try{fn();update();}catch(e){app.message(e);}};
    info.replaceChildren(
      h('h2',{},`${names().get(selected)??''} · mapa ${g.mapId}`),h('p',{className:'muted'},`turno ${state.world.tick}`),
      ...doc.rules.attributes.map(a=>h('div',{className:'row'},a.id,h('progress',{max:a.max,value:agent.attributes[a.id]??a.initial}),String(agent.attributes[a.id]??a.initial))),
      h('p',{},'Inventário: '+(Object.entries(agent.inventory).filter(x=>x[1]).map(([k,v])=>`${k} ×${v}`).join(', ')||'vazio')),
      h('p',{},'Habilidades: '+(Object.entries(agent.skills).map(([k,v])=>`${k} nv ${skillLevel(v)}`).join(', ')||'nenhuma')),
      ...(Object.keys(agent.states).length?[h('p',{},'Estados: '+Object.entries(agent.states).map(([k,v])=>`${k}=${v}`).join(', '))]:[]));
    if(!orders)return;
    info.append(h('h2',{},object&&type?type.label:'Ordens: clique num objeto'),
      h('div',{className:'row'},...(object&&type?type.interactions.flatMap(a=>[
        h('button',{type:'button',onclick:()=>give(()=>{g.sim.order({kind:'interact',agentId:selected,objectId:object.id,interaction:a.id,priority,repeat});})},a.label),
        h('button',{type:'button',onclick:()=>give(()=>{g.sim.order({kind:'interact',objectId:object.id,interaction:a.id,priority,repeat});})},a.label+' (qualquer um)')]):[])),
      h('ul',{},...state.orders.slice(-8).reverse().map(o=>{const i=o.input;return h('li',{},`${i.kind==='move'?`ir para ${i.x},${i.y}`:`${i.interaction} em ${i.objectId}${i.repeat>1?` (${o.completed}/${i.repeat})`:''}`} · ${o.status}${o.reason?': '+o.reason:''} `,
        o.status==='queued'||o.status==='active'?iconButton('erase','Cancelar ordem',()=>{g.sim.cancel(o.seq);update();}):null);})));
  };
  const run=async(eventId:string,owner?:string)=>{
    if(!eventId||eventRunning())return;
    try{await playEvent(eventId,doc.recipes,entityIds(doc.project),line=>{
      // Ambient light is shown on the test screen; other camera effects are listed.
      const light=/^luz ambiente (#\w+)/.exec(line);if(light){ambient=light[1];draw();}
      log.push(line);
    },owner);}catch(e){app.message(e);}
    if(saveRequested){saveRequested=false;try{saveNow();}catch(e){app.message(e);}}
    if(canvas.isConnected)update();
  };
  const handle=async(events:GameEvent[])=>{
    for(const e of events){
      if(e.type==='region.entered'){log.push(`entrou em ${e.regionId}`);if(e.eventId)await run(e.eventId,e.regionId);}
      else if(e.type==='event.trigger')await run(e.eventId,e.owner);
      else if(e.type==='map.entered')log.push('foi para '+e.mapId);
      else if(e.type==='order.failed')log.push('não deu: '+e.reason);
    }
    if(canvas.isConnected)update();
  };
  const menu=h('dialog',{className:'sim-menu ui-overlay'}) as HTMLDialogElement;
  const step=async()=>{if(!eventRunning()&&!menu.open)try{await handle(game!.tick());}catch(e){app.message(e);}};
  const act=async()=>{
    const result=game!.interact();
    if(result.kind==='event'){
      if(game!.characters().some(c=>c.id===result.owner))game!.face(result.owner,'player');
      await run(result.eventId,result.owner);
    }
    else{log.push(result.kind==='order'?result.label+'…':result.reason);update();}
  };
  // Same menus as the game, so pause and inventory can be tried here.
  const ui=uiOf(doc.project);
  const openMenu=(id:string)=>{
    const screen=ui.screens.find(s=>s.id===id&&s.kind==='menu');if(!screen)return;
    const g=game!,agent=g.sim.state().agents[g.playerId];
    const view=renderScreen(ui,screen,(a:ButtonAction)=>{
      if(a.kind==='screen'){openMenu(a.target);return;}
      menu.close();
      if(a.kind==='event')void run(a.target);
      else if(a.kind!=='resume')bar.querySelector<HTMLButtonElement>(`[data-menu=${a.kind}]`)?.click();
    });
    view.update({name:names().get(g.playerId)??'',map:g.mapId,title:doc.project.title,inventory:agent?.inventory??{},
      attributes:doc.rules.attributes.map(a=>({id:a.id,value:agent?.attributes[a.id]??a.initial,max:a.max}))});
    menu.replaceChildren(view.root);if(!menu.open)menu.showModal();menu.querySelector('button')?.focus();
  };
  const pauseScreen=ui.screens.find(s=>s.kind==='menu'&&s.openWith==='menu');
  let last=0,cell='';
  const loop=(now:number)=>{
    const seconds=last?Math.min(.1,(now-last)/1000):0;last=now;
    if(canvas.isConnected&&!menu.open){
      const vx=(input?.isDown('right')?1:0)-(input?.isDown('left')?1:0),vy=(input?.isDown('down')?1:0)-(input?.isDown('up')?1:0);
      if((vx||vy)&&!eventRunning()&&!document.querySelector('dialog[open]')){
        try{const result=game!.walk(vx,vy,seconds,input?.isDown('run'));if(result.events.length)void handle(result.events);}catch(e){app.message(e);}
        const here=game!.mapId+game!.position.x+','+game!.position.y;if(here!==cell){cell=here;update();}
      }
      if(!paused)parallels?.sync(game!.parallelPages(),now);
      if(!eventRunning()&&!document.querySelector('dialog[open]')){const due=game!.poll();if(due.length)void handle(due);}
      draw(seconds,false);
    }
    frame=requestAnimationFrame(loop);
  };
  const start=()=>{clearInterval(timer);timer=paused?0:window.setInterval(()=>void step(),speed);};
  const playButton=()=>iconButton(paused?'play':'pause',paused?'Continuar':'Pausar',()=>{paused=!paused;start();app.render();});
  // Same action map as the game; the mouse selects on the map.
  const controls=controlsOf(doc.project);
  const directions=['up','down','left','right'];
  input=new Input(controls,{ignore:'input,select,textarea',press:action=>{
    if(dialogInput(document.getElementById('dialogue') as HTMLDialogElement,action))return;
    if(menu.open){if(action==='cancel'||action==='menu')menu.close();else dialogInput(menu,action);return;}
    if(action==='cancel'){if(eventRunning())cancelEvent();else if(pauseScreen)openMenu(pauseScreen.id);return;}
    if(eventRunning())return;
    const opens=ui.screens.find(s=>s.kind==='menu'&&s.openWith===action);
    if(opens){openMenu(opens.id);return;}
    // Directions are read every frame by the loop.
    if(directions.includes(action))return;
    if(action==='interact')void act();
    else{const custom=controls.actions.find(x=>x.id===action);if(custom?.eventId&&custom.when!=='release')void run(custom.eventId);}
  },release:action=>{const custom=controls.actions.find(x=>x.id===action);if(custom?.eventId&&custom.when==='release'&&!eventRunning())void run(custom.eventId);}});
  // A click selects a character or object; with orders on, free ground orders a move.
  canvas.onpointerdown=e=>{
    const g=game!,p=cellAt(canvas,e,g.map),who=g.characters().find(x=>key(x)===key(p)),object=g.map.objects?.find(o=>key(o)===key(p));
    if(who)selected=who.id;else if(object)target=object.id;
    else if(orders){try{g.sim.order({kind:'move',agentId:selected,x:p.x,y:p.y,priority});}catch(err){app.message(err);}}
    update();
  };
  const number=(value:number,label:string,max:number,set:(n:number)=>void)=>h('label',{className:'row'},label,h('input',{type:'number',min:'0',max:String(max),value:String(value),className:'short',onchange:e=>set(Math.max(0,Math.min(max,Math.trunc(Number((e.target as HTMLInputElement).value)||0))))}));
  const bar=h('div',{className:'row tools'},iconButton('back','Voltar ao editor',()=>{if(document.fullscreenElement)void document.exitFullscreen();app.go('scene');},{},true),
    iconButton('screens','Tela cheia 1080p',()=>{if(document.fullscreenElement)void document.exitFullscreen();else void document.documentElement.requestFullscreen();}, {},true),playButton(),
    iconButton('down','Avançar um turno',()=>void step()),select([['600','lento'],['300','normal'],['80','rápido']],String(speed),v=>{speed=Number(v);start();}),
    iconButton('restart','Reiniciar',()=>{fresh();app.render();}),
    iconButton('save','Salvar partida',()=>{try{localStorage.setItem(SAVE,JSON.stringify(game!.save(eventRunner().snapshot())));app.message('Partida salva.');}catch(e){app.message(e);}}),
    iconButton('open','Carregar partida',()=>{try{const raw=localStorage.getItem(SAVE);if(!raw)throw Error('Nenhum save.');const saved=JSON.parse(raw) as GameSave;game=new Game(doc.project,doc.rules,saved);restoreEventState(saved.events);app.render();app.message('Partida carregada.');}catch(e){app.message(e);}}),
    iconButton('hand','Interagir (E)',()=>void act(),{},true),
    ...(orders?[number(priority,'Prioridade',100,n=>priority=n),number(repeat,'Repetir',999,n=>repeat=Math.max(1,n))]:[]));
  for(const [kind,label] of [['save','Salvar partida'],['open','Carregar partida'],['restart','Reiniciar']] as const){
    const b=bar.querySelector<HTMLElement>(`[aria-label="${label}"],[title="${label}"]`);if(b)b.dataset.menu=kind==='open'?'load':kind;
  }
  if(pauseScreen)bar.append(iconButton('pause','Menu (Esc)',()=>openMenu(pauseScreen.id),{},true));
  update();start();frame=requestAnimationFrame(loop);
  if(pending){const id=pending;pending='';queueMicrotask(()=>void run(id));}
  const viewport=h('div',{className:'viewport play-viewport'},canvas);
  const startup=doc.recipes.find(r=>r.id===doc.project.scene.startEffectsId);
  if(startup?.steps.some(s=>s.action==='weather.set'&&s.weather==='rain'))
    requestAnimationFrame(()=>{stopStorm=startStorm(viewport);});
  return [h('div',{className:'stage play-stage'},bar,viewport,h('p',{className:'muted'},'Usa os controles definidos em Sistemas; duas direções juntas andam na diagonal, Esc pausa. Toque e clique para andar: no ▶ Play.'),logList,menu),h('div',{className:'panel'},info)];
}
