import Phaser from 'phaser';
import {renderModuleCatalogue} from './module-view.ts';

import { DialogueView } from './dialogue.ts';
import choiceDemo from '../../examples/island/choice-event.json';
import eventLibrary from '../../examples/island/event-library.json';
import { Visuals } from './visuals.ts';
import visualDemo from '../../examples/island/visual-event.json';
import { validPoint } from '../core/model.ts';
import { World } from '../core/world.ts';
import { EventRunner } from '../core/events.ts';
import welcome from '../../examples/island/welcome-event.json';
import data from '../../examples/island/project.json';
let world=new World(data);
const map=world.scene();
let selected=map.entities[0].id;
let runner=new EventRunner();
const dialogue=new DialogueView();
const status=document.getElementById('status')!;
const colors:Record<string,number>={water:0x397d91,sand:0xd9c38b,grass:0x86b579,path:0xbba676,tree:0x34694a};
class Island extends Phaser.Scene {
  private people=new Map<string,Phaser.GameObjects.Container>();
  create(){
    const visuals=new Visuals(this);
    const t=map.tileSize;
    for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
      const n=map.tiles[y*map.width+x];
      this.add.rectangle(x*t+t/2,y*t+t/2,t,t,colors[n]??0x777777).setStrokeStyle(1,0x243b36,0.12);
      if(n==='tree'){this.add.rectangle(x*t+t/2,y*t+29,6,16,0x755938);this.add.circle(x*t+t/2,y*t+19,15,0x4c8051);}
    }
    for(const e of map.entities){
      const shadow=this.add.ellipse(0,12,23,11,0x233d34,.3);
      const body=this.add.circle(0,0,13,0xedcaa1).setStrokeStyle(2,0x304c47);
      const head=this.add.circle(0,-8,8,0x754d37);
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
    });
    document.getElementById('save')!.onclick=()=>{if(runner.active)return;try{localStorage.setItem('freedom:island-demo:v1',JSON.stringify({world:world.snapshot(),events:runner.snapshot()}));this.refresh('Salvo neste navegador.');}catch{this.refresh('Não foi possível salvar.');}};
    document.getElementById('load')!.onclick=()=>{if(runner.active)return;try{const s=localStorage.getItem('freedom:island-demo:v1');if(!s){this.refresh('Nenhum save encontrado.');return;}const saved=JSON.parse(s);const nextWorld=new World(data,saved.world??saved);const nextRunner=new EventRunner(saved.events);world=nextWorld;runner=nextRunner;this.refresh('Save carregado.');}catch{this.refresh('Save inválido.');}};
    document.getElementById('reset')!.onclick=()=>{if(runner.active)return;world=new World(data);runner=new EventRunner();this.refresh('Ilha reiniciada.');};
    const runRecipe=async(recipe:unknown,button:HTMLButtonElement)=>{
      if(runner.active)return;
      button.disabled=true;
      try{await runner.run(recipe,{
        shakeCamera:(ms,intensity)=>visuals.shake(ms,intensity),
        flashCamera:(ms,color)=>visuals.flash(ms,color),
        fadeCamera:(dir,ms,color)=>visuals.fade(dir,ms,color),
        setAmbientLight:color=>visuals.ambient(color),
        burstParticles:(id,count,color)=>{const e=world.snapshot().entities.find(e=>e.id===id)!;return visuals.burst((e.x+.5)*map.tileSize,(e.y+.5)*map.tileSize,count,color);},
        focusCamera:(id,zoom,ms)=>{const e=world.snapshot().entities.find(e=>e.id===id)!;return this.cameraTo((e.x+.5)*map.tileSize,(e.y+.5)*map.tileSize,zoom,ms);},
        resetCamera:ms=>this.cameraTo(map.width*map.tileSize/2,map.height*map.tileSize/2,1,ms),
        wait:ms=>new Promise(resolve=>this.time.delayedCall(ms,()=>resolve())),
        showDialogue:(speaker,line)=>dialogue.show(speaker,line),
        chooseDialogue:(speaker,line,choices)=>dialogue.choose(speaker,line,choices)
      },world.snapshot().entities.map(e=>e.id),eventLibrary);this.refresh('Evento concluído.');}
      catch(e){this.refresh(String(e));}finally{button.disabled=false;}
    };
    for(const [id,recipe] of [['event',welcome],['visual-event',visualDemo],['choice-event',choiceDemo]] as const){const b=document.getElementById(id) as HTMLButtonElement;b.onclick=()=>void runRecipe(recipe,b);}
    this.refresh();
  }
  cameraTo(x:number,y:number,zoom:number,duration:number):Promise<void>{
    const cam=this.cameras.main;
    return new Promise(resolve=>{
      // Phaser camera scroll is expressed relative to the unzoomed viewport center.
      this.tweens.add({targets:cam,scrollX:x-cam.width/2,scrollY:y-cam.height/2,zoom,duration,ease:'Sine.easeInOut',onComplete:()=>resolve()});
    });
  }
  refresh(message=''){
    for(const e of world.snapshot().entities){const c=this.people.get(e.id)!;c.setPosition((e.x+.5)*map.tileSize,(e.y+.5)*map.tileSize);(c.list[1] as Phaser.GameObjects.Arc).setStrokeStyle(e.id===selected?3:2,e.id===selected?0xffffff:0x304c47);}
    status.textContent=`${world.snapshot().entities.find(e=>e.id===selected)?.name} · Turno ${world.snapshot().tick}${message?' · '+message:''}`;
  }
}
renderModuleCatalogue();
new Phaser.Game({type:Phaser.AUTO,parent:'game',width:map.width*map.tileSize,height:map.height*map.tileSize,backgroundColor:'#397d91',scene:Island,pixelArt:true});
