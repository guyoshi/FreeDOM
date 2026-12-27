import Phaser from 'phaser';
import {loadCharacters,createCharacter} from '../runtime-phaser/characters.ts';
import {Effects} from '../runtime-phaser/effects.ts';
import {cancellable} from '../runtime-phaser/cancellable.ts';
import {actionCatalogue,EventRunner,validateRecipe} from '../core/events.ts';
import type {EventPort,EventRecipe} from '../core/events.ts';
import {effectPresets,effectSchemas,effectLimits} from '../core/effects.ts';
import {newStep} from '../core/event-editor.ts';
import type {DraftStep,DraftRecipe} from '../core/event-editor.ts';
import {h,button} from './dom.ts';
import {validateProject} from '../core/model.ts';
import type {Project} from '../core/model.ts';
import {sceneOccluders} from '../core/lighting.ts';
import {TileViewport} from '../runtime-phaser/map-preview.ts';
import {drawScene} from './canvas.ts';
import {attachNormal} from '../runtime-phaser/normal-textures.ts';
import {benchmarkProject} from '../core/benchmark-map.ts';
import {assetUrl,listLibrary,saveAsset} from '../runtime-phaser/library-client.ts';
import type {LibraryKind,LibraryListing} from '../core/library.ts';
import exampleMap from '../../examples/island/project.json';
export function initEffects(projectIn:Project,initialRecipe:unknown,onSave:(recipe:DraftRecipe,startup:boolean)=>void){
const el=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const msg=(s:unknown)=>el('status').textContent=s instanceof Error?s.message:String(s);
const allowed=new Set([...Object.keys(effectSchemas),'lighting.ambient','camera.shake','camera.flash','transition.fade','particles.burst','wait']);
const catalogue=actionCatalogue().filter(a=>allowed.has(a.id));
const runner=new EventRunner();let running=false;let scene:Lab|undefined,steps:DraftStep[]=[],draft:DraftStep;
const params=new URLSearchParams(location.search);
let project:Project=projectIn;
if(params.has('benchmark'))project=benchmarkProject(Number(params.get('benchmark'))||512);
const ctx={entityIds:project.scene.entities.map(e=>e.id),recipeIds:[] as string[]};
const embedded=true;
const audioIds=new Set<string>();let decodedSamples=0;let loadingAudio=false;
let library:LibraryListing|null=null;
const allMaps=()=>[project.scene,...project.maps??[]];
/** Entities, objects and stamps of the previewed map: the valid material.set targets. */
const targetIds=()=>[...project.scene.entities.map(e=>e.id),...(project.scene.objects??[]).map(o=>o.id),...(project.scene.props??[]).map(p=>p.id)];
const labels:Record<string,string>={targetId:'Objeto',material:'Shader',mask:'Máscara',sync:'Seguir o tempo do jogo',cueId:'ID do áudio',soundId:'Canal do som',bus:'Grupo',volume:'Volume (0–1)',loop:'Repetir',lightId:'ID da luz',x:'X (px)',y:'Y (px)',radius:'Raio (px)',color:'Cor',intensity:'Intensidade',weather:'Clima',filter:'Filtro',strength:'Força (0–1)',entityId:'Alvo',count:'Quantidade',durationMs:'Duração (ms)',direction:'Direção'};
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
 layers(){return {tiles:this.mapView.layerImages,stamps:this.mapView.stamps};}
 togglePan(){this.auto=!this.auto;if(this.auto){this.frameTimes=[];this.previousFrame=0;}return this.auto;}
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
  {const bg=document.createElement('canvas');drawScene(bg,project,map,{});
   const key='freedom:fx:map-bg';if(this.textures.exists(key))this.textures.remove(key);
   this.textures.addCanvas(key,bg);
   this.add.image(0,0,key).setOrigin(0,0).setDisplaySize(map.width*t,map.height*t).setDepth(0.5);
}
  // Placeholders use real map and IDs. Preview displays at most 2,000 authored objects/entities.
  const block=this.placeholder('freedom:preview:object','#a77b4c',false),person=this.placeholder('freedom:preview:person','#efc692',true);
  for(const o of (map.objects??[]).slice(0,2000))this.art.set(o.id,lit(this.add.image((o.x+.5)*t,(o.y+.5)*t,block).setDisplaySize(t*.7,t*.7).setDepth((o.y+.8)*t)));
  for(const e of map.entities.slice(0,2000)){
   const model=project.characters?.find(m=>m.id===e.model),look=model&&createCharacter(this,model,t*.34);
   look?.show('idle','down');
   const body=look?look.sprite:this.add.image(0,0,person).setDisplaySize(t*.56,t*.56);
   this.art.set(e.id,lit(body));
   const label=this.add.text(0,t*.28,e.name,{fontSize:'12px',color:'#ffffff',stroke:'#273a36',strokeThickness:3}).setOrigin(.5,0);
   this.people.set(e.id,this.add.container((e.x+.5)*t,(e.y+.5)*t,[body,label]).setDepth((e.y+.8)*t));
  }
  if(this.alternate)this.add.text(12,12,'Cena B · teste de transição',{fontSize:'14px',backgroundColor:'#142c31'}).setScrollFactor(0).setDepth(300);
  this.moveKeys=this.input.keyboard?.addKeys('W,A,S,D,UP,LEFT,DOWN,RIGHT') as Record<string,Phaser.Input.Keyboard.Key>|undefined;
  this.input.on('pointerdown',(p:Phaser.Input.Pointer)=>{if(draft?.action==='lighting.point'){draft.x=Math.max(-100000,Math.min(100000,Math.round(p.worldX)));draft.y=Math.max(-100000,Math.min(100000,Math.round(p.worldY)));fields(editing);}});
  scene=this;if(!running)msg('Pronto.');
 }
 update(time:number,delta:number){
  if(!this.fx)return;const c=this.cameras.main,k=this.moveKeys,step=delta*.3/c.zoom;
  if(this.auto){const m=project.scene;const x=320/c.zoom+(m.width*m.tileSize-640/c.zoom)*(.5+.5*Math.sin(time/1400)),y=224/c.zoom+(m.height*m.tileSize-448/c.zoom)*(.5+.5*Math.cos(time/2300));c.centerOn(x,y);const now=performance.now();if(this.previousFrame&&this.frameTimes.length<1800)this.frameTimes.push(now-this.previousFrame);this.previousFrame=now;}
  else if(k){const x=Number(k.D.isDown||k.RIGHT.isDown)-Number(k.A.isDown||k.LEFT.isDown),y=Number(k.S.isDown||k.DOWN.isDown)-Number(k.W.isDown||k.UP.isDown);c.scrollX+=x*step;c.scrollY+=y*step;}
  this.mapView.refresh();if(time-this.lastMetrics<250)return;this.lastMetrics=time;
  const s=this.fx.stats;el('metrics').textContent=`${Math.round(this.game.loop.actualFps)} FPS · ${s.lights}/${effectLimits.lights} luzes · ${s.weatherParticles}/${effectLimits.weatherParticles} partículas · ${s.sounds}/${effectLimits.sounds} sons · ${s.filters} filtro · ${this.mapView.allocated}/${project.scene.tiles.length} tiles em pool${s.hour!==undefined?' · hora '+s.hour.toFixed(2):''} · ${s.shadowCells} oclusores`;
 }
}
let started=false;
function startGame(){
 started=true;
 ctx.entityIds=project.scene.entities.map(e=>e.id);
 el('map-title').textContent=project.title+' · '+project.scene.width+'×'+project.scene.height;
 void listLibrary(project.id).then(found=>{library=found;showLibrary();new Phaser.Game({type:Phaser.AUTO,parent:'fx-game',width:640,height:448,scene:[new Lab(false),new Lab(true)],backgroundColor:'#182c37',render:{maxLights:effectLimits.lights}});});
}
queueMicrotask(()=>{try{validateProject(project);startGame();if(initialRecipe){validateRecipe(initialRecipe,ctx.entityIds);const r=initialRecipe as DraftRecipe;if(r.steps.every((s:DraftStep)=>allowed.has(s.action))){steps=structuredClone(r.steps);el<HTMLInputElement>('recipe-id').value=r.id;el<HTMLInputElement>('startup').checked=true;sequence();}}}catch(err){msg(err);}});
function port(s:Lab):EventPort{
 const v=s.fx.visuals;
 return {applyEffect:(e,signal)=>s.fx.apply(e,signal),setAmbientLight:c=>s.fx.ambient(c),
  shakeCamera:(ms,i,signal)=>v.shake(ms,i,signal),flashCamera:(ms,c,signal)=>v.flash(ms,c,signal),fadeCamera:(d,ms,c,signal)=>v.fade(d,ms,c,signal),
  burstParticles:(id,n,c,signal)=>{const p=s.position(id);if(!p)throw Error('Alvo não encontrado: '+id);return v.burst(p.x,p.y,n,c,signal);},
  wait:(ms,signal)=>{let timer:Phaser.Time.TimerEvent|undefined;return cancellable(signal,done=>{timer=s.time.delayedCall(ms,done);},()=>timer?.remove(false));},
  showDialogue:async()=>{throw Error('Use o Studio para diálogos.');},focusCamera:async()=>{throw Error('Use o Studio para câmera narrativa.');},resetCamera:async()=>{},
  finish:outcome=>{if(outcome!=='completed'&&s.sys.isActive())v.resetTransient();}
 };
}
function recipe(list:DraftStep[]):EventRecipe{
 const r={id:el<HTMLInputElement>('recipe-id').value,steps:list};if(list.some(s=>!allowed.has(s.action)))throw Error('Ação não suportada nesta prévia; use o Studio.');
 validateRecipe(r,ctx.entityIds);return r;
}
async function run(list:DraftStep[]){
 if(!scene||running)return;running=true;for(const id of ['play','test-action','clear'])el<HTMLButtonElement>(id).disabled=true;
 try{const r=recipe(list);msg('Executando…');await runner.run(r,port(scene));msg('Sequência concluída.');}
 catch(e){msg(e);}finally{running=false;for(const id of ['play','test-action','clear'])el<HTMLButtonElement>(id).disabled=false;}
}
function sequence(){
 el('sequence').replaceChildren(...steps.map((s,i)=>h('div',{className:'fx-step'},h('span',{},s.action),button('↑',()=>{if(i>0){[steps[i-1],steps[i]]=[steps[i],steps[i-1]];sequence();}},{disabled:i===0}),button('Editar',()=>{draft=structuredClone(s);el<HTMLSelectElement>('action').value=s.action;fields(i);}),button('×',()=>{steps.splice(i,1);fields();sequence();}))));
}
let editing:number|undefined;
function fields(index?:number){
 editing=index;const schema=catalogue.find(c=>c.id===draft.action)!.schema as {properties:Record<string,{type?:string,enum?:string[],minimum?:number,maximum?:number}>};
 const nodes:HTMLElement[]=[];
 for(const [name,p] of Object.entries(schema.properties)){
  if(name==='action')continue;
  const set=(v:unknown)=>draft[name]=v;
  let input:HTMLElement;
  if(name==='mask'&&draft.action==='filter.set'){nodes.push(maskFields());continue;}
  if(name==='targetId'||name==='entityId'){const select=h('select',{},...(name==='targetId'?targetIds():ctx.entityIds).map(v=>h('option',{value:v,textContent:v})));select.value=String(draft[name]);select.onchange=()=>set(select.value);input=select;}
  else if(p.enum){const select=h('select',{},...p.enum.map(v=>h('option',{value:v,textContent:v})));select.value=String(draft[name]??p.enum[0]);select.onchange=()=>set(select.value);input=select;}
  else if(p.type==='boolean'){const check=h('input',{type:'checkbox',checked:!!draft[name]});check.onchange=()=>set(check.checked);input=check;}
  else{const num=p.type==='number'||p.type==='integer';const field=h('input',{type:name==='color'?'color':num?'number':'text',value:String(draft[name]??''),step:p.type==='integer'?'1':'any',min:String(p.minimum??''),max:String(p.maximum??'')});field.oninput=()=>set(num?field.valueAsNumber:field.value);input=field;}
  nodes.push(h('label',{},labels[name]??name,input));
 }
 el('fields').replaceChildren(...nodes);el('add-action').textContent=index===undefined?'Adicionar à sequência':'Salvar alteração';
}
/** Optional area of a camera filter, in map pixels. */
function maskFields():HTMLElement{
 type Mask={shape:string;x:number;y:number;width:number;height:number;invert?:boolean};
 const mask=draft.mask as Mask|undefined;
 const shape=h('select',{},...[['','tela inteira'],['rect','retângulo'],['circle','elipse']].map(([value,textContent])=>h('option',{value,textContent})));
 shape.value=mask?.shape??'';
 shape.onchange=()=>{if(shape.value)draft.mask={x:96,y:96,width:192,height:192,...mask,shape:shape.value};else delete draft.mask;fields(editing);};
 const box=h('div',{},h('label',{},'Máscara',shape));
 if(mask){
  for(const [name,label] of [['x','X'],['y','Y'],['width','Largura'],['height','Altura']] as const){const input=h('input',{type:'number',value:String(mask[name])});input.oninput=()=>{mask[name]=input.valueAsNumber;};box.append(h('label',{},label+' (px)',input));}
  const invert=h('input',{type:'checkbox',checked:!!mask.invert});invert.onchange=()=>{mask.invert=invert.checked;};box.append(h('label',{className:'inline'},invert,' Aplicar fora da área'));
 }
 return box;
}
/** Permanent files of this project (folder library/<project>). */
function showLibrary(){
 const box=el('library');
 if(!library){box.textContent='Biblioteca disponível apenas no servidor local (start.bat).';return;}
 const names=library.audio.map(a=>a.id);el('audio-list').textContent=names.length?'Disponíveis: '+names.join(', '):'Nenhum áudio carregado. Use seus arquivos.';
 box.replaceChildren(...library.materials.filter(m=>m.normal).map(m=>button('Usar material '+m.id,()=>void useMaterial(m.id))));
}
async function useMaterial(id:string){
 try{
  const m=library?.materials.find(x=>x.id===id);if(!m?.normal||!scene)throw Error('Material indisponível.');
  const [diffuse,normal]=await Promise.all([m.diffuse,m.normal].map(async file=>{const image=new Image();image.src=assetUrl(project.id,'materials',file);await image.decode();return image;}));
  scene.sampleMaterial(diffuse,normal);msg('Material carregado: '+id);
 }catch(e){msg(e);}
}
async function keep(kind:LibraryKind,name:string,file:File){
 if(await saveAsset(project.id,kind,name,file)==='exists'&&confirm('Substituir '+name+' na biblioteca do projeto?'))await saveAsset(project.id,kind,name,file,true);
 library=await listLibrary(project.id);showLibrary();
}
const action=el<HTMLSelectElement>('action');action.replaceChildren(...catalogue.map(c=>h('option',{value:c.id,textContent:c.id})));action.value='lighting.point';
const changeAction=()=>{draft=newStep(action.value,ctx);if(draft.action==='material.set'){draft.targetId=targetIds()[0]??'';draft.material='glow';draft.strength=.6;}if(draft.action==='scene.transition')draft.sceneId=scene?.sys.settings.key==='preview-b'?'preview-a':'preview-b';if(draft.action==='lighting.point')draft.intensity=1.5;fields();};action.onchange=changeAction;changeAction();
const presets=effectPresets(),preset=el<HTMLSelectElement>('preset');preset.replaceChildren(...presets.map((p,i)=>h('option',{value:String(i),textContent:['Dia / limpar','Noite com lanterna','Chuva','Neve','Memória sépia','Ciclo dia/noite','Ondulação','Névoa'][i]??p.id})));
el('load-preset').onclick=()=>{const p=presets[Number(preset.value)];steps=structuredClone(p.steps) as unknown as DraftStep[];el<HTMLInputElement>('recipe-id').value=p.id;fields();sequence();msg('Preset carregado.');};
el('test-action').onclick=()=>void run([structuredClone(draft)]);
el('add-action').onclick=()=>{try{recipe([draft]);if(editing===undefined){if(steps.length>=100)throw Error('Limite de 100 ações');steps.push(structuredClone(draft));}else steps[editing]=structuredClone(draft);sequence();fields();msg('Ação salva na sequência.');}catch(e){msg(e);}};
el('load-normal').onclick=async()=>{try{if(!scene)throw Error('Prévia não pronta.');if(scene.game.renderer.type!==Phaser.WEBGL)throw Error('Normal map requer WebGL.');const files=['diffuse','normal-map'].map(id=>el<HTMLInputElement>(id).files?.[0]);if(files.some(f=>!f||f.size>12*1024*1024))throw Error('Selecione duas imagens até 12 MB.');const imgs=await Promise.all(files.map(async f=>{const url=URL.createObjectURL(f!),img=new Image();try{img.src=url;await img.decode();return img;}finally{URL.revokeObjectURL(url);}}));if(imgs[0].width!==imgs[1].width||imgs[0].height!==imgs[1].height||imgs[0].width*imgs[0].height>4_194_304)throw Error('Imagens devem ter dimensões idênticas e até 4 milhões de pixels.');scene.sampleMaterial(imgs[0],imgs[1]);
 const id=el<HTMLInputElement>('material-id').value;
 if(library){if(!/^[a-z][a-z0-9_-]{0,99}$/.test(id))throw Error('ID de material inválido.');for(const [i,f] of files.entries())await keep('materials',id+(i?'.normal':'')+(f!.type==='image/webp'?'.webp':'.png'),f!);}
 msg('Material normal carregado. Use luz pontual e ambiente escuro.');}catch(e){msg(e);}};
