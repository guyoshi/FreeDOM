/** Editor feedback sounds, synthesized with WebAudio (no audio files). */
import {loadAudioPrefs} from '../core/audio-prefs.ts';
export type Sfx='earth'|'pop'|'puff'|'start'|'notice'|'discovery';
/** The two notification cues, kept subtle on purpose (creator, 01/01/2027):
 *  `notice` is a spoon tapped on a glass — one bright ping whose partials are
 *  inharmonic, like real glass, with a tiny contact click. `discovery` is a
 *  soft piano: exactly two notes (C5, then G5) with decaying harmonics.
 *  Peaks stay low; the player's master/sfx volumes scale them further. */
export const NOTICE_SOUNDS={
  glass:{base:2637,partials:[{ratio:1,peak:.055,length:.5},{ratio:2.76,peak:.02,length:.28},{ratio:5.4,peak:.008,length:.15}],clickPeak:.015},
  piano:{notes:[523.25,783.99],gap:.16,partials:[{ratio:1,peak:.085,length:1.4},{ratio:2,peak:.032,length:.9},{ratio:3,peak:.014,length:.55},{ratio:4,peak:.006,length:.35}]}
} as const;
const KEY='freedom:sfx';
let context:AudioContext|null=null,noise:AudioBuffer|null=null;
const lastAt:Partial<Record<Sfx,number>>={};
export const sfxEnabled=()=>localStorage.getItem(KEY)!=='off';
export const setSfxEnabled=(on:boolean)=>localStorage.setItem(KEY,on?'on':'off');

const envelope=(c:AudioContext,at:number,peak:number,attack:number,length:number)=>{
  const g=c.createGain();g.gain.setValueAtTime(.0001,at);
  g.gain.exponentialRampToValueAtTime(peak,at+attack);g.gain.exponentialRampToValueAtTime(.0001,at+length);
  g.connect(c.destination);return g;
};
const burst=(c:AudioContext,at:number,type:BiquadFilterType,from:number,to:number,peak:number,attack:number,length:number)=>{
  if(!noise){noise=c.createBuffer(1,c.sampleRate/2,c.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;}
  const src=c.createBufferSource();src.buffer=noise;
  const f=c.createBiquadFilter();f.type=type;f.frequency.setValueAtTime(from,at);f.frequency.exponentialRampToValueAtTime(to,at+length);
  src.connect(f).connect(envelope(c,at,peak,attack,length));
  src.start(at,Math.random()*.2,length+.02);
};
const tone=(c:AudioContext,at:number,from:number,to:number,peak:number,length:number)=>{
  const o=c.createOscillator();o.type='sine';o.frequency.setValueAtTime(from,at);o.frequency.exponentialRampToValueAtTime(to,at+length*.6);
  o.connect(envelope(c,at,peak,.008,length));o.start(at);o.stop(at+length+.02);
};
/** One struck partial: near-instant attack, long exponential decay. */
const struck=(c:AudioContext,at:number,hz:number,peak:number,length:number)=>{
  const o=c.createOscillator();o.type='sine';o.frequency.value=hz;
  o.connect(envelope(c,at,peak,.003,length));o.start(at);o.stop(at+length+.02);
};

export function sfx(kind:Sfx){
  if(!sfxEnabled()||typeof AudioContext==='undefined')return;
  const now=performance.now();if(now-(lastAt[kind]??0)<70)return;lastAt[kind]=now;
  context??=new AudioContext();const c=context;if(c.state==='suspended')void c.resume();
  const at=c.currentTime+.005,v=.9+Math.random()*.2; // slight variation so dragging is not tiring
  if(kind==='earth'){ // soft thud with two grains of dirt
    tone(c,at,130*v,70*v,.14,.09);
    burst(c,at,'lowpass',900*v,300,.22,.004,.09);
    burst(c,at+.035,'bandpass',650*v,400,.12,.003,.06);
  }else if(kind==='pop')tone(c,at,330*v,720*v,.12,.09);
  else if(kind==='start'){ // title start: two warm notes over a soft wave, ~0.7s
    burst(c,at,'bandpass',500,1400,.05,.12,.6);
    tone(c,at,659.25,659.25,.11,.45);
    tone(c,at+.1,987.77,987.77,.1,.55);
    tone(c,at+.1,1975.5,1975.5,.025,.3);
  }
  else if(kind==='notice'||kind==='discovery'){
    const prefs=loadAudioPrefs(localStorage),vol=prefs.master*prefs.sfx;
    if(vol<=0)return;
    if(kind==='notice'){ // spoon on a glass: contact click, then the ping
      const {base,partials,clickPeak}=NOTICE_SOUNDS.glass;
      burst(c,at,'highpass',6000,9000,clickPeak*vol,.001,.03);
      for(const p of partials)struck(c,at,base*p.ratio*v,p.peak*vol,p.length);
    }else{ // discovery popup: two soft piano notes, nothing more
      const {notes,gap,partials}=NOTICE_SOUNDS.piano;
      notes.forEach((hz,i)=>{
        for(const p of partials)struck(c,at+i*gap,hz*p.ratio,p.peak*vol,p.length);
      });
    }
  }
  else burst(c,at,'bandpass',1800*v,280,.16,.03,.24);
}

/** Small cloud where something was erased (viewport coordinates). */
export function puffAt(x:number,y:number){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const el=document.createElement('div');el.className='puff';el.style.left=x+'px';el.style.top=y+'px';
  el.append(...Array.from({length:6},(_,i)=>{const p=document.createElement('i');p.style.setProperty('--a',i*60+'deg');return p;}));
  document.body.append(el);setTimeout(()=>el.remove(),400);
}
