/** Plays the project open in the Studio with Phaser. Rules live in core/game.ts. */
import {findRecipe} from '../core/builtin-effects.ts';
import {stashRunLog,downloadRunLog,runLogKey} from './run-log-export.ts';
import {coverCrop} from '../core/cover.ts';
import Phaser from 'phaser';
import {Game,TICK_MS} from '../core/game.ts';
import type {Direction,GameEvent,GameSave} from '../core/game.ts';
import {controlsOf} from '../core/input.ts';
import {uiOf,speakerOf,iconOf} from '../core/ui.ts';
import {renderScreen,applyTheme} from './ui.ts';
import {drawGround} from './pack-ground.ts';
import {setTideHour,tideStepAtHour,tideAtHour,isWaterRef,waterline} from '../core/wet-sand.ts';
import type {ButtonAction,UiData} from './ui.ts';
import './ui.css';
import {loadCharacters,createCharacter} from './characters.ts';
import type {CharacterSprite} from './characters.ts';
import type {Facing} from '../core/characters.ts';
import type {Point} from '../core/model.ts';
import {mobileEnabled} from '../core/model.ts';
import {Input,dialogInput,touchPad} from './input.ts';
import {parseRef} from '../core/tileset.ts';
import {isTagged,taggedAt} from '../core/tags.ts';
import {propDrawBounds} from '../core/tileset-pack.ts';
import {EventCancelled,EventRunner} from '../core/events.ts';
import type {EventPort} from '../core/events.ts';
import {history} from '../studio/store.ts';
import {lightMap,tileColor} from '../studio/canvas.ts';
import {DialogueView} from './dialogue.ts';
import {toaster} from './toast.ts';
import {messagesOf} from '../core/ui.ts';
import type {ToastStyle} from '../core/events.ts';
import {Effects} from './effects.ts';
import {sceneOccluders} from '../core/lighting.ts';
import type {Visuals} from './visuals.ts';
import {transitionScene} from './scene-transition.ts';
import {assetUrl,listLibrary} from './library-client.ts';
import type {AudioEntry} from '../core/library.ts';
import {LAYER} from './layers.ts';
import {buses} from '../core/effects.ts';
import {loadAudioPrefs,saveAudioPrefs} from '../core/audio-prefs.ts';
import {iconNode} from './icon-resolver.ts';
import {displayOf,uiScale} from '../core/display.ts';
import {loadingScreen} from './loading.ts';
import {characterIds} from '../core/model.ts';
import {CameraController} from './camera.ts';
import {cancellable} from './cancellable.ts';
import {OcclusionFade} from '../core/occlusion-fade.ts';
const screen=displayOf(new URLSearchParams(location.search).get('res')??((history.current.project.settings?.resolution.width??0)>=3840?'4k':'1080p'));
import {movementPort} from '../core/event-movement.ts';
import {worldPort,emotes,animationPose,actorSpriteMotion} from '../core/event-world.ts';
import type {ActorAnimation} from '../core/event-world.ts';
import {Parallels} from '../core/parallel.ts';
import type {ParallelPage} from '../core/parallel.ts';
import {screenEffects} from './extensions.ts';
import {runtimeWiring} from './module-wiring.ts';
const doc=history.current,SAVE='freedom:game:v1:'+doc.project.id;
/** Módulos ligados no projeto: o que está desligado não é criado nem alimentado. */
const wiring=runtimeWiring(doc.modules);
const say=(text:unknown,style:ToastStyle=text instanceof Error?'error':'info')=>toasts.show(text instanceof Error?text.message:String(text),style);
document.getElementById('game-title')!.textContent=doc.project.title;
const dialogue=new DialogueView(),controls=controlsOf(doc.project);
const loading=loadingScreen(document.getElementById('loading')!);
const byId=(id:string)=>document.getElementById(id) as HTMLDialogElement;
const directions:Direction[]=['up','left','down','right'];
const ui=uiOf(doc.project);
const huds=ui.screens.filter(s=>s.kind==='hud').map(s=>renderScreen(ui,s,a=>scene.uiAction(a)));
document.getElementById('hud')!.append(...huds.map(h=>h.root));
let menu:ReturnType<typeof renderScreen>|undefined;
applyTheme(byId('dialogue'),ui.theme);
const messages=messagesOf(ui),toasts=toaster(document.getElementById('hud')!);
applyTheme(toasts.root,ui.theme);toasts.configure(messages);
type Actor={body:Phaser.GameObjects.Container;label:Phaser.GameObjects.Text;name:Phaser.GameObjects.Text;bar:Phaser.GameObjects.Rectangle;art:Phaser.GameObjects.Sprite;home:{y:number;sx:number;sy:number};look?:CharacterSprite;x:number;y:number;facing:Facing;until:number};
const packKey=(pack:string,image:string)=>'pack:'+pack+':'+image;
const OVER=LAYER.over,LINK_FADE=450;
let cues:AudioEntry[]=[];
/** Placeholder art as real textures, so lights, materials and masks behave like with sprites. */
function placeholder(scene:Phaser.Scene,key:string,size:number,fill:string,stroke:string,round:boolean){
  if(scene.textures.exists(key))return key;
  const texture=scene.textures.createCanvas(key,size,size)!,g=texture.context;
  g.fillStyle=fill;g.strokeStyle=stroke;g.lineWidth=2;g.beginPath();
  if(round)g.arc(size/2,size/2,size/2-1,0,Math.PI*2);else g.rect(1,1,size-2,size-2);
  g.fill();g.stroke();texture.refresh();return key;
}
const overlays=screenEffects(()=>document.getElementById('game')!.querySelector('canvas')!);
const cutscene=(on:boolean)=>{overlays.cutscene(on);document.getElementById('hud')!.style.visibility=on?'hidden':'';};
class Play extends Phaser.Scene{
  session!:Game;private runner=new EventRunner();private saved?:GameSave;
  private chosen?:{id:string;menu:Phaser.GameObjects.Container};
  private actors=new Map<string,Actor>();private props:{image:Phaser.GameObjects.Image[];x:number;y:number;w:number;line:number;key:string;target:number}[]=[];
  /** Transparência suave de quem esconde alguém: o alvo muda no refresh, o alpha anda no update. */
  private fade=new OcclusionFade();
  private shade?:Phaser.GameObjects.Image;private cameraControl!:CameraController;private effects!:Effects;private visuals!:Visuals;private ambient='';private switching=false;
  private fruitSprites=new Map<string,Phaser.GameObjects.Image>();private ants?:Phaser.GameObjects.Graphics;private goldGlow?:Phaser.GameObjects.Graphics;
  private lastAntSync=-Infinity;private cachedAntTrails:ReturnType<Game['antTrails']> = [];
  private art=new Map<string,Phaser.GameObjects.GameObject[]>();private startup=false;private fresh=false;
  constructor(key:string){super(key);}
  private walk?:{path:Point[];face?:Direction;stuck:number};private holds=new Map<string,number>();
  private items?:Record<string,number>;
  private poses=new Map<string,{name:ActorAnimation;start:number;ms:number}>();private objectIds:string[]=[];private tagged=new Set<string>();private saveRequested=false;
  private parallels?:Parallels;private moved=new Set<string>();private booting=false;
  init(data:{saved?:GameSave;session?:Game;runner?:EventRunner}){this.fresh=!data.session;this.switching=false;this.startup=false;this.art=new Map();this.fruitSprites=new Map();this.ants=undefined;this.goldGlow=undefined;this.lastAntSync=-Infinity;this.cachedAntTrails=[];this.saved=data.saved;this.session=data.session!;this.runner=data.runner??new EventRunner(data.saved?.events);this.moved.clear();this.booting=false;this.actors=new Map();this.props=[];this.fade=new OcclusionFade();this.ambient='';this.shade=undefined;this.walk=undefined;this.holds.clear();this.items=undefined;this.poses.clear();this.objectIds=[];this.saveRequested=false;}
  preload(){
    this.load.on('progress',(value:number)=>loading.step('Carregando imagens e sons…',.1+value*.7));
    this.load.on('loaderror',(file:{key:string})=>say('Não foi possível carregar: '+file.key,'error'));
    for(const t of doc.project.tilesets??[])if(!this.textures.exists(t.id))this.load.spritesheet(t.id,t.image,{frameWidth:t.tileSize,frameHeight:t.tileSize});
    loadCharacters(this,doc.project.characters??[]);
    for(const pack of doc.project.packs??[])for(const i of pack.images)if(!this.textures.exists(packKey(pack.id,i.id)))this.load.image(packKey(pack.id,i.id),i.src);
    for(const pack of doc.project.packs??[])for(const def of pack.props)if(def.fruit)for(const stage of ['green','ripe'] as const){
      const key=packKey(pack.id,def.id+':fruit:'+stage);
      if(!this.textures.exists(key))this.load.image(key,def.fruit[stage]);
    }
    for(const m of [doc.project.scene,...doc.project.maps??[]])if(m.background&&!this.textures.exists('bg:'+m.id))this.load.image('bg:'+m.id,m.background);
    for(const c of cues)if(!this.cache.audio.exists(c.id))this.load.audio(c.id,assetUrl(doc.project.id,'audio',c.file));
  }
  /** Screen position just above a character's head, for speech balloons. */
  private head(entityId:string){
    const a=this.actors.get(entityId);if(!a)return;
    const cam=this.cameras.main,canvas=this.game.canvas.getBoundingClientRect(),k=canvas.width/this.scale.width,t=this.session.map.tileSize;
    const top=a.look?a.look.height:t*.6;
    const screenY=(y:number)=>canvas.top+(y-cam.worldView.y)*cam.zoom*k;
    // A balloon that has to open downwards also clears whoever stands just under the speaker.
    const under=[...this.actors.values()].filter(o=>Math.abs(o.body.x-a.body.x)<t*2&&o.body.y>=a.body.y&&o.body.y-a.body.y<t*2.5);
    return {x:canvas.left+(a.body.x-cam.worldView.x)*cam.zoom*k,y:screenY(a.body.y-top),below:screenY(Math.max(...under.map(o=>o.body.y))+t*.75)};
  }
  /** Tileset packs: the painted floor, flat decorations and standing objects. */
  private drawPacks(map:Game['map'],lit:<T extends Phaser.GameObjects.GameObject>(o:T)=>T){
    const packs=new Map((doc.project.packs??[]).map(p=>[p.id,p]));if(!packs.size)return;
    const t=map.tileSize,w=map.width*t,h=map.height*t;
    const tides:{rect:Phaser.GameObjects.Rectangle;foam:Phaser.GameObjects.Rectangle;left:number;top:number;w:number;h:number;t:number}[]=[];
    if(map.materials?.some(Boolean)||map.overlays?.some(Boolean)||map.paths?.length){
      const key='ground:'+map.id,scale=Math.min(1,4096/w,4096/h);
      if(this.textures.exists(key))this.textures.remove(key);
      const texture=this.textures.createCanvas(key,Math.ceil(w*scale),Math.ceil(h*scale))!,g=texture.context;
      const sources=new Map([...packs.values()].flatMap(p=>p.images.map(i=>[i.src,this.textures.get(packKey(p.id,i.id)).getSourceImage() as CanvasImageSource] as const)));
      const draw=()=>{setTideHour(this.session.hour);g.setTransform(scale,0,0,scale,0,0);g.imageSmoothingEnabled=false;g.clearRect(0,0,w,h);drawGround(g,doc.project,map,src=>sources.get(src),this.time.now);texture.refresh();};
      draw();lit(this.add.image(0,0,key).setOrigin(0).setDisplaySize(w,h).setDepth(-9.5));
      const fps=Math.max(0,...[...packs.values()].flatMap(p=>p.materials.filter(m=>m.frames>1).map(m=>m.fps)));
      if(fps)this.time.addEvent({delay:1000/fps,loop:true,callback:draw});
      // Tide follows the game clock: repaint the coast only when its step changes.
      if(doc.project.settings?.shoreArt){let tideShown=tideStepAtHour(this.session.hour);this.time.addEvent({delay:1000,loop:true,callback:()=>{const s=tideStepAtHour(this.session.hour);if(s!==tideShown){tideShown=s;draw();}}});}
    }
    for(const p of map.packProps??[]){
      const pack=packs.get(p.pack),def=pack?.props.find(d=>d.id===p.prop);if(!pack||!def)continue;
      const key=packKey(pack.id,def.image),texture=this.textures.get(key),ts=pack.tileSize;
      const frames=Array.from({length:def.frames},(_,f)=>{const name=def.id+':'+f;if(!texture.has(name))texture.add(name,0,(def.x+f*def.w)*ts,def.y*ts,def.w*ts,def.h*ts);return name;});
      /* Hanging art (a hive, dy set) draws in front of every canopy: OVER+4, above over-trees. */
      const {left,top,bottom,w:dw,h:dh}=propDrawBounds(def,p.x+(p.dx??0),p.y+(p.dy??0)),line=bottom*t,depth=def.ground?-8.5:p.dy!==undefined?OVER+4:def.over?OVER+3:line;
      const image=lit(this.add.image(left*t,top*t,key,frames[0]).setOrigin(0).setDisplaySize(dw*t,dh*t).setDepth(depth));
      // A prop standing in the sea that does not float or walk (the wreck) is sunk: water veils its
      // lower part, and the waterline rises a little when the tide goes up.
      if(isWaterRef(map.materials?.[p.y*map.width+p.x])&&!def.float&&!def.walk&&!def.solid){
        const hgt=dh*t*waterline(tideAtHour(this.session.hour)),y=(top+dh)*t-hgt;
        const veil=this.add.rectangle(left*t,y,dw*t,hgt,0x225a88,.72).setOrigin(0,0).setDepth(depth+.002);
        const foam=this.add.rectangle(left*t,y,dw*t,Math.max(1,t*.05),0xeef9ff,.85).setOrigin(0,0).setDepth(depth+.003);
        tides.push({rect:veil,foam,left,top,w:dw,h:dh,t});
      }
      if(def.frames>1&&def.fps>0){let f=0;this.time.addEvent({delay:1000/def.fps,loop:true,callback:()=>{f=(f+1)%frames.length;image.setFrame(frames[f]).setDisplaySize(dw*t,dh*t);}});}
      // Tall standing objects behave like stamps: a character can walk behind them.
      this.art.set(p.id,[image]);
      if(def.category==='construcao')this.props.push({image:[image],x:left,y:top,w:def.w,line,key:'c:'+map.id+':'+p.id,target:1});
    }
    // Sunk props: raise the waterline whenever the tide step changes.
    if(tides.length){
      let shown=tideStepAtHour(this.session.hour);
      this.time.addEvent({delay:1000,loop:true,callback:()=>{
        const s=tideStepAtHour(this.session.hour);if(s===shown)return;shown=s;
        const lvl=waterline(tideAtHour(this.session.hour));
        for(const q of tides){const hgt=q.h*q.t*lvl,y=(q.top+q.h)*q.t-hgt;q.rect.setPosition(q.left*q.t,y).setDisplaySize(q.w*q.t,hgt);q.foam.setPosition(q.left*q.t,y);}
      }});
    }
  }
  create(){
    loading.step('Montando o mapa…',.85);
    dialogue.configure({messages,speaker:(entityId,name,expression)=>speakerOf(doc.project,entityId,name,expression),icon:id=>iconOf(doc.project,id),
      anchor:(entityId,speaker)=>this.head(entityId??this.session.characters().find(c=>c.name===speaker)?.id??'')});
    try{this.session??=new Game(doc.project,doc.rules,this.saved);}catch(e){say(e);loading.fail(e);return;}
    this.session.variables=()=>this.runner.read();
    this.parallels=new Parallels(this.runner,(page,runner)=>this.runParallel(page,runner),say);
    this.events.once('shutdown',()=>{this.parallels?.stop();overlays.clear();cutscene(false);});
    const map=this.session.map,t=map.tileSize,sets=new Map((doc.project.tilesets??[]).map(s=>[s.id,s]));
    const hex=(c:string)=>Phaser.Display.Color.HexStringToColor(c).color;
    this.effects=new Effects(this,{entityPosition:id=>this.actors.get(id)?.body,occluders:sceneOccluders(map),
      targets:id=>{const actor=this.actors.get(id);return actor?[actor.art]:this.art.get(id)??[];},
      syncClock:(enabled,hour,length)=>{this.session.setClock(enabled,hour,length,this.startup);return this.session.clock!.hour;},
      wiring});this.visuals=this.effects.visuals;
    if(this.fresh)this.effects.clearClock();
    // Opaque background: during a crossfade the incoming map must fully cover the outgoing one.
    this.cameras.main.setBackgroundColor('#17142b');
    const lit=<T extends Phaser.GameObjects.GameObject>(o:T)=>this.effects.lightable(o);
    // Shared Phaser overlay for moving ant trails and the rare fruit halo.
    this.ants=this.add.graphics().setDepth(-3);
    this.goldGlow=this.add.graphics().setDepth(500000);
    const image=(tileset:string,index:number,x:number,y:number,depth:number)=>lit(this.add.image(x*t,y*t,tileset,index).setOrigin(0).setDisplaySize(t,t).setDepth(depth));
    // Behind the floor: holes are black, or show the map's background image.
    lit(this.add.rectangle(0,0,map.width*t,map.height*t,0).setOrigin(0).setDepth(-12));
    if(map.background&&this.textures.exists('bg:'+map.id)){
      const source=this.textures.get('bg:'+map.id).getSourceImage(),c=coverCrop(source.width,source.height,map.width*t,map.height*t),zoom=map.width*t/c.w;
      lit(this.add.image(-c.x*zoom,-c.y*zoom,'bg:'+map.id).setOrigin(0).setScale(zoom).setCrop(c.x,c.y,c.w,c.h).setDepth(-11));
    }
    [map.tiles,map.details,map.above].forEach((layer,order)=>layer?.forEach((ref,i)=>{
      if(!ref)return;
      const first=this.children.length;
      const x=i%map.width,y=Math.floor(i/map.width),r=parseRef(ref);
      const depth=order===2||(r&&sets.get(r.tileset)?.tiles[String(r.index)]?.over)?OVER+order:order-10;
      if(r&&sets.has(r.tileset))image(r.tileset,r.index,x,y,depth);
      else lit(this.add.rectangle(x*t,y*t,t,t,hex(tileColor(ref))).setOrigin(0).setDepth(depth));
      // A tagged tile can be taken from the map, so its picture has to be found again.
      if(order&&r&&sets.get(r.tileset)?.tiles[String(r.index)]?.tags?.length)this.art.set('tag-t-'+(order===1?'details':'above')+'-'+i,[this.children.list[first] as Phaser.GameObjects.Image]);
    }));
    this.drawPacks(map,lit);
    // Y-sort: stamps and characters are ordered by the pixel row of their base.
    for(const p of map.props??[]){
      const set=sets.get(p.tileset);if(!set)continue;
      const line=(p.y+p.base)*t,parts:Phaser.GameObjects.Image[]=[];
      for(let dy=0;dy<p.h;dy++)for(let dx=0;dx<p.w;dx++)parts.push(image(p.tileset,p.index+dy*set.columns+dx,p.x+dx,p.y+dy,line));
      this.props.push({image:parts,x:p.x,y:p.y,w:p.w,line,key:'s:'+map.id+':'+p.id,target:1});this.art.set(p.id,parts);
    }
    this.drawObjects();
    this.cameraControl=new CameraController(this,map.width*t,map.height*t,screen.zoom);
    // Maps smaller than the screen stay centred instead of sticking to the top-left corner.
    const vw=this.scale.width/screen.zoom,vh=this.scale.height/screen.zoom,mw=map.width*t,mh=map.height*t;
    this.cameras.main.setBounds(Math.min(0,(mw-vw)/2),Math.min(0,(mh-vh)/2),Math.max(mw,vw),Math.max(mh,vh));
    const clock=this.session.clock;
    if(clock&&this.game.renderer.type===Phaser.WEBGL)this.effects.showHour(clock.hour);
    if(this.effects.stats.hour===undefined&&((map.light?.ambient??'#ffffff')!=='#ffffff'||map.light?.points.length))void this.light(map.light?.ambient??'#ffffff').catch(say);
    this.refresh();
    this.home();
    this.chosen=undefined;
    this.input.on('pointerdown',(pointer:Phaser.Input.Pointer,over:unknown[])=>{
      if(!pointer.leftButtonDown()||this.blocked()||over.length)return;
      const who=this.characterAt(pointer.worldX,pointer.worldY);
      if(who){this.walk=undefined;this.choose(who);return;}
      const chosen=this.chosen?.id;this.dismiss();
      const cell={x:Math.floor(pointer.worldX/t),y:Math.floor(pointer.worldY/t)};
      // Without a controlled character, the one picked walks to where you click.
      if(this.session.observer){if(chosen){try{
        const art=taggedAt(doc.project,this.session.map,cell),object=this.session.map.objects?.find(o=>o.id===art);
        const action=object&&this.session.rules.objectTypes.find(k=>k.id===object.type)?.interactions[0];
        if(object&&action){this.session.sim.order({kind:'interact',agentId:chosen,objectId:object.id,interaction:action.id,priority:100});say(action.label+'…');}else this.session.direct(chosen,cell);
      }catch(e){say(e);}}return;}
      if(!controls.clickToMove)return;
      const route=this.session.route(cell);
      if(route)this.walk={...route,stuck:0};
    });
    const start=async()=>{if(this.game.renderer.type===Phaser.WEBGL){for(const [i,l] of (map.light?.points??[]).slice(0,8).entries())await this.effects.apply({action:'lighting.point',lightId:'map-light-'+i,x:(l.x+.5)*t,y:(l.y+.5)*t,radius:l.radius*t,color:l.color,intensity:1});}this.booting=false;if(map.startEffectsId)await this.runEvent(map.startEffectsId,undefined,true);};
    this.booting=true;const failed=(e:unknown)=>{this.booting=false;say(e);};
    if(this.sys.isTransitioning()){this.switching=true;this.events.once(Phaser.Scenes.Events.TRANSITION_COMPLETE,()=>{this.switching=false;void start().catch(failed);});}
    else{
      loading.step('Preparando luzes e efeitos…',.92);
      // Reveal when the startup recipe ends, or earlier if it waits for the player; then let it draw.
      const reveal=()=>requestAnimationFrame(()=>requestAnimationFrame(()=>loading.finish()));
      if(!loading.done){
        const timer=setInterval(()=>{if(loading.done||byId('dialogue').open){clearInterval(timer);reveal();}},100);
        setTimeout(()=>{clearInterval(timer);reveal();},2500);
        void start().catch(failed).finally(()=>{clearInterval(timer);reveal();});
      }else void start().catch(failed);
    }
    scene=this;
    this.time.addEvent({delay:TICK_MS,loop:true,callback:()=>{if(this.blocked())return;void this.handle(()=>this.session.tick()).then(()=>{if(!this.switching)this.sweepTagged();const c=this.session.clock;if(c&&!this.switching&&this.game.renderer.type===Phaser.WEBGL)this.effects.showHour(c.hour);});}});
  }
  get moving(){return this.switching;}
  private blocked(){return !loading.done||this.booting||this.switching||this.runner.active||!!document.querySelector('dialog[open]');}
  private uiData():UiData{
    const id=this.session.playerId,agent=this.session.sim.state().agents[id];
    return {name:this.session.characters().find(c=>c.id===id)?.name??'',map:this.session.mapId,title:doc.project.title,
      attributes:doc.rules.attributes.map(a=>({id:a.id,value:agent?.attributes[a.id]??a.initial,max:a.max})),inventory:agent?.inventory??{}};
  }
  private drawUi(){const data=this.uiData();
    // Whatever enters the bag is announced on top of the screen.
    if(this.items)for(const [item,n] of Object.entries(data.inventory))if(n>(this.items[item]??0))say(`+${n-(this.items[item]??0)} ${item}`,'success');
    this.items={...data.inventory};for(const h of huds)h.update(data);menu?.update(data);}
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
  /** Snapshot for automated smoke tests. */
  inspect(){if(!this.session||!this.effects)return null;return {scene:this.scene.key,map:this.session.mapId,ready:loading.done,moving:this.switching,x:this.session.position.x,y:this.session.position.y,clock:this.session.clock,effects:this.effects.stats,
    sprites:[...this.actors].filter(([,a])=>a.look).map(([id,a])=>({id,animation:a.art.anims.currentAnim?.key,normal:!!a.art.texture.dataSource.length}))};}
  setVolume(bus:'master'|'music'|'ambience'|'sfx'|'voice',value:number){this.effects?.setPlayerVolume(bus,value);}
  press(action:string){
    if(!this.session)return;
    const pause=byId('pause');
    if(pause.open){if(action==='cancel'||ui.screens.some(s=>s.openWith===action))pause.close();else dialogInput(pause,action);return;}
    if(dialogInput(byId('dialogue'),action))return;
    // On a yes/no popup, cancelling means "no" instead of aborting the event.
    const no=byId('dialogue').open?byId('dialogue').querySelector<HTMLButtonElement>('[data-cancel]'):null;
    if(action==='cancel'&&no){no.click();return;}
    if(action==='cancel'){
      if(this.runner.active){this.runner.cancel();return;}
      if(this.walk){this.walk=undefined;return;}
      // With nothing to cancel, Esc opens the pause menu.
      const first=ui.screens.find(s=>s.kind==='menu'&&s.openWith==='menu');
      if(first&&!this.blocked())this.openMenu(first.id);
      return;
    }
    if(this.blocked())return;
    const opens=ui.screens.find(s=>s.kind==='menu'&&s.openWith===action);
    if(opens){this.openMenu(opens.id);return;}
    if((directions as string[]).includes(action)){this.walk=undefined;this.step(action as Direction);return;}
    if(action==='interact'){if(!this.session.observer){this.walk=undefined;this.use();}return;}
    const custom=controls.actions.find(a=>a.id===action);
    if(custom?.eventId&&(custom.when??'press')==='press')void this.runEvent(custom.eventId);
    if(custom?.when==='hold')this.holds.set(action,this.time.now+600);
  }
  release(action:string){
    this.holds.delete(action);
    const custom=controls.actions.find(a=>a.id===action);
    if(custom?.eventId&&custom.when==='release'&&this.session&&!this.blocked())void this.runEvent(custom.eventId);
  }
  update(now:number){
    if(!this.session)return;
    /* O alpha anda a cada quadro rumo ao alvo do último refresh: entrar e
       sair de trás de uma árvore ou construção é um esmaecer, não um salto. */
    for(const p of this.props){
      const alpha=this.fade.alpha(p.key,p.target,now);
      for(const i of p.image)if(i.alpha!==alpha)i.setAlpha(alpha);
    }
    this.drawUi();
    if(!this.blocked())this.move(now,this.game.loop.delta/1000);
    this.animate(now);
    this.drawAntTrails(now);
    // Parallel pages keep going during dialogues, but stop behind menus and between maps.
    if(!this.switching&&!byId('pause').open)this.parallels?.sync(this.session.parallelPages(),now);
    if(this.blocked())return;
    const due=this.session.poll();
    if(due.length){this.walk=undefined;void this.handle(()=>due);return;}
    for(const [id,at] of this.holds)if(now>=at){this.holds.delete(id);const e=controls.actions.find(a=>a.id===id)?.eventId;if(e)void this.runEvent(e);}
  }
  private step(direction:Direction){this.session.facing=direction;}
  /** The camera follows the avatar; in a simulation it stays on the middle of the map. */
  private home(){
    if(!this.session.observer){this.cameraControl.follow(this.actors.get(this.session.playerId)!.body,1,.2);return;}
    const m=this.session.map;this.cameraControl.follow({x:m.width*m.tileSize/2,y:m.height*m.tileSize/2},1,1);
  }
  private characterAt(x:number,y:number){
    const t=this.session.map.tileSize;
    return [...this.actors].filter(([id,a])=>(this.session.observer||id!==this.session.playerId)&&a.body.visible&&Math.abs(x-a.body.x)<t*.45&&y>a.body.y-(a.look?.height??t*.6)&&y<a.body.y+t*.15)
      .sort((a,b)=>b[1].body.y-a[1].body.y)[0]?.[0];
  }
  private dismiss(){this.chosen?.menu.destroy();this.chosen=undefined;this.session.closeCard();this.refresh();}
  /** Picking a character opens two small buttons over its head and lets
   * it carry on with its routine; only talking holds it still. */
  private choose(id:string){
    this.dismiss();this.session.select(id);this.refresh();
    const t=this.session.map.tileSize,style={fontSize:'7px',color:'#ffc94d',resolution:screen.zoom*2};
    const info=this.add.text(0,-t*.34,'',{...style,color:'#ffffff',backgroundColor:'#211d3a',padding:{x:3,y:2}}).setOrigin(.5).setVisible(false);
    const button=(x:number,text:string,act:()=>void)=>{
      const dot=this.add.circle(x,0,t*.14,0x211d3a).setStrokeStyle(1,0xffc94d).setInteractive({useHandCursor:true});
      dot.on('pointerdown',()=>{if(!this.blocked())act();});
      return [dot,this.add.text(x,0,text,style).setOrigin(.5)];
    };
    const show=(text:string)=>info.setText(text).setVisible(true);
    const menu=this.add.container(0,0,[info,
      ...button(-t*.18,'i',()=>{if(info.visible)info.setVisible(false);else show((this.session.characters().find(c=>c.id===id)?.name??id)+' · '+this.session.activityOf(id));}),
      ...button(t*.18,'…',()=>{const talk=this.session.talkTo(id);if(talk){this.session.talked(id);void this.talkWith(id,talk.eventId,talk.owner);}else show('Sem diálogo.');})]).setDepth(1e6);
    this.chosen={id,menu};
  }
  /** Keys, stick and click-to-walk all become a direction for the free movement of the core. */
  private move(now:number,seconds:number){
    let vx=(input.isDown('right')?1:0)-(input.isDown('left')?1:0),vy=(input.isDown('down')?1:0)-(input.isDown('up')?1:0);
    const at=this.session.precise,walk=this.walk;
    if(vx||vy)this.walk=undefined;
    else if(walk){
      while(walk.path[0]&&Math.hypot(walk.path[0].x-at.x,walk.path[0].y-at.y)<.12)walk.path.shift();
      const next=walk.path[0];
      if(!next){this.walk=undefined;if(walk.face){this.session.facing=walk.face;this.use();}return;}
      vx=next.x-at.x;vy=next.y-at.y;
    }else return;
    let result:{moved:boolean;events:GameEvent[]};
    try{result=this.session.walk(vx,vy,seconds,input.isDown('run'));}catch(e){say(e);return;}
    if(walk&&this.walk===walk){if(result.moved)walk.stuck=0;else if(++walk.stuck>20)this.walk=undefined;}
    if(!result.moved)return;
    const me=this.actors.get(this.session.playerId);
    if(me)me.until=now+120;
    void this.handle(()=>result.events);
  }
  private animate(now:number){
    const t=this.session.map.tileSize,actions=new Map(this.session.characters().map(c=>[c.id,c.actionMotion]));
    for(const [id,a] of this.actors){
      if(id===this.session.playerId&&!this.session.observer&&!this.runner.active){
        a.facing=this.session.facing;
        const at=this.session.precise;a.body.setPosition((at.x+.5)*t,(at.y+.5)*t);
      }
      const acting=this.poses.get(id);
      const motion=actorSpriteMotion(acting?.name)??actions.get(id),moving=now<a.until||acting?.name==='march';
      a.look?.show(moving?(motion==='tired'?'tired':'walk'):(motion==='tired'?'sad':motion??'idle'),a.facing);
      if(acting){
        const pose=animationPose(acting.name,Math.min(1,(now-acting.start)/Math.max(1,acting.ms)));
        a.art.setPosition(pose.dx*t,a.home.y+pose.dy*t).setAngle(pose.angle).setScale(a.home.sx*pose.scale,a.home.sy*pose.scale);
      }
      a.body.setDepth(a.body.y);
    }
    if(this.chosen){
      const a=this.actors.get(this.chosen.id);
      if(a)this.chosen.menu.setPosition(a.body.x,a.body.y-(a.look?.height??t*.6)-t*.1);else this.dismiss();
    }
  }
  private use(){
    const result=this.session.interact();
    // Whoever is spoken to turns to the player.
    if(result.kind==='event'&&this.session.characters().some(c=>c.id===result.owner)){this.session.face(result.owner,'player');this.refresh();}
    if(result.kind==='event')void(result.owner&&this.session.talkTo(result.owner)?this.talkWith(result.owner,result.eventId,result.owner):this.runEvent(result.eventId,result.owner));else say(result.kind==='order'?result.label+'…':result.reason);
  }
  private async light(color:string){
    if(this.game.renderer.type===Phaser.WEBGL){this.ambient=color;await this.effects.ambient(color);return;}
    if(color===this.ambient)return;this.ambient=color;
    this.shade?.destroy();this.shade=undefined;
    if(color.toLowerCase()==='#ffffff'&&!this.session.map.light?.points.length)return;
    const key='shade';if(this.textures.exists(key))this.textures.remove(key);
    this.textures.addCanvas(key,lightMap(this.session.map,color));
    this.shade=this.add.image(0,0,key).setOrigin(0).setDisplaySize(this.session.map.width*this.session.map.tileSize,this.session.map.height*this.session.map.tileSize).setDepth(LAYER.shade).setBlendMode(Phaser.BlendModes.MULTIPLY);
  }
  private drawObjects(){
    const t=this.session.map.tileSize,block=placeholder(this,'freedom:object',32,'#ffc94d','#211d3a',false);
    for(const id of this.objectIds){this.art.get(id)?.forEach(x=>x.destroy());this.art.delete(id);}
    // Tagged art is its own picture: no placeholder square on top of it.
    this.tagged=new Set((this.session.map.objects??[]).filter(isTagged).map(o=>o.id));
    this.objectIds=(this.session.map.objects??[]).filter(o=>!isTagged(o)).map(o=>{
      this.art.set(o.id,[this.effects.lightable(this.add.image((o.x+.5)*t,(o.y+.5)*t,block).setDisplaySize(t*.64,t*.64).setDepth((o.y+.8)*t))]);return o.id;
    });
  }
  /** Removes the picture of tagged art that was just cut, mined or collected. */
  private sweepTagged(){
    const now=new Set((this.session.map.objects??[]).filter(isTagged).map(o=>o.id));
    for(const id of this.tagged)if(!now.has(id)){
      const art=id.startsWith('tag-t-')?id:id.slice('tag-p-'.length);
      this.art.get(art)?.forEach(x=>x.destroy());this.art.delete(art);
    }
    this.tagged=now;
  }
  private refreshFruit(){
    const map=this.session.map,t=map.tileSize,fruits=this.session.fruits(),keep=new Set<string>();
    for(const p of map.packProps??[]){
      if(!this.art.has(p.id))continue;
      for(const f of fruits[p.id]??[]){
        const id=p.id+':'+f.i,key=packKey(p.pack,p.prop+':fruit:'+(f.ripe?'ripe':'green'));
        if(!this.textures.exists(key))continue;
        keep.add(id);
        let image=this.fruitSprites.get(id);
        if(!image){image=this.effects.lightable(this.add.image(f.x*t,f.y*t,key));this.fruitSprites.set(id,image);}
        else image.setTexture(key);
        image.setPosition(f.x*t,f.y*t).setDisplaySize(f.size*t,f.size*t).setDepth((p.y+1)*t+.01);
        image.setData('golden',!!f.golden);
        if(f.golden)image.setTint(0xffd34f);else image.clearTint().setAlpha(1);
      }
    }
    for(const [id,image] of this.fruitSprites)if(!keep.has(id)){image.destroy();this.fruitSprites.delete(id);}
  }
  /** Phaser-only presentation: small moving ants point towards the tree, not a HUD arrow. */
  private drawAntTrails(now:number){
    const graphics=this.ants;if(!graphics)return;
    graphics.clear();this.goldGlow?.clear();
    if(now-this.lastAntSync>=400){this.cachedAntTrails=this.session.antTrails();this.lastAntSync=now;}
    const tile=this.session.map.tileSize;
    for(const trail of this.cachedAntTrails){
      const x0=(trail.from.x+.5)*tile,y0=(trail.from.y+.5)*tile;
      const x1=(trail.to.x+.5)*tile,y1=(trail.to.y+.5)*tile;
      const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy);
      if(len<tile/2)continue;
      const count=Math.max(2,Math.min(100,Math.floor(len/(tile*.17))));
      graphics.fillStyle(0x30221c,.9);
      for(let i=0;i<count;i++){
        const fraction=((i/count+now/8500)%1),bend=Math.sin(fraction*Math.PI*4)*tile*.035;
        const x=x0+dx*fraction-dy/len*bend,y=y0+dy*fraction+dx/len*bend;
        graphics.fillCircle(x,y,Math.max(1,tile*.029));
      }
    }
    for(const fruit of this.fruitSprites.values())if(fruit.getData('golden')){
      const pulse=.5+.5*Math.sin(now/270),radius=Math.max(4,fruit.displayWidth*.55);
      fruit.setAlpha(.85+.15*pulse);
      this.goldGlow?.lineStyle(Math.max(1,tile*.034),0xffed86,.3+.35*pulse);
      this.goldGlow?.strokeCircle(fruit.x,fruit.y,radius+tile*.035*pulse);
    }
  }
  private refresh(){
    this.refreshFruit();
    const t=this.session.map.tileSize,list=this.session.characters(),present=new Set(list.map(c=>c.id));
    for(const [id,a] of this.actors)if(!present.has(id)){a.body.destroy();this.actors.delete(id);}
    for(const c of list){
      let a=this.actors.get(c.id);
      const px=(c.x+.5)*t,py=(c.y+.5)*t;
      if(!a){
        const style={fontSize:'6px',color:'#ffffff',stroke:'#211d3a',strokeThickness:1.5,resolution:screen.zoom};
        const model=this.session.modelOf(c.id),look=model&&createCharacter(this,model,0);
        const top=look?look.height:t*.6;
        const name=this.add.text(0,t*.18,c.name,style).setOrigin(.5),label=this.add.text(0,-top-t*.3,'',style).setOrigin(.5);
        const bar=this.add.rectangle(-t*.4,-top-t*.1,0,5,0x4fd67a).setOrigin(0,.5);
        const mine=c.id===this.session.playerId;
        const figure=look?look.sprite:this.add.sprite(0,-t*.3,placeholder(this,'freedom:actor:'+(mine?'player':'other'),32,'#ffd9b0',mine?'#ffc94d':'#211d3a',true)).setDisplaySize(t*.6,t*.6);
        const body=this.add.container(px,py,[this.add.ellipse(0,-t*.04,t*.44,t*.16,0x211d3a,.35),this.effects.lightable(figure),name,label,bar]).setDepth(py);
        a={body,label,name,bar,art:figure,home:{y:figure.y,sx:figure.scaleX,sy:figure.scaleY},look,x:c.x,y:c.y,facing:'down',until:0};this.actors.set(c.id,a);
        look?.show('idle','down');
      }else if(c.id===this.session.playerId&&!this.session.observer&&!this.runner.active){
        // The player is placed every frame from its precise position.
        a.x=c.x;a.y=c.y;
      }else if(a.x!==c.x||a.y!==c.y){
        const dx=c.x-a.x,dy=c.y-a.y,adjacent=Math.max(Math.abs(dx),Math.abs(dy))===1;
        a.x=c.x;a.y=c.y;
        this.tweens.killTweensOf(a.body);
        if(adjacent){
          // The glide lasts as long as the time until the next possible step.
          const ms=this.moved.delete(c.id)||this.runner.active?this.session.stepMs(c.id):c.stepMs??this.session.stepMs(c.id);
          a.facing=Math.abs(dx)>=Math.abs(dy)&&dx?(dx>0?'right':'left'):dy>0?'down':'up';
          a.until=this.time.now+ms+80;
          this.tweens.add({targets:a.body,x:px,y:py,duration:ms});
        }else a.body.setPosition(px,py);
      }
      if(c.look)a.facing=c.look;
      a.body.setVisible(!c.hidden);
      a.label.setText(c.label);a.bar.width=t*.8*c.progress;
    }
    for(const p of this.props){
      const hiding=list.some(c=>c.x+.5>p.x&&c.x+.5<p.x+p.w&&(c.y+.5)*t<p.line&&c.y+.5>p.y);
      p.target=hiding?.55:1;
      const alpha=this.fade.alpha(p.key,p.target,this.time.now);
      for(const i of p.image)i.setAlpha(alpha);
    }
  }
  private async handle(act:()=>GameEvent[]){
    let events:GameEvent[];
    try{events=act();}catch(e){say(e);return;}
    for(const e of events){
      if(e.type==='map.entered'){await this.goTo(LINK_FADE,'crossfade');return;}
      if(e.type==='order.failed')say('Não deu: '+e.reason);
      if(e.type==='region.entered'&&e.eventId)await this.runEvent(e.eventId,e.regionId);
      if(e.type==='event.trigger')await this.runEvent(e.eventId,e.owner);
      if(e.type==='action.effect')void this.actionEffect(e.effectId,e.entityId);
    }
    this.refresh();
  }
  /** Runs the incoming map in the second scene while this one is still on screen. */
  private async goTo(duration:number,style:'crossfade'|'fade'){
    this.switching=true;this.walk=undefined;
    const other=this.scene.key==='play-a'?'play-b':'play-a';
    try{await transitionScene(this,other,Math.max(100,duration),style,undefined,{session:this.session,runner:this.runner});}
    catch(e){say(e);this.scene.restart({session:this.session,runner:this.runner});}
  }
  private ids(){return characterIds({...doc.project,scene:doc.project.scene});}
  private jump(id:string){
    const a=this.actors.get(id);if(!a)return;
    this.tweens.add({targets:a.art,y:a.art.y-this.session.map.tileSize*.5,duration:170,yoyo:true,ease:'Quad.easeOut'});
  }
  private wait(ms:number,signal?:AbortSignal){let timer:Phaser.Time.TimerEvent|undefined;return cancellable(signal,done=>{timer=this.time.delayedCall(ms,done);},()=>timer?.remove(false));}
  /** Everything an event can do on screen; parallel pages may only use the non-blocking part. */
  private port(parallel:boolean,transfer:(ms:number,style:'crossfade'|'fade')=>void):EventPort{
    const session=this.session,t=session.map.tileSize;
    const at=(entityId:string)=>{const e=session.characters().find(c=>c.id===entityId);if(!e)throw Error('Personagem não está neste mapa: '+entityId);return {x:(e.x+.5)*t,y:(e.y+.5)*t};};
    const player=()=>this.actors.get(session.playerId)!.body;
    const travel=(sceneId:string,ms:number,style:'crossfade'|'fade',signal?:AbortSignal,point?:Point)=>{
      if(![doc.project.scene,...doc.project.maps??[]].some(m=>m.id===sceneId&&m.id!==session.mapId))throw Error('Mapa de destino inválido: '+sceneId);
      signal?.throwIfAborted();session.travelTo(sceneId,point);transfer(ms,style);
    };
    const movement=movementPort(session,{parallel,sleep:(ms,signal)=>this.wait(ms,signal),changed:(id,jump)=>{
      if(jump){this.jump(id);return;}
      this.moved.add(id);const a=this.actors.get(id);if(a&&id===session.playerId)a.facing=session.facing;this.refresh();
    }});
    const world=worldPort(session,{parallel,changed:()=>{this.drawObjects();this.refresh();}});
    return {
      ...movement,
      ...world,
      controlActor:async(id,signal)=>{await world.controlActor(id,signal);this.walk=undefined;this.dismiss();this.home();},
      emote:(who,emote,ms,signal)=>{at(who);return overlays.emote(emotes[emote],()=>this.head(who),ms,signal);},
      animateActor:async(who,name,ms,signal)=>{
        at(who);this.poses.set(who,{name,start:this.time.now,ms});
        try{await this.wait(ms,signal);}finally{this.poses.delete(who);const a=this.actors.get(who);if(a)a.art.setPosition(0,a.home.y).setAngle(0).setScale(a.home.sx,a.home.sy);}
      },
      showImage:async(id,source,position,width)=>overlays.image(id,source,position,width),
      clearImage:async id=>overlays.clearImage(id),
      setHud:async visible=>{for(const h of huds)h.root.hidden=!visible;},
      saveGame:async()=>{this.saveRequested=true;},
      askInput:(title,text,kind,limits,signal)=>dialogue.ask(title,text,{kind,...limits},signal),
      showDialogue:(s,line,signal,who,variant)=>dialogue.show(s,line,signal,who,variant),
      chooseDialogue:(s,line,choices,signal,who,variant)=>dialogue.choose(s,line,choices,signal,who,variant),
      showPopup:(title,text,label,signal)=>dialogue.popup(title,text,label,signal),
      confirmPopup:(title,text,yes,no,signal)=>dialogue.confirm(title,text,yes,no,signal),
      showToast:(text,style)=>toasts.show(text,style),
      showNotification:notice=>toasts.notices.enqueue(notice),
      focusCamera:(e,zoom,ms,signal)=>{const p=at(e);return this.cameraControl.focus(p.x,p.y,zoom,ms,signal);},
      resetCamera:async()=>{this.home();},
      followCamera:async(e,zoom,lerp)=>{at(e);this.cameraControl.follow(this.actors.get(e)!.body,zoom,lerp);},
      stopCameraFollow:async()=>this.cameraControl.stop(),
      wait:(ms,signal)=>this.wait(ms,signal),
      shakeCamera:(ms,i,signal)=>this.visuals.shake(ms,i,signal),
      flashCamera:(ms,c,signal)=>this.visuals.flash(ms,c,signal),
      fadeCamera:(d,ms,c,signal)=>this.visuals.fade(d,ms,c,signal),
      setAmbientLight:async c=>{if(!this.startup)session.clearClock();await this.light(c);},
      applyEffect:async(effect,signal)=>{
        if((effect.action==='daynight.set'&&!effect.sync)||(effect.action==='fx.clear'&&!this.startup))session.clearClock();
        if(effect.action!=='scene.transition')return this.effects.apply(effect,signal);
        travel(effect.sceneId,effect.durationMs,effect.style,signal);
      },
      transferPlayer:async(sceneId,x,y,signal)=>{
        if(sceneId!==session.mapId)return travel(sceneId,LINK_FADE,'crossfade',signal,{x,y});
        await movement.teleportActor(session.playerId,x,y,signal);
      },
      setCutscene:async on=>cutscene(on),
      runExtension:(name,params,signal)=>overlays.run(name,params,signal),
      clearExtensions:async()=>overlays.clear(),
      burstParticles:(e,n,c,signal)=>{const p=at(e);return this.visuals.burst(p.x,p.y,n,c,signal);}
    };
  }
  private async runParallel(page:ParallelPage,runner:EventRunner){
    const recipe=doc.recipes.find(r=>r.id===page.eventId);if(!recipe)throw Error('Evento não encontrado: '+page.eventId);
    await runner.run(recipe,this.port(true,()=>{}),this.ids(),doc.recipes.filter(r=>r!==recipe),{owner:page.owner,parallel:true});
  }
  /** Effect tied to a game action: runs on whoever did it, beside whatever else is happening. */
  private async actionEffect(id:string,owner:string){
    const recipe=findRecipe(doc.recipes,id);if(!recipe)return say('Efeito não encontrado: '+id);
    try{await new EventRunner().run(recipe,this.port(true,()=>{}),this.ids(),doc.recipes.filter(r=>r!==recipe),{owner});}
    catch(e){if(!(e instanceof EventCancelled))say(e);}
  }
  /** The day's conversation with choices; without one, the resident's usual event. */
  private async talkWith(id:string,eventId:string,owner:string){
    if(this.runner.active||byId('dialogue').open)return;
    this.session.holdFor(id,'talk');
    try{await this.talkBody(id,eventId,owner);}finally{this.session.releaseHold('talk');}
  }
  private async talkBody(id:string,eventId:string,owner:string){
    // Something waiting for the player comes first; the talk stays for the next time.
    const gift=this.session.takePresent(id);
    if(gift){try{await dialogue.show(gift.speaker,gift.line,undefined,id);}catch(e){say(e);}this.refresh();return;}
    const talk=this.session.conversation(id);if(!talk)return this.runEvent(eventId,owner);
    try{
      if(!talk.choices.length){this.session.answerTalk(talk,'');await dialogue.show(talk.speaker,talk.text,undefined,id);this.refresh();return;}
      let out=this.session.answerTalk(talk,await dialogue.choose(talk.speaker,talk.text,talk.choices,undefined,id));
      if(out.items){
        // The whole backpack, a few things at a time.
        let item='+',from=0;
        while(item==='+'){
          const more=out.items.length>6?[{id:'+',text:'Mais…'}]:[];
          item=await dialogue.choose(talk.speaker,out.ask!,[...out.items.slice(from,from+6),...more,{id:'',text:'Deixa pra lá'}],undefined,id);
          from=from+6<out.items.length?from+6:0;
        }
        out={lines:[!item?'Tudo bem, fica para depois.':this.session.runErrand(talk,item)?'Entregue! Deu certo.':'Hum... não caiu bem.']};
      }
      for(const line of out.lines)await dialogue.show(talk.speaker,line,undefined,id);
    }catch(e){say(e);}
    this.refresh();
  }
  private async runEvent(id:string,owner?:string,startup=false){
    const recipe=findRecipe(doc.recipes,id);if(!recipe||this.runner.active)return;
    this.startup=startup;
    const prior=this.cameraControl.snapshot(),light=this.ambient||'#ffffff';let transition:{duration:number;style:'crossfade'|'fade'}|undefined;
    const port:EventPort={...this.port(false,(duration,style)=>{transition={duration,style};}),
      finish:outcome=>{cutscene(false);if(outcome!=='completed'){overlays.clear();this.visuals.resetTransient();this.cameraControl.restore(prior);if(this.effects.stats.hour===undefined)void this.light(light).catch(say);}}
    };
    try{await this.runner.run(recipe,port,this.ids(),doc.recipes.filter(r=>r!==recipe),{owner});}
    catch(e){say(e instanceof EventCancelled?'Evento cancelado.':e);}
    this.startup=false;
    if(this.saveRequested){this.saveRequested=false;try{localStorage.setItem(SAVE,JSON.stringify(this.session.save(this.runner.snapshot())));stashRunLog(this.session);say('Jogo salvo.','success');}catch(e){say(e);}}
    if(transition)await this.goTo(transition.duration,transition.style);
  }
}
// HUD and messages keep their proportion to the screen, windowed or full screen.
const stage=document.getElementById('stage')!;
new ResizeObserver(()=>document.documentElement.style.setProperty('--ui-scale',String(uiScale(stage.clientWidth)))).observe(stage);
document.getElementById('fullscreen')!.onclick=()=>void stage.requestFullscreen().catch(say);
const first=new Play('play-a');
let scene:Play=first;
loading.step('Lendo a biblioteca do projeto…',.05);
void listLibrary(doc.project.id).then(found=>{cues=wiring.audio?found?.audio??[]:[];
  new Phaser.Game({type:Phaser.AUTO,parent:'game',scale:{mode:Phaser.Scale.FIT,width:screen.width,height:screen.height},backgroundColor:'#17142b',scene:[first,new Play('play-b')],pixelArt:true});
}).catch(e=>loading.fail(e));
const input=new Input(controls,{ignore:'input,select,textarea',press:a=>scene.press(a),release:a=>scene.release(a),mouse:document.getElementById('game')!});
if(mobileEnabled(doc.project)&&(matchMedia('(pointer:coarse)').matches||new URLSearchParams(location.search).has('touch')))touchPad(document.body,controls,input);
// A visible pause button, for mouse and touch.
const pauseScreen=ui.screens.find(s=>s.kind==='menu'&&s.openWith==='menu');
if(pauseScreen){
  const b=document.createElement('button');b.type='button';b.id='open-menu';
  b.append(iconNode('⏸',{size:16}),' '+pauseScreen.name);
  b.onclick=()=>{b.blur();scene.openMenu(pauseScreen.id);};document.getElementById('save')!.before(b);
}
const busy=()=>loading.done&&!!scene.scene&&scene.scene.isActive()&&!scene.moving&&!byId('dialogue').open;
document.getElementById('save')!.onclick=()=>{try{localStorage.setItem(SAVE,JSON.stringify((scene as unknown as {session:Game}).session.save((scene as unknown as {runner:EventRunner}).runner.snapshot())));stashRunLog(scene.session);say('Partida salva.','success');}catch(e){say(e);}};
document.getElementById('load')!.onclick=()=>{if(!busy())return;try{const raw=localStorage.getItem(SAVE);if(!raw)throw Error('Nenhum save.');const saved=JSON.parse(raw) as GameSave;new Game(doc.project,doc.rules,saved);byId('pause').close();scene.scene.restart({saved});say('Partida carregada.','success');}catch(e){say(e);}};
document.getElementById('restart')!.onclick=()=>{if(busy()){byId('pause').close();scene.scene.restart({});}};

Object.assign(window,{freedomState:()=>scene.inspect(),freedomProgressionMetrics:()=>scene.session.progressionMetrics(),freedomRunLog:()=>scene.session.runLog().toJSON(),freedomRunLogJSONL:()=>scene.session.runLog().toJSONL(),freedomDownloadRunLog:()=>downloadRunLog(scene.session),freedomRunLogKey:runLogKey(doc.project.id)});
// Player volume: stored in this browser and applied on top of the recipe mix.
const prefs=loadAudioPrefs(localStorage),busNames={master:'Geral',music:'Música',ambience:'Ambiente',sfx:'Efeitos',voice:'Voz'};
for(const bus of ['master',...buses] as const){
  const label=document.createElement('label'),slider=document.createElement('input');
  Object.assign(slider,{type:'range',min:'0',max:'1',step:'0.05',value:String(prefs[bus]),id:'volume-'+bus});
  slider.oninput=()=>{prefs[bus]=Number(slider.value);saveAudioPrefs(prefs,localStorage);scene.setVolume(bus,prefs[bus]);};
  label.append(busNames[bus],slider);document.getElementById('sound')!.append(label);
}