el('auto-pan').onclick=()=>{if(scene)el('auto-pan').textContent=scene.togglePan()?'Parar deslocamento automático':'Deslocamento automático';};
el('bench-report').onclick=()=>{if(!scene)return;const blob=new Blob([JSON.stringify(scene.report(),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob);h('a',{href:url,download:'freedom-benchmark.json'}).click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
el('move-target').onclick=()=>{if(!scene)return;const p=scene.position(String(draft.entityId??ctx.entityIds[0]));if(p)p.x+=project.scene.tileSize;};
el('save-scene').hidden=false;el('startup-wrap').hidden=!embedded;
el('save-scene').onclick=()=>{try{onSave(recipe(steps),el<HTMLInputElement>('startup').checked);msg('Receita salva.');}catch(e){msg(e);}};
el('play').onclick=()=>void run(structuredClone(steps));el('cancel').onclick=()=>runner.cancel();el('clear').onclick=()=>void run([{action:'fx.clear'}]);
el('export').onclick=()=>{try{const r=recipe(steps),url=URL.createObjectURL(new Blob([JSON.stringify([r],null,2)+'\n'],{type:'application/json'}));const a=h('a',{href:url,download:r.id+'.json'});a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){msg(e);}};
el<HTMLInputElement>('import').onchange=async e=>{try{const f=(e.target as HTMLInputElement).files?.[0];if(!f)return;if(f.size>1000000)throw Error('JSON grande demais');const raw=JSON.parse(await f.text()),r=Array.isArray(raw)&&raw.length===1?raw[0]:raw;validateRecipe(r,ctx.entityIds);if(r.steps.some(s=>!allowed.has(s.action)))throw Error('Ação não suportada na prévia.');steps=structuredClone(r.steps);el<HTMLInputElement>('recipe-id').value=r.id;fields();sequence();msg('Receita importada.');}catch(error){msg(error);}};
el('load-audio').onclick=async()=>{if(loadingAudio)return;loadingAudio=true;try{
 const f=el<HTMLInputElement>('audio-file').files?.[0],id=el<HTMLInputElement>('cue').value;
 if(!scene||!f)throw Error('Selecione um arquivo de áudio.');if(!/^[a-z][a-z0-9_-]{0,99}$/.test(id))throw Error('ID inválido.');
 if(audioIds.has(id))throw Error('ID já carregado. Use outro.');if(audioIds.size>=12||f.size>12*1024*1024)throw Error('Máximo de 12 arquivos, 12 MB por arquivo.');
 const manager=scene.sound;if(!(manager instanceof Phaser.Sound.WebAudioSoundManager))throw Error('Importação local requer Web Audio.');
 await manager.context.resume();const buffer=await manager.context.decodeAudioData(await f.arrayBuffer());
 if(buffer.duration>180||decodedSamples+buffer.length*buffer.numberOfChannels>18000000)throw Error('Áudio longo demais para a prévia (máximo 3 min / 18 milhões de amostras).');
 scene.cache.audio.add(id,buffer);decodedSamples+=buffer.length*buffer.numberOfChannels;audioIds.add(id);el('audio-list').textContent='Disponíveis: '+[...audioIds].join(', ');
 const extension=/\.(ogg|mp3|wav|m4a)$/i.exec(f.name)?.[1]?.toLowerCase();
 if(library&&extension)await keep('audio',id+'.'+extension,f);
 msg('Áudio carregado: '+id);
 }catch(e){msg(e);}finally{loadingAudio=false;}};
Object.assign(window,{freedomPreview:()=>scene&&{layers:scene.layers(),effects:scene.fx.stats}});
}
