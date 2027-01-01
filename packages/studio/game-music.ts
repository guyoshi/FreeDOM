/** Background music of a project: one track that repeats, each pass fading into the next,
 *  or looping seamlessly with no crossfade when crossfadeMs is 0. */
import {loadAudioPrefs} from '../core/audio-prefs.ts';

import {mediaUrl} from '../runtime-phaser/game-media.ts';
import {routeMuffled} from './muffled-audio.ts';
export type MusicTrack={src:string;volume:number;crossfadeMs:number};
let track:MusicTrack|undefined,voices:HTMLAudioElement[]=[],timer:ReturnType<typeof setInterval>|undefined,stopping:ReturnType<typeof setTimeout>|undefined,dim=1,muffle=1;
/** Módulo de áudio do projeto: desligado, nada toca e nenhum arquivo é baixado. */
let musicOn=true;
export function setMusicEnabled(on:boolean){musicOn=on;if(!on){halt();stopEventMusic();}}
const clamp01=(value:number)=>Math.max(0,Math.min(1,value));
/** How much of the music is heard: the night turns it off and the morning brings it back. */
export function setMusicLevel(value:number){dim=clamp01(value);}
/** Menu/inside muffling alone, without the night: the event track hears this but not the night. */
export function setMusicMuffle(value:number){muffle=clamp01(value);}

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
  // No crossfade means one voice looping by itself, never a second pass over
  // the first: extras left from an earlier setting are silenced and dropped,
  // and every voice's loop flag follows the current setting.
  if(fade<=0&&voices.length>1){for(const v of voices.slice(1))v.pause();voices=voices.slice(0,1);}
  for(const v of voices)v.loop=fade<=0;
  // Silent means stopped: the track carries on from here in the morning.
  if(dim<=0){for(const v of voices)v.pause();return;}
  const last=voices.at(-1);
  // A new pass only starts for a real crossfade, or to replace a voice that ended.
  if(!last||fade>0&&voices.length<2&&last.duration>0&&last.duration-last.currentTime<=fade){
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
  if(!musicOn||typeof Audio==='undefined')return;
  if(!wanted){halt();return;}
  if(track?.src===wanted.src){track=wanted;return;}
  halt();track=wanted;timer=setInterval(tick,100);tick();
}
/** Deferred: a redraw of the same view asks for the music again right away and it carries on. */
export function stopMusic(){clearTimeout(stopping);stopping=setTimeout(halt,0);}

/** Event music (the shooting-star shower): one play per night, no loop. It fades in
 *  slowly, fades out over its last seconds, and if the sky closes or dawn comes first
 *  it leaves with a slow fade instead of a cut. The night silence does not dim it:
 *  breaking that silence is the point. Volumes and the pause menu still apply. */
export const EVENT_FADE_IN=4,EVENT_FADE_OUT=10,EVENT_LEAVE_FADE=8;
/** Gain of an event pass: equal-power rise at the start, slow fall at the end. */
export function eventMusicGain(at:number,length:number){
  const rise=Math.sin(clamp01(at/EVENT_FADE_IN)*Math.PI/2);
  const fall=length>0?Math.sin(clamp01((length-at)/EVENT_FADE_OUT)*Math.PI/2):1;
  return Math.min(rise,fall);
}
let eventVoice:HTMLAudioElement|undefined,eventTrack:MusicTrack|undefined,eventTimer:ReturnType<typeof setInterval>|undefined;
let eventActive=false,eventPaused=false,eventLeaving=1,eventPlayedKey='';
function eventTick(){
  const voice=eventVoice;if(!voice||!eventTrack)return;
  if(voice.ended){stopEventMusic();return;}
  if(eventPaused){voice.pause();return;}
  if(!eventActive){
    eventLeaving-=0.1/EVENT_LEAVE_FADE;
    if(eventLeaving<=0){stopEventMusic();return;}
  }else eventLeaving=Math.min(1,eventLeaving+0.1/EVENT_LEAVE_FADE);
  const prefs=loadAudioPrefs(localStorage);
  voice.volume=clamp01(eventTrack.volume*prefs.master*prefs.music*muffle*eventMusicGain(voice.currentTime,voice.duration)*Math.sin(clamp01(eventLeaving)*Math.PI/2));
  // Browsers refuse sound before the first click: try again on the next tick.
  if(voice.paused)void voice.play()?.catch(()=>{});
}
/** Called every frame with whether the event is on; `key` names the night, so the
 *  track never repeats in the same night, even if the sky clears again. */
export function updateEventMusic(wanted:MusicTrack|undefined,active:boolean,key:string,paused=false){
  if(!musicOn)return;
  eventPaused=paused;
  if(!wanted){if(eventVoice)stopEventMusic();eventActive=false;return;}
  eventActive=active;
  if(active&&!eventVoice&&eventPlayedKey!==key&&!paused&&typeof Audio!=='undefined'){
    eventPlayedKey=key;eventTrack=wanted;eventLeaving=1;
    eventVoice=new Audio(mediaUrl(wanted.src));routeMuffled(eventVoice);
    eventVoice.loop=false;eventVoice.volume=0;
    clearInterval(eventTimer);eventTimer=setInterval(eventTick,100);
  }
}
/** Leaving the game stops the voice; the played night stays played. */
export function stopEventMusic(){
  clearInterval(eventTimer);eventTimer=undefined;
  eventVoice?.pause();eventVoice=undefined;eventTrack=undefined;eventActive=false;eventLeaving=1;
}
