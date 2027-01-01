/** The bolt itself: a flash, a jagged line down to where it hit, a shake and the thunderclap. */
import {loadAudioPrefs} from '../core/audio-prefs.ts';
import {playerPrefs} from '../runtime-phaser/prefs.ts';
import {BOLT_LAYERS,boltFork,boltPoints,boltRibbon,lightningPlan} from '../core/lightning.ts';
import type {Point} from '../core/model.ts';
import type {Pen} from '../runtime-phaser/pen.ts';
const LIFE=700;

export function createBoltFx(){
  let bolt:{at:Point;start:number}|undefined,dirty=false;
  return {
    /** `screen` is the box that shakes and flashes. `stage` may be a getter,
     *  resolved at the strike, never a reference captured earlier. The flash
     *  (two pulses) always lands first; the thunder sounds 650–1300ms after
     *  it, like every other clap. Reduced weather: the bolt still falls and
     *  the tree still drops, but no flash and no shake. */
    strike(at:Point,screen?:HTMLElement|null,stage?:{flash(strength:number):void;shake(strength:number):void}|(()=>{flash(strength:number):void;shake(strength:number):void}|undefined)){
      bolt={at,start:performance.now()};
      const prefs=playerPrefs(),plan=lightningPlan(Math.random,{reduced:prefs.weather==='reduced'||!prefs.motion,fellsTree:true});
      const audio=loadAudioPrefs(localStorage),thunder=new Audio('audio/trovao.wav');
      thunder.volume=Math.max(0,Math.min(1,audio.master*audio.ambience));
      setTimeout(()=>thunder.play().catch(()=>{}),plan.thunderDelayMs);
      if(!plan.pulses.length)return;
      const now=typeof stage==='function'?stage():stage;
      if(now){now.flash(.95);now.shake(.012);return;}
      if(!screen)return;
      screen.animate([0,1,2,3,4,5,6,7,8].map(i=>({translate:i===8?'0 0':`${(i%2?-1:1)*(14-i*1.6)}px ${(i%3-1)*(9-i)}px`})),{duration:600});
      const flash=document.createElement('div');
      flash.style.cssText='position:absolute;inset:0;background:#eef3ff;pointer-events:none;z-index:40';
      screen.append(flash);
      flash.animate([{opacity:.95},{opacity:.1,offset:.25},{opacity:.7,offset:.4},{opacity:0}],{duration:550}).onfinish=()=>flash.remove();
    },
    busy(){const moving=!!bolt&&performance.now()-bolt.start<LIFE,was=dirty;dirty=moving;return moving||was;},
    clear(){bolt=undefined;},
    draw(pen:Pen,t:number){
      if(!bolt)return;
      const age=performance.now()-bolt.start;if(age>=LIFE){bolt=undefined;return;}
      const x=(bolt.at.x+.5)*t,y=(bolt.at.y+.4)*t,flicker=Math.floor(age/70),fade=age<350?1:1-(age-350)/(LIFE-350);
      if(age<400&&flicker%3!==2){
        const points=boltPoints(x,y,t,flicker);
        /* The same layered transparent ribbons as the Phaser screens,
           pointed at both ends: the pen's glow under them is the light it
           throws around, and no layer has a hard edge to read as a border. */
        for(const [px,py] of points)pen.glow(px,py,t*1.1,'#9fbcff',fade*.4);
        const ribbon=(path:readonly (readonly [number,number])[],scale:number)=>{
          for(const layer of BOLT_LAYERS)pen.poly(boltRibbon(path,t*layer.width*scale),layer.color,layer.alpha*fade);};
        ribbon(points,1);
        for(const i of [3,5,7])ribbon(boltFork(points,i,t,flicker),.45);
      }
      pen.glow(x,y,t*3,'#dfe8ff',fade*(1-age/LIFE)*.9);
      // Sparks where it landed.
      for(let i=0;i<14;i++){const angle=i*.45,far=t*(.2+age/LIFE*1.8),up=Math.sin(Math.min(1,age/LIFE)*Math.PI)*t*(.3+(i%3)*.2);pen.dot(x+Math.cos(angle)*far,y+Math.sin(angle)*far*.6-up,t*.06,i%2?'#ffd34d':'#ff8a3d',fade);}
    }
  };
}
