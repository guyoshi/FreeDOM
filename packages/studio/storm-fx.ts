/** The bolt itself: a flash, a jagged line down to where it hit, a shake and the thunderclap. */
import {loadAudioPrefs} from '../core/audio-prefs.ts';
import {playerPrefs} from '../runtime-phaser/prefs.ts';
import type {Point} from '../core/model.ts';
const LIFE=700;

export function createBoltFx(){
  let bolt:{at:Point;start:number}|undefined,dirty=false;
  return {
    /** `screen` is the box that shakes and flashes. */
    strike(at:Point,screen?:HTMLElement|null){
      bolt={at,start:performance.now()};
      const prefs=loadAudioPrefs(localStorage),thunder=new Audio('audio/trovao.wav');
      thunder.volume=Math.max(0,Math.min(1,prefs.master*prefs.ambience));thunder.play().catch(()=>{});
      if(!screen||playerPrefs().weather==='reduced')return;
      screen.animate([0,1,2,3,4,5,6,7,8].map(i=>({translate:i===8?'0 0':`${(i%2?-1:1)*(14-i*1.6)}px ${(i%3-1)*(9-i)}px`})),{duration:600});
      const flash=document.createElement('div');
      flash.style.cssText='position:absolute;inset:0;background:#eef3ff;pointer-events:none;z-index:40';
      screen.append(flash);
      flash.animate([{opacity:.95},{opacity:.1,offset:.25},{opacity:.7,offset:.4},{opacity:0}],{duration:550}).onfinish=()=>flash.remove();
    },
    busy(){const moving=!!bolt&&performance.now()-bolt.start<LIFE,was=dirty;dirty=moving;return moving||was;},
    clear(){bolt=undefined;},
    draw(canvas:HTMLCanvasElement,t:number){
      if(!bolt)return;
      const age=performance.now()-bolt.start;if(age>=LIFE){bolt=undefined;return;}
      const g=canvas.getContext('2d')!,x=(bolt.at.x+.5)*t,y=(bolt.at.y+.4)*t,flicker=Math.floor(age/70);
      g.save();g.globalAlpha=age<350?1:1-(age-350)/(LIFE-350);g.lineJoin='round';
      if(age<400&&flicker%3!==2){
        const points=[[x,y]];
        for(let i=1;i<=9;i++)points.push([x+Math.sin(i*12.9+flicker*4.1)*t*.55,y-i*t*1.2]);
        for(const [width,color] of [[t*.4,'#8fb4ff88'],[t*.16,'#fff7b0'],[t*.06,'#ffffff']] as const){
          g.strokeStyle=color;g.lineWidth=width;g.beginPath();points.forEach(([a,b],i)=>i?g.lineTo(a,b):g.moveTo(a,b));g.stroke();
        }
      }
      // Sparks and smoke where it landed.
      for(let i=0;i<12;i++){const angle=i*.52,far=t*(.2+age/LIFE*1.4);g.fillStyle=i%2?'#ffd34d':'#ff8a3d';g.beginPath();g.arc(x+Math.cos(angle)*far,y+Math.sin(angle)*far*.6,t*.07,0,Math.PI*2);g.fill();}
      g.restore();
    }
  };
}
