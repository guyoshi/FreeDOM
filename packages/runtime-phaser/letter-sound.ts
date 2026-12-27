/** Short synthesised tick for each written letter. Follows the player's voice volume. */
import {loadAudioPrefs} from '../core/audio-prefs.ts';
import type {Look} from '../core/ui.ts';
const tones={soft:{wave:'sine',hz:520,volume:.05},blip:{wave:'square',hz:440,volume:.025},retro:{wave:'square',hz:880,volume:.02},type:{wave:'triangle',hz:1500,volume:.04}} as const;
let context:AudioContext|undefined,last=0;
export function letterSound(kind:Look['sound']){
  if(kind==='none'||typeof AudioContext==='undefined')return;
  const now=performance.now();if(now-last<55)return;last=now;
  context??=new AudioContext();if(context.state==='suspended')void context.resume();
  const prefs=loadAudioPrefs(localStorage),tone=tones[kind],volume=tone.volume*prefs.master*prefs.voice;if(!volume)return;
  const osc=context.createOscillator(),gain=context.createGain(),at=context.currentTime;
  osc.type=tone.wave;osc.frequency.value=tone.hz*(.95+Math.random()*.1);
  gain.gain.setValueAtTime(volume,at);gain.gain.exponentialRampToValueAtTime(.0001,at+.05);
  osc.connect(gain).connect(context.destination);osc.start(at);osc.stop(at+.06);
}
