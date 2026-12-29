/** The looping sounds of the world (crickets, sea, river, fire). Each level moves slowly towards
 *  its target, so day turns into night as a crossfade, and the music follows the same clock. */
import {loadAudioPrefs} from '../core/audio-prefs.ts';
import type {Soundscape} from '../core/soundscape.ts';
import {setMusicLevel} from './game-music.ts';

const LOOPS={crickets:{src:'audio/amb/grilos.ogg',volume:.7},sea:{src:'audio/amb/mar.ogg',volume:.5},river:{src:'audio/amb/rio.ogg',volume:.45},fire:{src:'audio/amb/fogueira.ogg',volume:.55}} as const;
type Loop=keyof typeof LOOPS;
/** Seconds of a whole crossfade between day and night, and of the sounds of places. */
const NIGHTFALL=8,NEARBY=1.5;
export function createAmbience(){
  const voices=new Map<Loop,HTMLAudioElement>(),level:Record<Loop,number>={crickets:0,sea:0,river:0,fire:0};
  let music=1,first=true;
  const move=(from:number,to:number,step:number)=>from+Math.sign(to-from)*Math.min(Math.abs(to-from),step);
  const hush=()=>{for(const v of voices.values())v.pause();};
  return {
    update(seconds:number,target:Soundscape,paused=false){
      if(typeof Audio==='undefined')return;
      if(paused){hush();return;}
      // A game that opens at night starts at night, without playing the day first.
      music=first?target.music:move(music,target.music,seconds/NIGHTFALL);
      setMusicLevel(music);
      const prefs=loadAudioPrefs(localStorage);
      for(const id of Object.keys(LOOPS) as Loop[]){
        level[id]=first?target[id]:move(level[id],target[id],seconds/(id==='crickets'?NIGHTFALL:NEARBY));
        let v=voices.get(id);
        const volume=Math.max(0,Math.min(1,LOOPS[id].volume*level[id]*prefs.master*prefs.ambience));
        if(volume<=.001){v?.pause();continue;}
        if(!v){v=new Audio(LOOPS[id].src);v.loop=true;voices.set(id,v);}
        v.volume=volume;
        // Refused until the first click: tried again on the next turn.
        if(v.paused)void v.play()?.catch(()=>{});
      }
      first=false;
    },
    stop(){hush();setMusicLevel(1);}
  };
}
