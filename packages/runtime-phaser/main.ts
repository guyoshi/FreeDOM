import Phaser from 'phaser';
import {renderModuleCatalogue} from './module-view.ts';

import { DialogueView } from './dialogue.ts';
import choiceDemo from '../../examples/island/choice-event.json';
import eventLibrary from '../../examples/island/event-library.json';
import { Effects } from './effects.ts';
import {sceneOccluders} from '../core/lighting.ts';
import visualDemo from '../../examples/island/visual-event.json';
import { validPoint, enteredRegions } from '../core/model.ts';
import { World } from '../core/world.ts';
import {CameraController} from './camera.ts';
import {cancellable} from './cancellable.ts';
import { EventCancelled, EventRunner } from '../core/events.ts';
import type {EventPort} from '../core/events.ts';
import {TriggerDispatcher,regionTriggers} from '../core/triggers.ts';
import type {TriggerSignal} from '../core/triggers.ts';
import regionDemo from '../../examples/island/region-event.json';
import triggerData from '../../examples/island/triggers.json';
import followDemo from '../../examples/island/follow-event.json';
import resetCameraDemo from '../../examples/island/reset-camera-event.json';
import welcome from '../../examples/island/welcome-event.json';
import data from '../../examples/island/project.json';
let world=new World(data);
const map=world.scene();
let selected=map.entities[0].id;
let runner=new EventRunner();
const triggerRecipes=[choiceDemo,...eventLibrary,regionDemo];
const newDispatcher=(saved?:unknown)=>new TriggerDispatcher([...triggerData,...regionTriggers(map.regions??[])],triggerRecipes,map.entities.map(e=>e.id),saved);
let dispatcher=newDispatcher();
const dialogue=new DialogueView();
const status=document.getElementById('status')!;
const colors:Record<string,number>={water:0x397d91,sand:0xd9c38b,grass:0x86b579,path:0xbba676,tree:0x34694a};
class Island extends Phaser.Scene {
  private people=new Map<string,Phaser.GameObjects.Container>();
  create(){
    const effects=new Effects(this,{entityPosition:id=>this.people.get(id),occluders:sceneOccluders(map)}),visuals=effects.visuals;
    const lit=effects.lightable.bind(effects);
    const t=map.tileSize;
    const camera=new CameraController(this,map.width*t,map.height*t);
    for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
      const n=map.tiles[y*map.width+x];
      lit(this.add.rectangle(x*t+t/2,y*t+t/2,t,t,colors[n]??0x777777).setStrokeStyle(1,0x243b36,0.12));
      if(n==='tree'){lit(this.add.rectangle(x*t+t/2,y*t+29,6,16,0x755938));lit(this.add.circle(x*t+t/2,y*t+19,15,0x4c8051));}
    }
    for(const e of map.entities){
      const shadow=this.add.ellipse(0,12,23,11,0x233d34,.3);
      const body=lit(this.add.circle(0,0,13,0xedcaa1).setStrokeStyle(2,0x304c47));
      const head=lit(this.add.circle(0,-8,8,0x754d37));
      const label=this.add.text(0,21,e.name,{fontSize:'11px',color:'#ffffff',stroke:'#273a36',strokeThickness:3}).setOrigin(.5);
      const c=this.add.container(0,0,[shadow,body,head,label]).setSize(t,t).setInteractive();
      c.on(Phaser.Input.Events.POINTER_DOWN,()=>{if(!runner.active){selected=e.id;this.refresh();}}); this.people.set(e.id,c);
    }
    const keyboard=this.input.keyboard;
    if(keyboard) keyboard.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN,(ev:KeyboardEvent)=>{
      const offsets:Record<string,[number,number]>={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]};
      const delta=offsets[ev.key];if(!delta||runner.active)return; ev.preventDefault();
      const e=world.snapshot().entities.find(e=>e.id===selected)!;
      const to={x:e.x+delta[0],y:e.y+delta[1]};
      if(!validPoint(to,map.width,map.height)){this.refresh('Limite do mapa.');return;}
      const moved=world.step([{type:'move',entityId:e.id,to}]);
      this.refresh(moved.length?'':'Caminho bloqueado.');
      // Demo movement is one character per key press, so at most these regions are pending.
      void (async()=>{for(const m of moved)for(const r of enteredRegions(map.regions??[],m.from,m.to))if(r.eventId)await runRecipe(undefined,undefined,{type:'region.enter',regionId:r.id,entityId:m.entityId});})();
    });
    document.getElementById('save')!.onclick=()=>{if(runner.active)return;try{localStorage.setItem('freedom:island-demo:v1',JSON.stringify({world:world.snapshot(),events:runner.snapshot(),triggers:dispatcher.snapshot()}));this.refresh('Salvo neste navegador.');}catch{this.refresh('Não foi possível salvar.');}};
    document.getElementById('load')!.onclick=()=>{if(runner.active)return;try{const s=localStorage.getItem('freedom:island-demo:v1');if(!s){this.refresh('Nenhum save encontrado.');return;}const saved=JSON.parse(s);const nextWorld=new World(data,saved.world??saved);const nextRunner=new EventRunner(saved.events);const nextDispatcher=newDispatcher(saved.triggers);world=nextWorld;runner=nextRunner;dispatcher=nextDispatcher;this.refresh('Save carregado.');}catch{this.refresh('Save inválido.');}};
    document.getElementById('reset')!.onclick=()=>{if(runner.active)return;world=new World(data);runner=new EventRunner();dispatcher=newDispatcher();this.refresh('Ilha reiniciada.');};
    const runRecipe=async(recipe:unknown,button?:HTMLButtonElement,signal?:TriggerSignal)=>{
      if(runner.active)return;
      if(button)button.disabled=true;
      const prior=camera.snapshot();
      try{const port:EventPort={
        applyEffect:(e,signal)=>effects.apply(e,signal),
        shakeCamera:(ms,intensity,signal)=>visuals.shake(ms,intensity,signal),
        flashCamera:(ms,color,signal)=>visuals.flash(ms,color,signal),
        fadeCamera:(dir,ms,color,signal)=>visuals.fade(dir,ms,color,signal),
        setAmbientLight:color=>effects.ambient(color),
        burstParticles:(id,count,color,signal)=>{const e=world.snapshot().entities.find(e=>e.id===id)!;return visuals.burst((e.x+.5)*map.tileSize,(e.y+.5)*map.tileSize,count,color,signal);},
        focusCamera:(id,zoom,ms,signal)=>{const e=world.snapshot().entities.find(e=>e.id===id)!;return camera.focus((e.x+.5)*map.tileSize,(e.y+.5)*map.tileSize,zoom,ms,signal);},
        resetCamera:(ms,signal)=>camera.focus(map.width*map.tileSize/2,map.height*map.tileSize/2,1,ms,signal),
        followCamera:async(id,zoom,lerp)=>{camera.follow(this.people.get(id)!,zoom,lerp);},
        stopCameraFollow:async()=>camera.stop(),
        wait:(ms,signal)=>{let timer:Phaser.Time.TimerEvent|undefined;return cancellable(signal,done=>{timer=this.time.delayedCall(ms,done);},()=>timer?.remove(false));},
        showDialogue:(speaker,line,signal)=>dialogue.show(speaker,line,signal),
        chooseDialogue:(speaker,line,choices,signal)=>dialogue.choose(speaker,line,choices,signal),
        finish:outcome=>{if(outcome!=='completed'&&this.sys.isActive()){visuals.resetTransient();camera.restore(prior);}}
      };
      if(signal){const result=await dispatcher.dispatch(signal,runner,port);this.refresh(result.executed.length?'Evento concluído.':signal.type==='interaction'?'Nenhum evento para este habitante.':'');}
      else{await runner.run(recipe,port,world.snapshot().entities.map(e=>e.id),eventLibrary);this.refresh('Evento concluído.');}}
      catch(e){this.refresh(e instanceof EventCancelled?'Evento cancelado.':String(e));}finally{if(button)button.disabled=false;}
    };
    for(const [id,recipe] of [['event',welcome],['visual-event',visualDemo],['choice-event',choiceDemo],['follow-event',followDemo],['reset-camera',resetCameraDemo]] as const){const b=document.getElementById(id) as HTMLButtonElement;b.onclick=()=>void runRecipe(recipe,b);}
    const interactButton=document.getElementById('interact') as HTMLButtonElement;interactButton.onclick=()=>void runRecipe(undefined,interactButton,{type:'interaction',targetId:selected});
    document.getElementById('cancel-event')!.onclick=()=>runner.cancel();
    document.getElementById('cancel-dialogue')!.onclick=()=>runner.cancel();
    this.refresh();
  }
  refresh(message=''){
    for(const e of world.snapshot().entities){const c=this.people.get(e.id)!;c.setPosition((e.x+.5)*map.tileSize,(e.y+.5)*map.tileSize);(c.list[1] as Phaser.GameObjects.Arc).setStrokeStyle(e.id===selected?3:2,e.id===selected?0xffffff:0x304c47);}
    status.textContent=`${world.snapshot().entities.find(e=>e.id===selected)?.name} · Turno ${world.snapshot().tick}${message?' · '+message:''}`;
  }
}
renderModuleCatalogue();
new Phaser.Game({type:Phaser.AUTO,parent:'game',width:map.width*map.tileSize,height:map.height*map.tileSize,backgroundColor:'#397d91',scene:Island,pixelArt:true});
