import Phaser from 'phaser';
import {Effects} from '../runtime-phaser/effects.ts';
import {cancellable} from '../runtime-phaser/cancellable.ts';
import {actionCatalogue,EventRunner,validateRecipe} from '../core/events.ts';
import type {EventPort,EventRecipe} from '../core/events.ts';
import {effectPresets,effectSchemas,effectLimits} from '../core/effects.ts';
import {newStep} from '../core/event-editor.ts';
import type {DraftStep} from '../core/event-editor.ts';
import {h,button} from './dom.ts';
const el=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const msg=(s:unknown)=>el('status').textContent=s instanceof Error?s.message:String(s);
const allowed=new Set([...Object.keys(effectSchemas),'lighting.ambient','camera.shake','camera.flash','transition.fade','particles.burst','wait']);
const catalogue=actionCatalogue().filter(a=>allowed.has(a.id));
const runner=new EventRunner();let scene:Lab|undefined,steps:DraftStep[]=[],draft:DraftStep;
const ctx={entityIds:['preview'],recipeIds:[]};
const audioIds=new Set<string>();let decodedSamples=0;let loadingAudio=false;
const labels:Record<string,string>={cueId:'ID do áudio',soundId:'Canal do som',bus:'Grupo',volume:'Volume (0–1)',loop:'Repetir',lightId:'ID da luz',x:'X (px)',y:'Y (px)',radius:'Raio (px)',color:'Cor',intensity:'Intensidade',weather:'Clima',filter:'Filtro',strength:'Força (0–1)',entityId:'Alvo',count:'Quantidade',durationMs:'Duração (ms)',direction:'Direção'};
class Lab extends Phaser.Scene{
 fx!:Effects;
 private lastMetrics=0;
 create(){
  this.fx=new Effects(this);
  const lit=this.fx.lightable.bind(this.fx);
  for(let y=0;y<14;y++)for(let x=0;x<20;x++){
   const water=x<2||y>11;
   lit(this.add.rectangle(x*32+16,y*32+16,32,32,water?0x397d91:(x+y)%2?0x83a96e:0x89b479));
  }
  lit(this.add.rectangle(320,232,230,100,0xc0ad86));
  lit(this.add.rectangle(320,170,122,100,0xc4a77b));
  lit(this.add.triangle(320,113,0,66,74,0,148,66,0xa65c42));
  lit(this.add.rectangle(320,184,26,45,0x6a4838));
  for(const [x,y] of [[120,110],[490,115],[480,300],[135,296]] as const){
   lit(this.add.rectangle(x,y+20,12,42,0x755938));lit(this.add.circle(x,y,31,0x345f46));lit(this.add.circle(x-10,y-9,20,0x52805a));
  }
  lit(this.add.circle(320,260,14,0xefc692));lit(this.add.circle(320,251,8,0x75543b));
  this.input.on('pointerdown',(p:Phaser.Input.Pointer)=>{if(draft?.action==='lighting.point'){draft.x=Math.round(p.worldX);draft.y=Math.round(p.worldY);fields(editing);}});
  scene=this;msg('Pronto.');
 }
 update(time:number){if(!this.fx||time-this.lastMetrics<250)return;this.lastMetrics=time;const s=this.fx.stats;el('metrics').textContent=`${Math.round(this.game.loop.actualFps)} FPS · ${s.lights}/${effectLimits.lights} luzes · ${s.weatherParticles}/${effectLimits.weatherParticles} partículas de clima · ${s.sounds}/${effectLimits.sounds} sons · ${s.filters} filtro`;}
}
new Phaser.Game({type:Phaser.AUTO,parent:'fx-game',width:640,height:448,scene:Lab,backgroundColor:'#397d91',render:{maxLights:effectLimits.lights}});
function port(s:Lab):EventPort{
 const v=s.fx.visuals;
 return {applyEffect:(e,signal)=>s.fx.apply(e,signal),setAmbientLight:c=>s.fx.ambient(c),
  shakeCamera:(ms,i,signal)=>v.shake(ms,i,signal),flashCamera:(ms,c,signal)=>v.flash(ms,c,signal),fadeCamera:(d,ms,c,signal)=>v.fade(d,ms,c,signal),
  burstParticles:(_e,n,c,signal)=>v.burst(320,260,n,c,signal),
  wait:(ms,signal)=>{let timer:Phaser.Time.TimerEvent|undefined;return cancellable(signal,done=>{timer=s.time.delayedCall(ms,done);},()=>timer?.remove(false));},
  showDialogue:async()=>{throw Error('Use o Studio para diálogos.');},focusCamera:async()=>{throw Error('Use o Studio para câmera narrativa.');},resetCamera:async()=>{},
  finish:outcome=>{if(outcome!=='completed')v.resetTransient();}
 };
}
function recipe(list:DraftStep[]):EventRecipe{
 const r={id:el<HTMLInputElement>('recipe-id').value,steps:list};if(list.some(s=>!allowed.has(s.action)))throw Error('Ação não suportada nesta prévia; use o Studio.');
 validateRecipe(r);return r;
}
async function run(list:DraftStep[]){
 if(!scene||runner.active)return;try{const r=recipe(list);await runner.run(r,port(scene));msg('Sequência concluída.');}catch(e){msg(e);}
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
  if(p.enum){const select=h('select',{},...p.enum.map(v=>h('option',{value:v,textContent:v})));select.value=String(draft[name]);select.onchange=()=>set(select.value);input=select;}
  else if(p.type==='boolean'){const check=h('input',{type:'checkbox',checked:!!draft[name]});check.onchange=()=>set(check.checked);input=check;}
  else{const num=p.type==='number'||p.type==='integer';const field=h('input',{type:name==='color'?'color':num?'number':'text',value:String(draft[name]??''),step:p.type==='integer'?'1':'any',min:String(p.minimum??''),max:String(p.maximum??'')});field.oninput=()=>set(num?field.valueAsNumber:field.value);input=field;}
  nodes.push(h('label',{},labels[name]??name,input));
 }
 el('fields').replaceChildren(...nodes);el('add-action').textContent=index===undefined?'Adicionar à sequência':'Salvar alteração';
}
const action=el<HTMLSelectElement>('action');action.replaceChildren(...catalogue.map(c=>h('option',{value:c.id,textContent:c.id})));action.value='lighting.point';
const changeAction=()=>{draft=newStep(action.value,ctx);if(draft.action==='lighting.point')draft.intensity=1.5;fields();};action.onchange=changeAction;changeAction();
const presets=effectPresets(),preset=el<HTMLSelectElement>('preset');preset.replaceChildren(...presets.map((p,i)=>h('option',{value:String(i),textContent:['Dia / limpar','Noite com lanterna','Chuva','Neve','Memória sépia'][i]})));
el('load-preset').onclick=()=>{const p=presets[Number(preset.value)];steps=structuredClone(p.steps) as unknown as DraftStep[];el<HTMLInputElement>('recipe-id').value=p.id;fields();sequence();msg('Preset carregado.');};
el('test-action').onclick=()=>void run([structuredClone(draft)]);
el('add-action').onclick=()=>{try{recipe([draft]);if(editing===undefined){if(steps.length>=100)throw Error('Limite de 100 ações');steps.push(structuredClone(draft));}else steps[editing]=structuredClone(draft);sequence();fields();msg('Ação salva na sequência.');}catch(e){msg(e);}};
el('play').onclick=()=>void run(structuredClone(steps));el('cancel').onclick=()=>runner.cancel();el('clear').onclick=()=>void run([{action:'fx.clear'}]);
el('export').onclick=()=>{try{const r=recipe(steps),url=URL.createObjectURL(new Blob([JSON.stringify([r],null,2)+'\n'],{type:'application/json'}));const a=h('a',{href:url,download:r.id+'.json'});a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){msg(e);}};
el<HTMLInputElement>('import').onchange=async e=>{try{const f=(e.target as HTMLInputElement).files?.[0];if(!f)return;if(f.size>1000000)throw Error('JSON grande demais');const raw=JSON.parse(await f.text()),r=Array.isArray(raw)&&raw.length===1?raw[0]:raw;validateRecipe(r);if(r.steps.some(s=>!allowed.has(s.action)))throw Error('Ação não suportada na prévia.');steps=structuredClone(r.steps);el<HTMLInputElement>('recipe-id').value=r.id;fields();sequence();msg('Receita importada.');}catch(error){msg(error);}};
el('load-audio').onclick=async()=>{if(loadingAudio)return;loadingAudio=true;try{
 const f=el<HTMLInputElement>('audio-file').files?.[0],id=el<HTMLInputElement>('cue').value;
 if(!scene||!f)throw Error('Selecione um arquivo de áudio.');if(!/^[a-z][a-z0-9_-]{0,99}$/.test(id))throw Error('ID inválido.');
 if(audioIds.has(id))throw Error('ID já carregado. Use outro.');if(audioIds.size>=12||f.size>12*1024*1024)throw Error('Máximo de 12 arquivos, 12 MB por arquivo.');
 const manager=scene.sound;if(!(manager instanceof Phaser.Sound.WebAudioSoundManager))throw Error('Importação local requer Web Audio.');
 await manager.context.resume();const buffer=await manager.context.decodeAudioData(await f.arrayBuffer());
 if(buffer.duration>180||decodedSamples+buffer.length*buffer.numberOfChannels>18000000)throw Error('Áudio longo demais para a prévia (máximo 3 min / 18 milhões de amostras).');
 scene.cache.audio.add(id,buffer);decodedSamples+=buffer.length*buffer.numberOfChannels;audioIds.add(id);el('audio-list').textContent='Disponíveis: '+[...audioIds].join(', ');msg('Áudio carregado: '+id);
 }catch(e){msg(e);}finally{loadingAudio=false;}};
