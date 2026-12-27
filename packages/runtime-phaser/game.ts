/** Plays the project open in the Studio with Phaser. Rules live in core/game.ts. */
import Phaser from 'phaser';
import {Game} from '../core/game.ts';
import type {Direction,GameEvent,GameSave} from '../core/game.ts';
import {parseRef} from '../core/tileset.ts';
import {EventCancelled,EventRunner} from '../core/events.ts';
import type {EventPort} from '../core/events.ts';
import {history} from '../studio/store.ts';
import {lightMap,tileColor} from '../studio/canvas.ts';
import {DialogueView} from './dialogue.ts';
import {Effects} from './effects.ts';
import type {Visuals} from './visuals.ts';
import {CameraController} from './camera.ts';
import {cancellable} from './cancellable.ts';
const doc=history.current,SAVE='freedom:game:v1:'+doc.project.id;
const say=(text:unknown)=>{document.getElementById('message')!.textContent=text instanceof Error?text.message:String(text);};
document.getElementById('game-title')!.textContent=doc.project.title;
const dialogue=new DialogueView();
type Actor={body:Phaser.GameObjects.Container;label:Phaser.GameObjects.Text;name:Phaser.GameObjects.Text;bar:Phaser.GameObjects.Rectangle};
const OVER=100000,LIGHT=200000;
class Play extends Phaser.Scene{
  private session!:Game;private runner=new EventRunner();private saved?:GameSave;
  private actors=new Map<string,Actor>();private props:{image:Phaser.GameObjects.Image[];x:number;y:number;w:number;line:number}[]=[];
  private shade?:Phaser.GameObjects.Image;private cameraControl!:CameraController;private effects!:Effects;private visuals!:Visuals;private ambient='';
  init(data:{saved?:GameSave;session?:Game;runner?:EventRunner}){this.saved=data.saved;this.session=data.session!;this.runner=data.runner??new EventRunner();this.actors=new Map();this.props=[];this.ambient='';this.shade=undefined;}
  preload(){
    for(const t of doc.project.tilesets??[])if(!this.textures.exists(t.id))this.load.spritesheet(t.id,t.image,{frameWidth:t.tileSize,frameHeight:t.tileSize});
  }
  create(){
    try{this.session??=new Game(doc.project,doc.rules,this.saved);}catch(e){say(e);return;}
    const map=this.session.map,t=map.tileSize,sets=new Map((doc.project.tilesets??[]).map(s=>[s.id,s]));
    const hex=(c:string)=>Phaser.Display.Color.HexStringToColor(c).color;
    this.effects=new Effects(this);this.visuals=this.effects.visuals;
    const lit=<T extends Phaser.GameObjects.GameObject>(o:T)=>this.effects.lightable(o);
    const image=(tileset:string,index:number,x:number,y:number,depth:number)=>lit(this.add.image(x*t,y*t,tileset,index).setOrigin(0).setDisplaySize(t,t).setDepth(depth));
    [map.tiles,map.details,map.above].forEach((layer,order)=>layer?.forEach((ref,i)=>{
      if(!ref)return;
      const x=i%map.width,y=Math.floor(i/map.width),r=parseRef(ref);
      const depth=order===2||(r&&sets.get(r.tileset)?.tiles[String(r.index)]?.over)?OVER+order:order-10;
      if(r&&sets.has(r.tileset))image(r.tileset,r.index,x,y,depth);
      else lit(this.add.rectangle(x*t,y*t,t,t,hex(tileColor(ref))).setOrigin(0).setDepth(depth));
    }));
    // Y-sort: stamps and characters are ordered by the pixel row of their base.
    for(const p of map.props??[]){
      const set=sets.get(p.tileset);if(!set)continue;
      const line=(p.y+p.base)*t,parts:Phaser.GameObjects.Image[]=[];
      for(let dy=0;dy<p.h;dy++)for(let dx=0;dx<p.w;dx++)parts.push(image(p.tileset,p.index+dy*set.columns+dx,p.x+dx,p.y+dy,line));
      this.props.push({image:parts,x:p.x,y:p.y,w:p.w,line});
    }
    for(const o of map.objects??[])lit(this.add.rectangle((o.x+.5)*t,(o.y+.5)*t,t*.64,t*.64,0xffc94d).setStrokeStyle(2,0x211d3a).setDepth((o.y+.8)*t));
    this.cameraControl=new CameraController(this,map.width*t,map.height*t);
    // Maps smaller than the screen stay centred instead of sticking to the top-left corner.
    const vw=this.scale.width,vh=this.scale.height,mw=map.width*t,mh=map.height*t;
    this.cameras.main.setBounds(Math.min(0,(mw-vw)/2),Math.min(0,(mh-vh)/2),Math.max(mw,vw),Math.max(mh,vh));
    this.light(map.light?.ambient??'#ffffff');
    this.refresh();
    this.cameraControl.follow(this.actors.get(this.session.playerId)!.body,1,.2);
    const keys:Record<string,Direction>={w:'up',a:'left',s:'down',d:'right',arrowup:'up',arrowleft:'left',arrowdown:'down',arrowright:'right'};
    this.input.keyboard!.on('keydown',(e:KeyboardEvent)=>{
      if(this.runner.active||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]'))return;
      const d=keys[e.key.toLowerCase()];
      if(d){e.preventDefault();void this.handle(()=>this.session.move(d));}
      else if(e.key.toLowerCase()==='e'&&!e.repeat){
        const result=this.session.interact();
        if(result.kind==='event')void this.runEvent(result.eventId);else say(result.kind==='order'?result.label+'…':result.reason);
      }
    });
    this.time.addEvent({delay:300,loop:true,callback:()=>{if(!this.runner.active)void this.handle(()=>this.session.tick());}});
  }
  private light(color:string){
    if(color===this.ambient)return;this.ambient=color;
    this.shade?.destroy();this.shade=undefined;
    if(color.toLowerCase()==='#ffffff')return;
    const key='shade';if(this.textures.exists(key))this.textures.remove(key);
    this.textures.addCanvas(key,lightMap(this.session.map,color));
    this.shade=this.add.image(0,0,key).setOrigin(0).setDepth(LIGHT).setBlendMode(Phaser.BlendModes.MULTIPLY);
  }
  private refresh(){
    const t=this.session.map.tileSize,list=this.session.characters(),present=new Set(list.map(c=>c.id));
    for(const [id,a] of this.actors)if(!present.has(id)){a.body.destroy();this.actors.delete(id);}
    for(const c of list){
      let a=this.actors.get(c.id);
      if(!a){
        const style={fontSize:'11px',color:'#ffffff',stroke:'#211d3a',strokeThickness:3};
        const name=this.add.text(0,t*.48,c.name,style).setOrigin(.5),label=this.add.text(0,-t*.75,'',style).setOrigin(.5);
        const bar=this.add.rectangle(-t*.4,-t*.55,0,5,0x4fd67a).setOrigin(0,.5);
        const body=this.add.container(0,0,[this.add.ellipse(0,t*.3,t*.55,t*.2,0x211d3a,.35),this.effects.lightable(this.add.circle(0,-t*.05,t*.3,0xffd9b0).setStrokeStyle(2,c.id===this.session.playerId?0xffc94d:0x211d3a)),name,label,bar]);
        a={body,label,name,bar};this.actors.set(c.id,a);
      }
      a.body.setPosition((c.x+.5)*t,(c.y+.5)*t).setDepth((c.y+.8)*t);
      a.label.setText(c.label);a.bar.width=t*.8*c.progress;
    }
    for(const p of this.props){
      const hiding=list.some(c=>c.x+.5>p.x&&c.x+.5<p.x+p.w&&(c.y+.8)*t<p.line&&c.y+.5>p.y);
      for(const i of p.image)i.setAlpha(hiding?.55:1);
    }
  }
  private async handle(act:()=>GameEvent[]){
    let events:GameEvent[];
    try{events=act();}catch(e){say(e);return;}
    for(const e of events){
      if(e.type==='map.entered'){this.scene.restart({session:this.session,runner:this.runner});return;}
      if(e.type==='order.failed')say('Não deu: '+e.reason);
      if(e.type==='region.entered'&&e.eventId)await this.runEvent(e.eventId);
    }
    this.refresh();
  }
  private async runEvent(id:string){
    const recipe=doc.recipes.find(r=>r.id===id);if(!recipe||this.runner.active)return;
    const t=this.session.map.tileSize,map=this.session.map;
    const at=(entityId:string)=>{const e=this.session.characters().find(c=>c.id===entityId);if(!e)throw Error('Personagem não está neste mapa: '+entityId);return {x:(e.x+.5)*t,y:(e.y+.5)*t};};
    const player=()=>this.actors.get(this.session.playerId)!.body;
    const prior=this.cameraControl.snapshot(),light=this.ambient;
    const port:EventPort={
      showDialogue:(s,line,signal)=>dialogue.show(s,line,signal),
      chooseDialogue:(s,line,choices,signal)=>dialogue.choose(s,line,choices,signal),
      focusCamera:(e,zoom,ms,signal)=>{const p=at(e);return this.cameraControl.focus(p.x,p.y,zoom,ms,signal);},
      resetCamera:async()=>{this.cameraControl.follow(player(),1,.2);},
      followCamera:async(e,zoom,lerp)=>{at(e);this.cameraControl.follow(this.actors.get(e)!.body,zoom,lerp);},
      stopCameraFollow:async()=>this.cameraControl.stop(),
      wait:(ms,signal)=>{let timer:Phaser.Time.TimerEvent|undefined;return cancellable(signal,done=>{timer=this.time.delayedCall(ms,done);},()=>timer?.remove(false));},
      shakeCamera:(ms,i,signal)=>this.visuals.shake(ms,i,signal),
      flashCamera:(ms,c,signal)=>this.visuals.flash(ms,c,signal),
      fadeCamera:(d,ms,c,signal)=>this.visuals.fade(d,ms,c,signal),
      setAmbientLight:async c=>this.light(c),
      applyEffect:(effect,signal)=>this.effects.apply(effect,signal),
      burstParticles:(e,n,c,signal)=>{const p=at(e);return this.visuals.burst(p.x,p.y,n,c,signal);},
      finish:outcome=>{if(outcome!=='completed'){this.visuals.resetTransient();this.cameraControl.restore(prior);this.light(light);}}
    };
    const ids=[...new Set([map,doc.project.scene,...doc.project.maps??[]].flatMap(m=>m.entities.map(e=>e.id)))];
    try{await this.runner.run(recipe,port,ids,doc.recipes.filter(r=>r!==recipe));}
    catch(e){say(e instanceof EventCancelled?'Evento cancelado.':e);}
  }
}
const scene=new Play('play');
const map=doc.project.scene;
new Phaser.Game({type:Phaser.AUTO,parent:'game',width:Math.min(map.width*map.tileSize,800),height:Math.min(map.height*map.tileSize,560),backgroundColor:'#17142b',scene,pixelArt:true});
const busy=()=>scene.scene.isActive()&&!document.querySelector('dialog[open]');
document.getElementById('save')!.onclick=()=>{try{localStorage.setItem(SAVE,JSON.stringify((scene as unknown as {session:Game}).session.save()));say('Partida salva.');}catch(e){say(e);}};
document.getElementById('load')!.onclick=()=>{if(!busy())return;try{const raw=localStorage.getItem(SAVE);if(!raw)throw Error('Nenhum save.');const saved=JSON.parse(raw) as GameSave;new Game(doc.project,doc.rules,saved);scene.scene.restart({saved});say('Partida carregada.');}catch(e){say(e);}};
document.getElementById('restart')!.onclick=()=>{if(busy())scene.scene.restart({});};
