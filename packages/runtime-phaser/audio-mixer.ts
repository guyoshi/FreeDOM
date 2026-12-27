import Phaser from 'phaser';
import {defaultMix,effectLimits,mixedVolume} from '../core/effects.ts';
import type {AudioBus,AudioMix,EffectStep} from '../core/effects.ts';
import {effectiveMix,loadAudioPrefs,saveAudioPrefs} from '../core/audio-prefs.ts';
const storage=()=>{try{return localStorage;}catch{return undefined;}};
type Sound=Phaser.Sound.WebAudioSound|Phaser.Sound.HTML5AudioSound;
type Slot={sound:Sound,bus:AudioBus,volume:number,gain:number,owner?:Phaser.Scene};
type Play=Extract<EffectStep,{action:'audio.play'}>;
type Crossfade=Extract<EffectStep,{action:'audio.crossfade'}>;
const mixers=new WeakMap<Phaser.Game,AudioMixer>();
export function gameMixer(scene:Phaser.Scene){let m=mixers.get(scene.game);if(!m){m=new AudioMixer(scene.game);mixers.set(scene.game,m);}return m;}
/** One shared mixer per game; only music/ambience loops survive scene shutdown. */
export class AudioMixer{
 private slots=new Map<string,Slot>();
 private fades=new Map<string,{next:Slot,cancel:()=>void}>();
 private mix=defaultMix();
 private prefs=loadAudioPrefs(storage());
 constructor(private game:Phaser.Game){game.events.once(Phaser.Core.Events.DESTROY,()=>this.clear());}
 get count(){return this.slots.size+this.fades.size;}
 private apply(slot:Slot){slot.sound.setVolume(this.volumeOf(slot.bus,slot.volume)*slot.gain);}
 private make(scene:Phaser.Scene,cueId:string,bus:AudioBus,volume:number,loop:boolean,gain:number):Slot{
  if(!scene.cache.audio.exists(cueId))throw Error('Áudio não carregado: '+cueId);
  const sound=scene.sound.add(cueId,{volume:this.volumeOf(bus,volume)*gain,loop}) as Sound;
  const slot={sound,bus,volume,gain,owner:loop&&(bus==='music'||bus==='ambience')?undefined:scene};
  if(!sound.play()){sound.destroy();throw Error('Não foi possível iniciar o áudio. Verifique o arquivo e a interação.');}
  return slot;
 }
 private install(id:string,slot:Slot){this.slots.set(id,slot);slot.sound.once(Phaser.Sound.Events.COMPLETE,()=>{if(this.slots.get(id)===slot)this.stop(id);});}
 play(scene:Phaser.Scene,e:Play){
  if(this.fades.has(e.soundId))throw Error('Crossfade em andamento neste slot.');
  if(!this.slots.has(e.soundId)&&this.count>=effectLimits.sounds)throw Error('Limite de sons atingido.');
  const old=this.slots.get(e.soundId);
  const slot=this.make(scene,e.cueId,e.bus,e.volume,e.loop,1);if(old)old.sound.destroy();this.install(e.soundId,slot);
 }
 stop(id:string){this.fades.get(id)?.cancel();const slot=this.slots.get(id);if(slot){this.slots.delete(id);slot.sound.destroy();}}
 private volumeOf(bus:AudioBus,volume:number){return mixedVolume(effectiveMix(this.mix,this.prefs),bus,volume);}
 private refresh(){for(const slot of this.slots.values())this.apply(slot);for(const {next} of this.fades.values())this.apply(next);}
 setMix(bus:keyof AudioMix,volume:number){this.mix[bus]=volume;this.refresh();}
 get preferences():AudioMix{return {...this.prefs};}
 /** Player settings, kept after closing the game. */
 setPreference(bus:keyof AudioMix,volume:number){this.prefs[bus]=Math.max(0,Math.min(1,volume));saveAudioPrefs(this.prefs,storage());this.refresh();}
 releaseOwner(scene:Phaser.Scene){for(const [id,slot] of this.slots)if(slot.owner===scene)this.stop(id);}
 clear(){for(const id of this.fades.keys())this.stop(id);for(const id of this.slots.keys())this.stop(id);this.mix=defaultMix();}
 async crossfade(scene:Phaser.Scene,e:Crossfade,signal?:AbortSignal):Promise<void>{
  signal?.throwIfAborted();if(this.fades.has(e.soundId))throw Error('Crossfade em andamento neste slot.');
  if(this.count>=effectLimits.sounds)throw Error('Limite de sons atingido.');
  const old=this.slots.get(e.soundId),next=this.make(scene,e.cueId,e.bus,e.volume,true,0);
  await new Promise<void>((resolve,reject)=>{
   let elapsed=0,finished=false;
   const detach=()=>{this.game.events.off(Phaser.Core.Events.STEP,step);signal?.removeEventListener('abort',cancel);this.fades.delete(e.soundId);};
   const cancel=()=>{if(finished)return;finished=true;detach();next.sound.destroy();if(old){old.gain=1;this.apply(old);}reject(signal?.reason??Error('Crossfade cancelado.'));};
   const step=(_time:number,delta:number)=>{
    elapsed+=delta;const p=Math.min(1,elapsed/e.durationMs);
    next.gain=Math.sin(p*Math.PI/2);this.apply(next);if(old){old.gain=Math.cos(p*Math.PI/2);this.apply(old);}
    if(p===1){finished=true;detach();old?.sound.destroy();this.install(e.soundId,next);resolve();}
   };
   this.fades.set(e.soundId,{next,cancel});signal?.addEventListener('abort',cancel,{once:true});this.game.events.on(Phaser.Core.Events.STEP,step);
  });
 }
}
