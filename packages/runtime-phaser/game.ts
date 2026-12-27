/** Plays the project open in the Studio with Phaser. Rules live in core/game.ts. */
import Phaser from 'phaser';
import {Game} from '../core/game.ts';
import type {Direction,GameEvent,GameSave} from '../core/game.ts';
import {controlsOf} from '../core/input.ts';
import {uiOf} from '../core/ui.ts';
import {renderScreen,applyTheme} from './ui.ts';
import type {ButtonAction,UiData} from './ui.ts';
import './ui.css';
import type {Point} from '../core/model.ts';
import {Input,dialogInput,touchPad} from './input.ts';
import {parseRef} from '../core/tileset.ts';
import {EventCancelled,EventRunner} from '../core/events.ts';
import type {EventPort} from '../core/events.ts';
import {history} from '../studio/store.ts';
import {lightMap,tileColor} from '../studio/canvas.ts';
import {DialogueView} from './dialogue.ts';
import {Effects} from './effects.ts';
import {sceneOccluders} from '../core/lighting.ts';
import type {Visuals} from './visuals.ts';
import {CameraController} from './camera.ts';
import {cancellable} from './cancellable.ts';
const doc=history.current,SAVE='freedom:game:v1:'+doc.project.id;
const say=(text:unknown)=>{document.getElementById('message')!.textContent=text instanceof Error?text.message:String(text);};
document.getElementById('game-title')!.textContent=doc.project.title;
const dialogue=new DialogueView(),controls=controlsOf(doc.project);
const byId=(id:string)=>document.getElementById(id) as HTMLDialogElement;
const directions:Direction[]=['up','left','down','right'];
const ui=uiOf(doc.project);
const huds=ui.screens.filter(s=>s.kind==='hud').map(s=>renderScreen(ui,s,a=>scene.uiAction(a)));
document.getElementById('hud')!.append(...huds.map(h=>h.root));
let menu:ReturnType<typeof renderScreen>|undefined;
applyTheme(byId('dialogue'),ui.theme);
type Actor={body:Phaser.GameObjects.Container;label:Phaser.GameObjects.Text;name:Phaser.GameObjects.Text;bar:Phaser.GameObjects.Rectangle};
const OVER=100000,LIGHT=200000;
class Play extends Phaser.Scene{
  private session!:Game;private runner=new EventRunner();private saved?:GameSave;
  private actors=new Map<string,Actor>();private props:{image:Phaser.GameObjects.Image[];x:number;y:number;w:number;line:number}[]=[];
  private shade?:Phaser.GameObjects.Image;private cameraControl!:CameraController;private effects!:Effects;private visuals!:Visuals;private ambient='';private switching=false;private fadeIn=0;
  private walk?:{path:Point[];face?:Direction;stuck:number};private nextStep=0;private held?:Direction;private holds=new Map<string,number>();
  init(data:{saved?:GameSave;session?:Game;runner?:EventRunner;fadeIn?:number}){this.fadeIn=data.fadeIn??0;this.switching=false;this.saved=data.saved;this.session=data.session!;this.runner=data.runner??new EventRunner();this.actors=new Map();this.props=[];this.ambient='';this.shade=undefined;this.walk=undefined;this.held=undefined;this.holds.clear();}
  preload(){
    for(const t of doc.project.tilesets??[])if(!this.textures.exists(t.id))this.load.spritesheet(t.id,t.image,{frameWidth:t.tileSize,frameHeight:t.tileSize});
  }
  create(){
    try{this.session??=new Game(doc.project,doc.rules,this.saved);}catch(e){say(e);return;}
    const map=this.session.map,t=map.tileSize,sets=new Map((doc.project.tilesets??[]).map(s=>[s.id,s]));
    const hex=(c:string)=>Phaser.Display.Color.HexStringToColor(c).color;
    this.effects=new Effects(this,{entityPosition:id=>this.actors.get(id)?.body,occluders:sceneOccluders(map)});this.visuals=this.effects.visuals;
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
    if(this.effects.stats.hour===undefined&&((map.light?.ambient??'#ffffff')!=='#ffffff'||map.light?.points.length))void this.light(map.light?.ambient??'#ffffff').catch(say);
    this.refresh();
    this.cameraControl.follow(this.actors.get(this.session.playerId)!.body,1,.2);
    if(controls.clickToMove)this.input.on('pointerdown',(pointer:Phaser.Input.Pointer)=>{
      if(!pointer.leftButtonDown()||this.blocked())return;
      const cell={x:Math.floor(pointer.worldX/t),y:Math.floor(pointer.worldY/t)};
      const route=this.session.route(cell);
      if(route){this.walk={...route,stuck:0};this.nextStep=0;}
    });
    const start=async()=>{if(this.game.renderer.type===Phaser.WEBGL){for(const [i,l] of (map.light?.points??[]).slice(0,8).entries())await this.effects.apply({action:'lighting.point',lightId:'map-light-'+i,x:(l.x+.5)*t,y:(l.y+.5)*t,radius:l.radius*t,color:l.color,intensity:1});}if(this.fadeIn){this.switching=true;await this.visuals.fade('in',this.fadeIn,'#000000');this.switching=false;}if(map.startEffectsId)await this.runEvent(map.startEffectsId);};void start().catch(say);
    this.time.addEvent({delay:300,loop:true,callback:()=>{if(!this.blocked())void this.handle(()=>this.session.tick());}});
  }
  private blocked(){return this.switching||this.runner.active||!!document.querySelector('dialog[open]');}
  private uiData():UiData{
    const id=this.session.playerId,agent=this.session.sim.state().agents[id];
    return {name:this.session.characters().find(c=>c.id===id)?.name??'',map:this.session.mapId,title:doc.project.title,
      attributes:doc.rules.attributes.map(a=>({id:a.id,value:agent?.attributes[a.id]??a.initial,max:a.max})),inventory:agent?.inventory??{}};
  }
  private drawUi(){const data=this.uiData();for(const h of huds)h.update(data);menu?.update(data);}
  openMenu(id:string){
    const screen=ui.screens.find(s=>s.id===id&&s.kind==='menu');if(!screen)return;
    this.walk=undefined;
    const dialog=byId('pause');menu=renderScreen(ui,screen,a=>this.uiAction(a));menu.update(this.uiData());dialog.replaceChildren(menu.root);
    if(!dialog.open)dialog.showModal();
    dialog.querySelector('button')?.focus();
  }
  uiAction(action:ButtonAction){
    const dialog=byId('pause');
    if(action.kind==='screen'){this.openMenu(action.target);return;}
    dialog.close();
    if(action.kind==='event')void this.runEvent(action.target);
    else if(action.kind!=='resume')document.getElementById(action.kind)!.click();
  }
  press(action:string){
    if(!this.session)return;
    const pause=byId('pause');
    if(pause.open){if(action==='cancel'||ui.screens.some(s=>s.openWith===action))pause.close();else dialogInput(pause,action);return;}
    if(dialogInput(byId('dialogue'),action))return;
    if(action==='cancel'){this.walk=undefined;if(this.runner.active)this.runner.cancel();return;}
    if(this.blocked())return;
    const opens=ui.screens.find(s=>s.kind==='menu'&&s.openWith===action);
    if(opens){this.openMenu(opens.id);return;}
    if((directions as string[]).includes(action)){this.walk=undefined;this.held=action as Direction;this.step(this.held);this.nextStep=this.time.now+220;return;}
    if(action==='interact'){this.walk=undefined;this.use();return;}
    const custom=controls.actions.find(a=>a.id===action);
    if(custom?.eventId&&(custom.when??'press')==='press')void this.runEvent(custom.eventId);
    if(custom?.when==='hold')this.holds.set(action,this.time.now+600);
  }
  release(action:string){
    this.holds.delete(action);
    if(action===this.held)this.held=undefined;
    const custom=controls.actions.find(a=>a.id===action);
    if(custom?.eventId&&custom.when==='release'&&this.session&&!this.blocked())void this.runEvent(custom.eventId);
  }
  update(now:number){
    if(!this.session)return;
    this.drawUi();
    if(this.blocked())return;
    for(const [id,at] of this.holds)if(now>=at){this.holds.delete(id);const e=controls.actions.find(a=>a.id===id)?.eventId;if(e)void this.runEvent(e);}
    if(now<this.nextStep)return;
    this.nextStep=now+(input.isDown('run')?90:170);
    const held=(this.held&&input.isDown(this.held))?this.held:directions.find(d=>input.isDown(d));
    if(held){this.step(held);return;}
    const walk=this.walk;if(!walk)return;
    const at=this.session.position,next=walk.path[0];
    if(!next){this.walk=undefined;if(walk.face){this.session.facing=walk.face;this.use();}return;}
    this.step(next.x>at.x?'right':next.x<at.x?'left':next.y>at.y?'down':'up');
    const to=this.session.position;
    if(to.x===next.x&&to.y===next.y){walk.path.shift();walk.stuck=0;}
    else if(++walk.stuck>2)this.walk=undefined;
  }
  private step(direction:Direction){void this.handle(()=>this.session.move(direction));}
  private use(){
    const result=this.session.interact();
    if(result.kind==='event')void this.runEvent(result.eventId);else say(result.kind==='order'?result.label+'…':result.reason);
  }
  private async light(color:string){
    if(this.game.renderer.type===Phaser.WEBGL){this.ambient=color;await this.effects.ambient(color);return;}
    if(color===this.ambient)return;this.ambient=color;
    this.shade?.destroy();this.shade=undefined;
    if(color.toLowerCase()==='#ffffff'&&!this.session.map.light?.points.length)return;
    const key='shade';if(this.textures.exists(key))this.textures.remove(key);
    this.textures.addCanvas(key,lightMap(this.session.map,color));
    this.shade=this.add.image(0,0,key).setOrigin(0).setDisplaySize(this.session.map.width*this.session.map.tileSize,this.session.map.height*this.session.map.tileSize).setDepth(LIGHT).setBlendMode(Phaser.BlendModes.MULTIPLY);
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
      if(e.type==='map.entered'){this.walk=undefined;this.switching=true;await this.visuals.fade('out',220,'#000000');this.scene.restart({session:this.session,runner:this.runner,fadeIn:220});return;}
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
    const prior=this.cameraControl.snapshot(),light=this.ambient||'#ffffff';let transition=0;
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
      applyEffect:async(effect,signal)=>{
        if(effect.action!=='scene.transition')return this.effects.apply(effect,signal);
        if(![doc.project.scene,...doc.project.maps??[]].some(m=>m.id===effect.sceneId&&m.id!==this.session.mapId))throw Error('Mapa de destino inválido: '+effect.sceneId);
        const ms=Math.round(effect.durationMs/2);await this.visuals.fade('out',ms,'#000000',signal);
        this.session.travelTo(effect.sceneId);transition=ms;
      },
      burstParticles:(e,n,c,signal)=>{const p=at(e);return this.visuals.burst(p.x,p.y,n,c,signal);},
      finish:outcome=>{if(outcome!=='completed'){this.visuals.resetTransient();this.cameraControl.restore(prior);if(this.effects.stats.hour===undefined)void this.light(light).catch(say);}}
    };
    const ids=[...new Set([map,doc.project.scene,...doc.project.maps??[]].flatMap(m=>m.entities.map(e=>e.id)))];
    try{await this.runner.run(recipe,port,ids,doc.recipes.filter(r=>r!==recipe));}
    catch(e){say(e instanceof EventCancelled?'Evento cancelado.':e);}
    if(transition){this.switching=true;this.scene.restart({session:this.session,runner:this.runner,fadeIn:transition});}
  }
}
const scene=new Play('play');
const map=doc.project.scene;
new Phaser.Game({type:Phaser.AUTO,parent:'game',width:Math.min(map.width*map.tileSize,800),height:Math.min(map.height*map.tileSize,560),backgroundColor:'#17142b',scene,pixelArt:true});
const input=new Input(controls,{press:a=>scene.press(a),release:a=>scene.release(a),mouse:document.getElementById('game')!});
if(matchMedia('(pointer:coarse)').matches||new URLSearchParams(location.search).has('touch'))touchPad(document.body,controls,input);
const busy=()=>scene.scene.isActive()&&!byId('dialogue').open;
document.getElementById('save')!.onclick=()=>{try{localStorage.setItem(SAVE,JSON.stringify((scene as unknown as {session:Game}).session.save()));say('Partida salva.');}catch(e){say(e);}};
document.getElementById('load')!.onclick=()=>{if(!busy())return;try{const raw=localStorage.getItem(SAVE);if(!raw)throw Error('Nenhum save.');const saved=JSON.parse(raw) as GameSave;new Game(doc.project,doc.rules,saved);byId('pause').close();scene.scene.restart({saved});say('Partida carregada.');}catch(e){say(e);}};
document.getElementById('restart')!.onclick=()=>{if(busy()){byId('pause').close();scene.scene.restart({});}};
