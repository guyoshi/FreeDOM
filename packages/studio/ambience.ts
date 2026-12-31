/** The looping sounds of the world (crickets, sea, river, fire, waterfall). Each level moves slowly towards
 *  its target, so day turns into night as a crossfade, and the music follows the same clock. */
import {loadAudioPrefs} from '../core/audio-prefs.ts';
import type {Soundscape} from '../core/soundscape.ts';
import {fadeGain,setMusicLevel,setMusicMuffle} from './game-music.ts';
import {routeMuffled,setMuffle} from './muffled-audio.ts';

const LOOPS={crickets:{src:'audio/amb/grilos.ogg',volume:.7},nature:{src:'audio/amb/floresta-dia.ogg',volume:.32},sea:{src:'audio/amb/mar.ogg',volume:.5},river:{src:'audio/amb/rio.ogg',volume:.45},fire:{src:'audio/amb/fogueira.ogg',volume:.55},waterfall:{src:'audio/amb/cachoeira.ogg',volume:.65}} as const;
/** Seconds each pass of a loop fades into the next, so the join is never heard. */
const LOOP_FADE=3;
type Loop=keyof typeof LOOPS;
export const AMBIENCE_LOOPS:{id:Loop;label:string}[]=[
  {id:'crickets',label:'Grilos'},{id:'nature',label:'Natureza'},
  {id:'sea',label:'Mar'},{id:'river',label:'Rio'},
  {id:'fire',label:'Fogueira'},{id:'waterfall',label:'Cachoeira'}];
export type AmbienceMode='normal'|'solo'|'mudo';
/** Seconds of a whole crossfade between day and night, and of the sounds of places. */
const NIGHTFALL=8,NEARBY=1.5;
export function createAmbience(){
  const voices=new Map<Loop,HTMLAudioElement[]>(),level:Record<Loop,number>={crickets:0,nature:0,sea:0,river:0,fire:0,waterfall:0};
  let music=1,first=true,muffled=1;
  const modes=new Map<Loop,AmbienceMode>();
  const move=(from:number,to:number,step:number)=>from+Math.sign(to-from)*Math.min(Math.abs(to-from),step);
  const hush=()=>{for(const list of voices.values())for(const v of list)v.pause();};
  return {
    /** Modo DEV: solo/mudo per loop; normal restores the soundscape. */
    setMode(id:string,mode:AmbienceMode){modes.set(id as Loop,mode);},
    mode(id:string):AmbienceMode{return modes.get(id as Loop)??'normal';},
    /** `muffle` below 1 keeps the world audible in the background, muffled
     * under the pause menu, instead of hushing it like the time pause does.
     * `clarity` drives the low-pass filter: 1 open air, lower behind walls. */
    update(seconds:number,target:Soundscape,paused=false,muffle=1,clarity=1){
      if(typeof Audio==='undefined')return;
      if(paused){hush();return;}
      setMuffle(clarity);
      muffled=first?muffle:move(muffled,muffle,seconds*2);
      // A game that opens at night starts at night, without playing the day first.
      music=first?target.music:move(music,target.music,seconds/NIGHTFALL);
      setMusicLevel(music*muffled);setMusicMuffle(muffled);
      const prefs=loadAudioPrefs(localStorage);
      const solo=[...modes].some(([,m])=>m==='solo');
      for(const id of Object.keys(LOOPS) as Loop[]){
        const mode=modes.get(id)??'normal';
        const wanted=mode==='mudo'||solo&&mode!=='solo'?0:mode==='solo'?1:target[id];
        level[id]=first?wanted:move(level[id],wanted,seconds/(id==='crickets'||id==='nature'?NIGHTFALL:NEARBY));
        let list=(voices.get(id)??[]).filter(v=>!v.ended);
        const volume=Math.max(0,Math.min(1,LOOPS[id].volume*level[id]*muffled*prefs.master*prefs.ambience));
        if(volume<=.001){for(const v of list)v.pause();voices.set(id,list);continue;}
        // Two passes overlap at the join, each fading out as the next fades in.
        const last=list.at(-1);
        if(!last||list.length<2&&last.duration>0&&last.duration-last.currentTime<=LOOP_FADE){const next=new Audio(LOOPS[id].src);routeMuffled(next);next.volume=0;list.push(next);}
        voices.set(id,list);
        for(const v of list){
          v.volume=volume*fadeGain(v.currentTime,v.duration,LOOP_FADE);
          // Refused until the first click: tried again on the next turn.
          if(v.paused&&!v.ended)void v.play()?.catch(()=>{});
        }
      }
      first=false;
    },
    stop(){hush();setMusicLevel(1);setMusicMuffle(1);setMuffle(1);}
  };
}
