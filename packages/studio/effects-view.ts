/** Live preview of the Effects screen: the real map drawn by Phaser, running real effect recipes. */
import Phaser from 'phaser';
import {loadCharacters,createCharacter} from '../runtime-phaser/characters.ts';
import {Effects} from '../runtime-phaser/effects.ts';
import {cancellable} from '../runtime-phaser/cancellable.ts';
import {emotes,animationPose} from '../core/event-world.ts';
import type {ActorAnimation} from '../core/event-world.ts';
import {screenEffects} from '../runtime-phaser/extensions.ts';
import {EventRunner} from '../core/events.ts';
import type {EventPort,EventRecipe} from '../core/events.ts';
import {effectLimits} from '../core/effects.ts';
import type {Project} from '../core/model.ts';
import type {WindArrow} from '../core/visual-lab.ts';
import {sceneOccluders} from '../core/lighting.ts';
import {TileViewport} from '../runtime-phaser/map-preview.ts';
import {drawScene} from './canvas.ts';
import {setGroundLook} from '../core/ground.ts';
import {attachNormal} from '../runtime-phaser/normal-textures.ts';
import {benchmarkProject} from '../core/benchmark-map.ts';
import {assetUrl,listLibrary,saveAsset} from '../runtime-phaser/library-client.ts';
import type {LibraryKind,LibraryListing} from '../core/library.ts';
export type PreviewHost={message(value:unknown):void;pick(x:number,y:number):void;library(found:LibraryListing|null):void};
export function createPreview(projectIn:Project,host0:PreviewHost){
const params=new URLSearchParams(location.search);
const project:Project=params.has('benchmark')?benchmarkProject(Number(params.get('benchmark'))||512):projectIn;
const root=document.createElement('div');root.className='fx-stage';
const audioIds=new Set<string>();let decodedSamples=0;
let library:LibraryListing|null=null,scene:Lab|undefined,game:Phaser.Game|undefined,dead=false;
let waiting:(()=>void)[]=[];
const host={pick:(x:number,y:number)=>host0.pick(x,y),ready:(s:Lab)=>{scene=s;waiting.splice(0).forEach(f=>f());}};
/* Setas do vento do perfil na prévia (Fase Final do plano visual): um canvas por cima do mapa, sem
   cliques, desenhado só quando o laboratório liga as setas. A direção é a do perfil (0° leste, 90°
   sul) e o tamanho da seta é a força, com as manchas de rajada variando pelo mapa. */
const windCanvas=document.createElement('canvas');windCanvas.className='fx-wind';windCanvas.setAttribute('aria-hidden','true');root.append(windCanvas);
let windArrows:readonly WindArrow[]=[],windCols=9,windRows=6,windRetry=0;
const drawWind=()=>{
  const frame=root.querySelector('canvas:not(.fx-wind)') as HTMLCanvasElement|null;
  if(!windArrows.length){windCanvas.style.display='none';return;}
  if(!frame){windCanvas.style.display='none';if(windRetry++<25)window.setTimeout(drawWind,120);return;}
  windRetry=0;
  const box=frame.getBoundingClientRect(),base=root.getBoundingClientRect();
  const w=Math.max(1,Math.round(box.width)),h=Math.max(1,Math.round(box.height)),dpr=Math.min(2,window.devicePixelRatio||1);
  windCanvas.style.display='block';
  windCanvas.style.left=(box.left-base.left)+'px';windCanvas.style.top=(box.top-base.top)+'px';
  windCanvas.style.width=w+'px';windCanvas.style.height=h+'px';
  if(windCanvas.width!==Math.round(w*dpr)||windCanvas.height!==Math.round(h*dpr)){windCanvas.width=Math.round(w*dpr);windCanvas.height=Math.round(h*dpr);}
  const g=windCanvas.getContext('2d');if(!g)return;
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
  const cell=Math.min(w/windCols,h/windRows);g.lineCap='round';
  for(const a of windArrows){
    const mag=Math.hypot(a.dx,a.dy);if(mag<.001)continue;
    const ux=a.dx/mag,uy=a.dy/mag,len=cell*(.22+.24*Math.min(2.5,a.speed));
    const px=a.x*w,py=a.y*h,hx=px+ux*len/2,hy=py+uy*len/2,bx=hx-ux*len*.34,by=hy-uy*len*.34,side=len*.19;
    const stroke=(color:string,width:number)=>{
      g.strokeStyle=color;g.lineWidth=width;g.beginPath();
      g.moveTo(px-ux*len/2,py-uy*len/2);g.lineTo(hx,hy);
      g.moveTo(bx-uy*side,by+ux*side);g.lineTo(hx,hy);g.lineTo(bx+uy*side,by-ux*side);g.stroke();
    };
    stroke('rgba(18,40,36,.55)',3.6);stroke('rgba(255,241,196,.95)',1.6);
  }
};
window.addEventListener('resize',drawWind);
const runner=new EventRunner();
const overlays=screenEffects(()=>root.querySelector('canvas')??root);
class Lab extends Phaser.Scene{
 fx!:Effects;
 private lastMetrics=0;
 private mapView!:TileViewport;
 private people=new Map<string,Phaser.GameObjects.Container>();
 private art=new Map<string,Phaser.GameObjects.GameObject>();
 private syncHour?:number;
 private moveKeys?:Record<string,Phaser.Input.Keyboard.Key>;
 private auto=false;
 private frameTimes:number[]=[];
 private previousFrame=0;
 private sample?:Phaser.GameObjects.Image;
 constructor(private alternate=false){super(alternate?'preview-b':'preview-a');}
 position(id:string){return this.people.get(id);}
 head(id:string){
  const p=this.people.get(id);if(!p)return;
  const cam=this.cameras.main,box=this.game.canvas.getBoundingClientRect(),k=box.width/this.scale.width;
  return {x:box.left+(p.x-cam.worldView.x)*cam.zoom*k,y:box.top+(p.y-project.scene.tileSize*.6-cam.worldView.y)*cam.zoom*k};
 }
 /** Same poses as the game, applied to the preview body. */
 act(id:string,name:ActorAnimation,ms:number,signal?:AbortSignal){
  const body=this.art.get(id) as Phaser.GameObjects.Sprite|undefined;if(!body||!this.people.has(id))throw Error('Alvo não encontrado: '+id);
  const t=project.scene.tileSize,home={x:body.x,y:body.y,sx:body.scaleX,sy:body.scaleY},state={p:0};
  let tween:Phaser.Tweens.Tween|undefined;
  const reset=()=>{if(body.active)body.setPosition(home.x,home.y).setAngle(0).setScale(home.sx,home.sy);};
  return cancellable(signal,done=>{tween=this.tweens.add({targets:state,p:1,duration:Math.max(1,ms),onUpdate:()=>{const pose=animationPose(name,state.p);body.setPosition(home.x+pose.dx*t,home.y+pose.dy*t).setAngle(pose.angle).setScale(home.sx*pose.scale,home.sy*pose.scale);},onComplete:()=>{reset();done();}});},()=>{tween?.stop();reset();});
 }
 layers(){return {tiles:this.mapView.layerImages,stamps:this.mapView.stamps};}
 togglePan(){this.auto=!this.auto;if(this.auto){this.frameTimes=[];this.previousFrame=0;}return this.auto;}
 private bg?:HTMLCanvasElement;
 /** Laboratório visual (Fase H): a umidade do perfil repinta o fundo do mapa real (chão vivo). */
 setWet(wet:number){
  const value=Math.max(0,Math.min(1,wet));
  setGroundLook({wet:value,cracks:0});
  if(!this.bg)return;
  drawScene(this.bg,project,project.scene,{});
  const tex=this.textures.get('freedom:fx:map-bg');tex.source[0].update();
 }
 sampleMaterial(diffuse:HTMLImageElement,normal:HTMLImageElement){const key='freedom:preview:sample';this.sample?.destroy();if(this.textures.exists(key))this.textures.remove(key);this.textures.addImage(key,diffuse);attachNormal(this,key,normal);const camera=this.cameras.main;const scale=Math.min(1,128/Math.max(diffuse.width,diffuse.height));this.sample=this.fx.lightable(this.add.image(camera.midPoint.x,camera.midPoint.y,key).setScale(scale).setDepth(10));}
 report(){const sorted=[...this.frameTimes].sort((a,b)=>a-b);return {renderer:this.game.renderer.type===Phaser.WEBGL?'WebGL':'Canvas',sceneId:this.sys.settings.key,width:project.scene.width,height:project.scene.height,tiles:project.scene.tiles.length,allocatedTiles:this.mapView.allocated,samples:sorted.length,meanMs:sorted.reduce((a,b)=>a+b,0)/Math.max(1,sorted.length),p95Ms:sorted[Math.max(0,Math.ceil(sorted.length*.95)-1)]??0,effects:this.fx.stats};}
 preload(){
  for(const t of project.tilesets??[])if(!this.textures.exists(t.id))this.load.spritesheet(t.id,t.image,{frameWidth:t.tileSize,frameHeight:t.tileSize});
  loadCharacters(this,project.characters??[]);
  for(const c of library?.audio??[])if(!this.cache.audio.exists(c.id)){this.load.audio(c.id,assetUrl(project.id,'audio',c.file));audioIds.add(c.id);}
 }
 private placeholder(key:string,fill:string,round:boolean){
  if(!this.textures.exists(key)){const t=this.textures.createCanvas(key,32,32)!,g=t.context;g.fillStyle=fill;g.beginPath();if(round)g.arc(16,16,15,0,Math.PI*2);else g.rect(1,1,30,30);g.fill();t.refresh();}
  return key;
 }
 create(){
  this.people.clear();this.art.clear();this.syncHour=undefined;this.lastMetrics=0;this.frameTimes=[];this.auto=false;this.sample=undefined;
  const map=project.scene,t=map.tileSize,c=this.cameras.main;
  this.fx=new Effects(this,{entityPosition:id=>this.position(id),occluders:sceneOccluders(map),
   targets:id=>{const one=this.art.get(id);return one?[one]:this.mapView.stamp(id);},
   // The preview has no simulation: it shows the starting hour; the player advances it.
   syncClock:(_,hour)=>this.syncHour=hour});
  const lit=this.fx.lightable.bind(this.fx);
  c.setBounds(0,0,map.width*t,map.height*t);
  // At least 8 physical pixels per tile, cap allocation even for huge maps.
  c.setZoom(Math.max(8/t,Math.min(1,640/(map.width*t),448/(map.height*t))));
  c.centerOn(Math.min(map.width*t/2,320/c.zoom),Math.min(map.height*t/2,224/c.zoom));
  this.mapView=new TileViewport(this,this.fx,map,project.tilesets);
  // Background is the real editor drawing: materials, curved paths and props included.
  setGroundLook({wet:0,cracks:0});
  {const bg=document.createElement('canvas');drawScene(bg,project,map,{});this.bg=bg;
   const key='freedom:fx:map-bg';if(this.textures.exists(key))this.textures.remove(key);
   this.textures.addCanvas(key,bg);
   this.add.image(0,0,key).setOrigin(0,0).setDisplaySize(map.width*t,map.height*t).setDepth(0.5);
}
  // Placeholders use real map and IDs. Preview displays at most 2,000 authored objects/entities.
  const block=this.placeholder('freedom:preview:object','#a77b4c',false),person=this.placeholder('freedom:preview:person','#efc692',true);
  for(const o of (map.objects??[]).slice(0,2000))this.art.set(o.id,lit(this.add.image((o.x+.5)*t,(o.y+.5)*t,block).setDisplaySize(t*.7,t*.7).setDepth((o.y+.8)*t)));
  for(const e of map.entities.slice(0,2000)){
   const model=project.characters?.find(m=>m.id===e.model),look=model&&createCharacter(this,model,0);
   look?.show('idle','down');
   const body=look?look.sprite:this.add.image(0,-t*.28,person).setDisplaySize(t*.56,t*.56);
   this.art.set(e.id,lit(body));
   const label=this.add.text(0,t*.28,e.name,{fontSize:'12px',color:'#ffffff',stroke:'#273a36',strokeThickness:3}).setOrigin(.5,0);
   this.people.set(e.id,this.add.container((e.x+.5)*t,(e.y+.5)*t,[body,label]).setDepth((e.y+.5)*t));
  }
  if(this.alternate)this.add.text(12,12,'Cena B · teste de transição',{fontSize:'14px',backgroundColor:'#142c31'}).setScrollFactor(0).setDepth(300);
  this.moveKeys=this.input.keyboard?.addKeys('W,A,S,D,UP,LEFT,DOWN,RIGHT') as Record<string,Phaser.Input.Keyboard.Key>|undefined;
  this.input.on('pointerdown',(p:Phaser.Input.Pointer)=>host.pick(Math.round(p.worldX),Math.round(p.worldY)));
  host.ready(this);
 }
 update(time:number,delta:number){
  if(!this.fx)return;const c=this.cameras.main,k=this.moveKeys,step=delta*.3/c.zoom;
  if(this.auto){const m=project.scene;const x=320/c.zoom+(m.width*m.tileSize-640/c.zoom)*(.5+.5*Math.sin(time/1400)),y=224/c.zoom+(m.height*m.tileSize-448/c.zoom)*(.5+.5*Math.cos(time/2300));c.centerOn(x,y);const now=performance.now();if(this.previousFrame&&this.frameTimes.length<1800)this.frameTimes.push(now-this.previousFrame);this.previousFrame=now;}
  else if(k){const x=Number(k.D.isDown||k.RIGHT.isDown)-Number(k.A.isDown||k.LEFT.isDown),y=Number(k.S.isDown||k.DOWN.isDown)-Number(k.W.isDown||k.UP.isDown);c.scrollX+=x*step;c.scrollY+=y*step;}
  this.mapView.refresh();if(time-this.lastMetrics<250)return;this.lastMetrics=time;
  const out=document.getElementById('metrics');if(!out)return;
  const s=this.fx.stats;out.textContent=`${Math.round(this.game.loop.actualFps)} FPS · ${s.lights}/${effectLimits.lights} luzes · ${s.weatherParticles}/${effectLimits.weatherParticles} partículas · ${s.sounds}/${effectLimits.sounds} sons · ${s.filters} filtro · ${this.mapView.allocated}/${project.scene.tiles.length} tiles em pool${s.hour!==undefined?' · hora '+s.hour.toFixed(2):''} · ${s.shadowCells} oclusores`;
 }
}
function start(){
 if(game||dead)return;
 void listLibrary(project.id).then(found=>{if(dead)return;library=found;host0.library(found);game=new Phaser.Game({type:Phaser.AUTO,parent:root,width:640,height:448,scene:[new Lab(false),new Lab(true)],backgroundColor:'#182c37',render:{maxLights:effectLimits.lights}});});
}
function port(s:Lab):EventPort{
 const v=s.fx.visuals;
 return {applyEffect:(e,signal)=>s.fx.apply(e,signal),setAmbientLight:c=>s.fx.ambient(c),
  shakeCamera:(ms,i,signal)=>v.shake(ms,i,signal),flashCamera:(ms,c,signal)=>v.flash(ms,c,signal),fadeCamera:(d,ms,c,signal)=>v.fade(d,ms,c,signal),
  emote:(who,name,ms,signal)=>overlays.emote(emotes[name],()=>s.head(who),ms,signal),
  animateActor:(who,name,ms,signal)=>s.act(who,name,ms,signal),
  burstParticles:(id,n,c,signal)=>{const p=s.position(id);if(!p)throw Error('Alvo não encontrado: '+id);return v.burst(p.x,p.y,n,c,signal);},
  runExtension:(name,p,signal)=>overlays.run(name,p,signal),clearExtensions:async()=>overlays.clear(),
  wait:(ms,signal)=>{let timer:Phaser.Time.TimerEvent|undefined;return cancellable(signal,done=>{timer=s.time.delayedCall(ms,done);},()=>timer?.remove(false));},
  showDialogue:async()=>{throw Error('Use o Studio para diálogos.');},focusCamera:async()=>{throw Error('Use o Studio para câmera narrativa.');},resetCamera:async()=>{},
  finish:outcome=>{if(outcome!=='completed'&&s.sys.isActive())v.resetTransient();}
 };
}
const clear=async()=>{runner.cancel();overlays.clear();if(scene)await new EventRunner().run({id:'limpar',steps:[{action:'fx.clear'}]},port(scene),undefined,[]);};
async function run(recipe:EventRecipe,others:readonly EventRecipe[],owner:string){
 if(!scene)await new Promise<void>(done=>waiting.push(done));
 runner.cancel();
 // Each look starts from a clean map, so effects do not pile up.
 await clear();
 while(runner.active)await new Promise(done=>setTimeout(done,20));
 await runner.run(recipe,port(scene!),project.scene.entities.map(e=>e.id),others.filter(r=>r.id!==recipe.id),{owner});
}
async function keep(kind:LibraryKind,name:string,file:File){
 if(await saveAsset(project.id,kind,name,file)==='exists'&&confirm('Substituir '+name+' na biblioteca do projeto?'))await saveAsset(project.id,kind,name,file,true);
 library=await listLibrary(project.id);host0.library(library);
}
return {
 root,start,run,clear,
 library:()=>library,
 sleep(){game?.loop.sleep();},wake(){game?.loop.wake();},
 destroy(){dead=true;runner.cancel();overlays.dispose();window.removeEventListener('resize',drawWind);windCanvas.remove();game?.destroy(true);},
 togglePan:()=>scene?.togglePan()??false,
 report:()=>scene?.report(),
 /** Laboratório visual (Fase H): WebGL disponível e a umidade visual do perfil no mapa real. */
 webgl:()=>scene?.game.renderer.type===Phaser.WEBGL,
 setWet:(wet:number)=>{scene?.setWet(wet);},
 /** Laboratório visual (Fase Final): as setas do vento do perfil por cima da prévia; sem setas, limpa. */
 setWind:(arrows:readonly WindArrow[]|undefined,cols=9,rows=6)=>{windArrows=arrows??[];windCols=Math.max(1,cols);windRows=Math.max(1,rows);windRetry=0;drawWind();},
 async useMaterial(id:string){
  const m=library?.materials.find(x=>x.id===id);if(!m?.normal||!scene)throw Error('Material indisponível.');
  const [diffuse,normal]=await Promise.all([m.diffuse,m.normal].map(async file=>{const image=new Image();image.src=assetUrl(project.id,'materials',file);await image.decode();return image;}));
  scene.sampleMaterial(diffuse,normal);
 },
 async loadMaterial(files:(File|undefined)[],id:string){
  if(!scene)throw Error('Prévia não pronta.');if(scene.game.renderer.type!==Phaser.WEBGL)throw Error('Normal map requer WebGL.');
  if(files.some(f=>!f||f.size>12*1024*1024))throw Error('Selecione duas imagens até 12 MB.');
  const imgs=await Promise.all(files.map(async f=>{const url=URL.createObjectURL(f!),img=new Image();try{img.src=url;await img.decode();return img;}finally{URL.revokeObjectURL(url);}}));
  if(imgs[0].width!==imgs[1].width||imgs[0].height!==imgs[1].height||imgs[0].width*imgs[0].height>4_194_304)throw Error('Imagens devem ter dimensões idênticas e até 4 milhões de pixels.');
  scene.sampleMaterial(imgs[0],imgs[1]);
  if(library){if(!/^[a-z][a-z0-9_-]{0,99}$/.test(id))throw Error('ID de material inválido.');for(const [i,f] of files.entries())await keep('materials',id+(i?'.normal':'')+(f!.type==='image/webp'?'.webp':'.png'),f!);}
 },
 async loadAudio(f:File|undefined,id:string){
  if(!scene||!f)throw Error('Selecione um arquivo de áudio.');if(!/^[a-z][a-z0-9_-]{0,99}$/.test(id))throw Error('ID inválido.');
  if(audioIds.has(id))throw Error('ID já carregado. Use outro.');if(audioIds.size>=12||f.size>12*1024*1024)throw Error('Máximo de 12 arquivos, 12 MB por arquivo.');
  const manager=scene.sound;if(!(manager instanceof Phaser.Sound.WebAudioSoundManager))throw Error('Importação local requer Web Audio.');
  await manager.context.resume();const buffer=await manager.context.decodeAudioData(await f.arrayBuffer());
  if(buffer.duration>180||decodedSamples+buffer.length*buffer.numberOfChannels>18000000)throw Error('Áudio longo demais para a prévia (máximo 3 min / 18 milhões de amostras).');
  scene.cache.audio.add(id,buffer);decodedSamples+=buffer.length*buffer.numberOfChannels;audioIds.add(id);
  const extension=/\.(ogg|mp3|wav|m4a)$/i.exec(f.name)?.[1]?.toLowerCase();
  if(library&&extension)await keep('audio',id+'.'+extension,f);
 }
};
}
export type Preview=ReturnType<typeof createPreview>;
