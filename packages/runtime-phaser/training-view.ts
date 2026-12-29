/** The trades of a resident on the sheet: experience, points in the pocket and bars filled by holding. */
import {bar,button,div,el,span} from './ui-kit.ts';
import {loadAudioPrefs} from '../core/audio-prefs.ts';

export type HudTrade={id:string;name:string;level:number;max:boolean;talent:boolean;fill:number;size:number;room:number;missing:number};
export type HudTraining={xp:number;need:number;points:number;trades:HudTrade[]};
export type Pour={start:(id:string,trade:string)=>void;stop:()=>void;active:()=>boolean};
const STEP=2,EVERY=30;
/** The pitch follows how full the bar is, not how long the button has been down. */
export const pitchOf=(fill:number)=>220*Math.pow(4,Math.max(0,Math.min(1,fill)));
let audio:AudioContext|undefined;
function tone(){
  if(typeof AudioContext==='undefined')return;
  audio??=new AudioContext();if(audio.state==='suspended')void audio.resume();
  const osc=audio.createOscillator(),gain=audio.createGain(),prefs=loadAudioPrefs(localStorage),volume=prefs.master*prefs.sfx;
  osc.type='triangle';gain.gain.value=.12*Math.max(0,Math.min(1,volume));osc.connect(gain).connect(audio.destination);osc.start();
  return {set:(fill:number)=>osc.frequency.setTargetAtTime(pitchOf(fill),audio!.currentTime,.02),stop:()=>{gain.gain.setTargetAtTime(0,audio!.currentTime,.03);osc.stop(audio!.currentTime+.15);}};
}
const label=(t:HudTrade)=>t.max?'Nv 5 · máximo':!t.room&&t.missing?`Nv ${t.level} · falta praticar ${t.missing}`:`Nv ${t.level}`;
export function createPour(host:{train:(id:string,trade:string,n:number)=>number;training:(id:string)=>HudTraining|undefined;done:()=>void}):Pour{
  let timer=0,sound:ReturnType<typeof tone>,holding=false;
  const paint=(trade:string,data:HudTraining)=>{
    const t=data.trades.find(t=>t.id===trade),row=document.querySelector<HTMLElement>(`[data-pour="${trade}"]`);if(!t||!row)return;
    row.querySelector<HTMLElement>('.gh-trade-fill')!.style.width=t.fill*100+'%';
    row.querySelector('.gh-trade-level')!.textContent=label(t);
    const pocket=document.querySelector('.gh-points');if(pocket)pocket.textContent=data.points+' pontos';
    const xpBar=document.querySelector<HTMLElement>('.gh-xp-bar'),xpFill=xpBar?.querySelector<HTMLElement>('div');
    if(xpFill)xpFill.style.width=Math.min(100,data.points)+'%';
    xpBar?.classList.toggle('full',data.points>=100);
  };
  const stop=()=>{
    if(!holding)return;holding=false;
    clearInterval(timer);sound?.stop();sound=undefined;removeEventListener('pointerup',stop);removeEventListener('blur',stop);
    document.querySelectorAll('.gh-trade.pouring').forEach(e=>e.classList.remove('pouring'));
    host.done();
  };
  return {
    active:()=>holding,stop,
    start:(id,trade)=>{
      if(holding)return;
      const first=host.training(id),at=first?.trades.find(t=>t.id===trade);if(!first?.points||!at?.room)return;
      holding=true;sound=tone();sound?.set(at.fill);
      document.querySelector(`[data-pour="${trade}"]`)?.classList.add('pouring');
      addEventListener('pointerup',stop);addEventListener('blur',stop);
      let level=at.level;
      timer=window.setInterval(()=>{
        const went=host.train(id,trade,STEP),data=host.training(id),t=data?.trades.find(t=>t.id===trade);
        if(!went||!data||!t){stop();return;}
        // A new level ends the hold, so the next bar is a new choice.
        if(t.level>level){level=t.level;paint(trade,data);sound?.set(1);stop();return;}
        paint(trade,data);sound?.set(t.fill);
      },EVERY);
    },
  };
}
export function trainingColumn(id:string,data:HudTraining,pour:Pour){
  // First time with points to spend: the open trades pulse once, no tutorial text.
  // Keep the hint alive for a few seconds of re-renders, instead of consuming it on the first paint.
  let hint=false;
  if(data.points&&typeof localStorage!=='undefined'){
    const seen=Number(localStorage.getItem('freedom:points-hint-v2')||0);
    if(!seen)localStorage.setItem('freedom:points-hint-v2',String(Date.now()));
    hint=Date.now()-(seen||Date.now())<6000;
  }
  // One bar of 100 only, however large the total beside it; a full bar pulses.
  const xpBar=bar(Math.min(100,data.points)/100,10);xpBar.classList.add('gh-xp-bar');if(data.points>=100)xpBar.classList.add('full');
  return div('gh-col gh-training'+(hint?' first-points':''),
    div('gh-between',span('gh-sub','Experiência'),span('gh-points'+(data.points?' ready':''),data.points+' pontos')),
    xpBar,
    ...data.trades.map(t=>{
      const fill=el('i',{className:'gh-trade-fill'});fill.style.width=t.fill*100+'%';
      const row=button('gh-trade'+(data.points&&t.room?' open':''),t.name,()=>{},
        span('gh-trade-name',t.name+(t.talent?' ★':'')),span('gh-trade-level',label(t)),span('gh-trade-bar',fill));
      row.dataset.pour=t.id;row.dataset.key='pour:'+t.id;
      row.addEventListener('pointerdown',e=>{e.preventDefault();row.focus();pour.start(id,t.id);});
      row.addEventListener('keydown',e=>{if(e.code==='Enter'||e.code==='Space'){e.preventDefault();e.stopPropagation();if(!e.repeat)pour.start(id,t.id);}});
      row.addEventListener('keyup',e=>{if(e.code==='Enter'||e.code==='Space')pour.stop();});
      return row;
    }));
}
/** A short run of notes: one soft "plim" for experience, a rising one for a full bar. */
export function chime(notes:number[],volume:number){
  if(typeof AudioContext==='undefined')return;
  audio??=new AudioContext();if(audio.state==='suspended')void audio.resume();
  const prefs=loadAudioPrefs(localStorage);
  notes.forEach((hz,i)=>{
    const at=audio!.currentTime+i*.09,osc=audio!.createOscillator(),gain=audio!.createGain();
    osc.type='sine';osc.frequency.value=hz;gain.gain.setValueAtTime(volume*prefs.master*prefs.sfx,at);gain.gain.exponentialRampToValueAtTime(.0001,at+.22);
    osc.connect(gain).connect(audio!.destination);osc.start(at);osc.stop(at+.25);
  });
}
