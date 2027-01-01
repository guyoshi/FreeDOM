/** Sounds of the game itself. The files are temporary (synthesized): replace a .wav in
 *  Projects/<id>/media/audio/jogo keeping its name, or point the line here to another file. */
import {loadAudioPrefs} from '../core/audio-prefs.ts';
import {sfxEnabled} from './sfx.ts';
import {rumble} from '../runtime-phaser/rumble.ts';
import {mediaUrl} from '../runtime-phaser/game-media.ts';
import {PASSO_AGUA} from './passo-agua.ts';

const file=(name:string)=>'audio/jogo/'+name+'.wav';
export const GAME_SOUNDS={
  ordem:{src:file('ordem'),volume:.5},falta:{src:file('falta'),volume:.7},coletar:{src:file('coletar'),volume:.45},
  colocar:{src:file('colocar'),volume:.7},apagar:{src:file('apagar'),volume:.6},
  'por-caminho':{src:file('por-caminho'),volume:.6},'por-grama':{src:file('por-grama'),volume:.55},
  // Footsteps stay quiet: they are scaled again by how close the camera is.
  'passo-terra':{src:file('passo-terra'),volume:.3},'passo-grama':{src:file('passo-grama'),volume:.26},'passo-grama-alta':{src:file('passo-grama-alta'),volume:.26},
  'passo-areia':{src:file('passo-areia'),volume:.26},'passo-madeira':{src:file('passo-madeira'),volume:.32},
  // Real CC0 recording (Breviceps, Freesound 450621), kept very low: a wet foot, not a splash.
  'passo-agua':{src:PASSO_AGUA,volume:.12},clique:{src:'audio/clique.ogg',volume:.5},
  machado:{src:file('machado'),volume:.7},picareta:{src:file('picareta'),volume:.55},enxada:{src:file('enxada'),volume:.65},
  regar:{src:file('regar'),volume:.45},martelo:{src:file('martelo'),volume:.6},cozinhar:{src:'audio/jogo/cozinhar.wav',volume:.6},comer:{src:'audio/jogo/comer.wav',volume:.6},trabalho:{src:file('trabalho'),volume:.4},
  'arvore-cai':{src:file('arvore-cai'),volume:.8},lancar:{src:file('lancar'),volume:.55},puxar:{src:file('puxar'),volume:.6},
  escapou:{src:file('escapou'),volume:.5},
  'moeda-ganha':{src:file('moeda-ganha'),volume:.6},'moeda-gasta':{src:file('moeda-gasta'),volume:.6},
  'concha-ganha':{src:file('concha-ganha'),volume:.6},'concha-pegar':{src:file('concha-pegar'),volume:.7},'concha-gasta':{src:file('concha-gasta'),volume:.6}
} as const;
export type GameSound=keyof typeof GAME_SOUNDS;
/** Interaction id to the sound of one stroke of that work. */
export const WORK_SOUNDS:Record<string,GameSound>={cortavel:'machado',mineravel:'picareta',preparar:'enxada',regar:'regar',construir:'martelo'};
/** One stroke per loop of the tool animation. */
const STROKE=600;

export function createGameSfx(enabled=true){
  // Sem o módulo de áudio no projeto: nada toca e nenhum arquivo é baixado.
  if(!enabled)return {
    play:(_name:GameSound,_gap=70,_key='',_level=1)=>{},
    tune:(_src:string)=>{},
    work:(_id:string,_interaction:string)=>{},
    step:(_id:string,_surface:'terra'|'grama'|'grama-alta'|'areia'|'madeira'|'agua',_level:number)=>{},
    eat:(_id:string)=>{},
    fishing:(_id:string,_phase:string|undefined)=>{}
  };
  const last=new Map<string,number>(),phases=new Map<string,string>();
  /** `key` separates the rhythm of different characters; `gap` keeps bursts from piling up. */
  const play=(name:GameSound,gap=70,key:string=name,level=1)=>{
    const now=performance.now();if(now-(last.get(key)??-gap)<gap)return;last.set(key,now);
    rumble(name);
    if(typeof Audio==='undefined'||!sfxEnabled())return;
    const prefs=loadAudioPrefs(localStorage),sound=new Audio(mediaUrl(GAME_SOUNDS[name].src));
    sound.volume=GAME_SOUNDS[name].volume*prefs.master*prefs.sfx*level*(.88+Math.random()*.12);
    // Each time a little higher or lower, so strokes and steps do not sound stamped.
    sound.preservesPitch=false;sound.playbackRate=.92+Math.random()*.16;
    // Browsers refuse sound before the first click; that is not an error of the game.
    void sound.play().catch(()=>{});
  };
  return {
    play,
    /** A resident's own tune, once and low. */
    tune(src:string){
      if(typeof Audio==='undefined'||!sfxEnabled())return;
      const prefs=loadAudioPrefs(localStorage),sound=new Audio(mediaUrl(src));
      sound.volume=.35*prefs.master*prefs.sfx;void sound.play().catch(()=>{});
    },
    /** Call while the game runs: who is working, and what each fishing character is doing. */
    work(id:string,interaction:string){play(interaction.startsWith('receita-')?'cozinhar':WORK_SOUNDS[interaction]??'trabalho',STROKE,'work:'+id);},
    /** One footstep of a walking resident; `level` 0..1 is how close the player is looking. */
    step(id:string,surface:'terra'|'grama'|'grama-alta'|'areia'|'madeira'|'agua',level:number){if(level>.02)play(('passo-'+surface) as GameSound,300,'step:'+id,Math.min(1,level));},
    eat(id:string){play('comer',500,'eat:'+id);},
    fishing(id:string,phase:string|undefined){
      if(phases.get(id)===phase)return;
      if(phase)phases.set(id,phase);else phases.delete(id);
      if(phase==='cast')play('lancar');else if(phase==='reel')play('puxar');
    }
  };
}
