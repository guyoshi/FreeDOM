/** Sounds of the game itself. The files are temporary (synthesized): replace a .wav in
 *  public/audio/jogo keeping its name, or point the line here to another file. */
import {loadAudioPrefs} from '../core/audio-prefs.ts';
import {sfxEnabled} from './sfx.ts';
import {rumble} from '../runtime-phaser/rumble.ts';

const file=(name:string)=>'audio/jogo/'+name+'.wav';
export const GAME_SOUNDS={
  ordem:{src:file('ordem'),volume:.5},falta:{src:file('falta'),volume:.7},coletar:{src:file('coletar'),volume:.45},
  colocar:{src:file('colocar'),volume:.7},clique:{src:'audio/clique.ogg',volume:.5},
  machado:{src:file('machado'),volume:.7},picareta:{src:file('picareta'),volume:.55},enxada:{src:file('enxada'),volume:.65},
  regar:{src:file('regar'),volume:.45},martelo:{src:file('martelo'),volume:.6},cozinhar:{src:'audio/jogo/cozinhar.wav',volume:.6},comer:{src:'audio/jogo/comer.wav',volume:.6},trabalho:{src:file('trabalho'),volume:.4},
  'arvore-cai':{src:file('arvore-cai'),volume:.8},lancar:{src:file('lancar'),volume:.55},puxar:{src:file('puxar'),volume:.6},
  escapou:{src:file('escapou'),volume:.5},
  'moeda-ganha':{src:file('moeda-ganha'),volume:.6},'moeda-gasta':{src:file('moeda-gasta'),volume:.6},
  'concha-ganha':{src:file('concha-ganha'),volume:.6},'concha-gasta':{src:file('concha-gasta'),volume:.6}
} as const;
export type GameSound=keyof typeof GAME_SOUNDS;
/** Interaction id to the sound of one stroke of that work. */
export const WORK_SOUNDS:Record<string,GameSound>={cortavel:'machado',mineravel:'picareta',preparar:'enxada',regar:'regar',construir:'martelo'};
/** One stroke per loop of the tool animation. */
const STROKE=600;

export function createGameSfx(){
  const last=new Map<string,number>(),phases=new Map<string,string>();
  /** `key` separates the rhythm of different characters; `gap` keeps bursts from piling up. */
  const play=(name:GameSound,gap=70,key:string=name)=>{
    const now=performance.now();if(now-(last.get(key)??-gap)<gap)return;last.set(key,now);
    rumble(name);
    if(typeof Audio==='undefined'||!sfxEnabled())return;
    const prefs=loadAudioPrefs(localStorage),sound=new Audio(GAME_SOUNDS[name].src);
    sound.volume=GAME_SOUNDS[name].volume*prefs.master*prefs.sfx;
    // Browsers refuse sound before the first click; that is not an error of the game.
    void sound.play().catch(()=>{});
  };
  return {
    play,
    /** Call while the game runs: who is working, and what each fishing character is doing. */
    work(id:string,interaction:string){play(interaction.startsWith('receita-')?'cozinhar':WORK_SOUNDS[interaction]??'trabalho',STROKE,'work:'+id);},
    eat(id:string){play('comer',500,'eat:'+id);},
    fishing(id:string,phase:string|undefined){
      if(phases.get(id)===phase)return;
      if(phase)phases.set(id,phase);else phases.delete(id);
      if(phase==='cast')play('lancar');else if(phase==='reel')play('puxar');
    }
  };
}
