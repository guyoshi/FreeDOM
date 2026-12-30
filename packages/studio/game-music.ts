/** Background music of a project: one track that repeats, each pass fading into the next,
 *  or looping seamlessly with no crossfade when crossfadeMs is 0. */
import {loadAudioPrefs} from '../core/audio-prefs.ts';

import {mediaUrl} from '../runtime-phaser/game-media.ts';
import {routeMuffled} from './muffled-audio.ts';
export type MusicTrack={src:string;volume:number;crossfadeMs:number};
let track:MusicTrack|undefined,voices:HTMLAudioElement[]=[],timer:ReturnType<typeof setInterval>|undefined,stopping:ReturnType<typeof setTimeout>|undefined,dim=1;
/** How much of the music is heard: the night turns it off and the morning brings it back. */
export function setMusicLevel(value:number){dim=Math.max(0,Math.min(1,value));}

/** Equal-power fade at both ends of a pass, so the overlap of two passes keeps the same loudness. */
export function fadeGain(at:number,length:number,fade:number){
  if(!(length>0)||fade<=0)return 1;
  const edge=Math.min(at,length-at)/Math.min(fade,length/2);
  return Math.sin(Math.max(0,Math.min(1,edge))*Math.PI/2);
}
function tick(){
  if(!track)return;
  const fade=track.crossfadeMs/1000;
  voices=voices.filter(v=>!v.ended);
  // Silent means stopped: the track carries on from here in the morning.
  if(dim<=0){for(const v of voices)v.pause();return;}
  const last=voices.at(-1);
  if(!last||voices.length<2&&last.duration>0&&last.duration-last.currentTime<=fade){
    const next=new Audio(mediaUrl(track.src));routeMuffled(next);next.volume=0;next.loop=fade<=0;voices.push(next);
  }
  const prefs=loadAudioPrefs(localStorage),level=track.volume*prefs.master*prefs.music*dim;
  for(const v of voices){
    v.volume=level*fadeGain(v.currentTime,v.duration,fade);
    // Browsers refuse sound before the first click: try again on the next tick.
    if(v.paused&&!v.ended)void v.play()?.catch(()=>{});
  }
}
function halt(){clearInterval(timer);timer=undefined;for(const v of voices)v.pause();voices=[];track=undefined;}
export function playMusic(wanted:MusicTrack|undefined){
  clearTimeout(stopping);
  if(typeof Audio==='undefined')return;
  if(!wanted){halt();return;}
  if(track?.src===wanted.src){track=wanted;return;}
  halt();track=wanted;timer=setInterval(tick,100);tick();
}
/** Deferred: a redraw of the same view asks for the music again right away and it carries on. */
export function stopMusic(){clearTimeout(stopping);stopping=setTimeout(halt,0);}
