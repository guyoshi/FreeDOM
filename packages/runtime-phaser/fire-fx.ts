/** Fires of the map on the Phaser screen: particle flames and smoke and a pulsing glow. */
import Phaser from 'phaser';
import type {Fire} from './world-items.ts';

const DOT='fx-fire-dot';
/** A soft round dot, white, tinted by whoever uses it. */
function dot(scene:Phaser.Scene){
  if(scene.textures.exists(DOT))return;
  const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d')!,fade=g.createRadialGradient(16,16,0,16,16,16);
  fade.addColorStop(0,'rgba(255,255,255,1)');fade.addColorStop(.55,'rgba(255,255,255,.85)');fade.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=fade;g.fillRect(0,0,32,32);scene.textures.addCanvas(DOT,c);
}
type Burning={parts:(Phaser.GameObjects.Particles.ParticleEmitter|Phaser.GameObjects.Image)[];pulse:Phaser.Tweens.Tween;sign:string;fire:Fire;/** Next crack of the wood. */ pop?:Phaser.Time.TimerEvent};
export type Fires={show(list:readonly Fire[],map?:string):void;freeze(still:boolean):void};
export function createFires(scene:Phaser.Scene,depth:number):Fires{
  dot(scene);
  const lit=new Map<string,Burning>();let shown:string|undefined;
  const put=(b:Burning)=>{b.pop?.remove();b.pulse.remove();b.parts.forEach(p=>p.destroy());};
  const dying=new Map<string,{end:()=>void;timer:Phaser.Time.TimerEvent;parts:Phaser.GameObjects.Particles.ParticleEmitter[]}>();
  const settle=(key:string)=>{const d=dying.get(key);if(d){d.timer.remove();d.end();dying.delete(key);}};
  /** Going out: the flames shrink to nothing under a puff of steam. */
  const die=(key:string,f:Fire)=>{
    settle(key);
    const t=f.tile,size=t/32,at=depth+f.depth;
    const flame=scene.add.particles(f.x,f.y-t*.06,DOT,{x:{min:-t*.14,max:t*.14},speedY:{min:-t*.55,max:-t*.25},lifespan:{min:220,max:420},frequency:40,
      scale:{start:size*.34,end:size*.04},alpha:{start:.95,end:.2},color:[0xffc21f,0xff7a12,0xb82e10]}).setDepth(at+.0004);
    const steam=scene.add.particles(f.x,f.y-t*.25,DOT,{x:{min:-t*.2,max:t*.2},speedY:{min:-t*.9,max:-t*.4},speedX:{min:-t*.25,max:t*.25},lifespan:{min:900,max:1600},frequency:55,
      scale:{start:size*.22,end:size*.7},alpha:{start:.7,end:0},tint:0xdfe3e8}).setDepth(at+.003);
    const shrink=scene.tweens.add({targets:flame,scaleY:.25,alpha:0,duration:1100,ease:'Sine.easeIn'});
    const stop=scene.time.delayedCall(1100,()=>{flame.stop();steam.stop();});
    const parts=[flame,steam],end=()=>{shrink.remove();stop.remove();parts.forEach(p=>p.destroy());};
    dying.set(key,{end,parts,timer:scene.time.delayedCall(2800,()=>{end();dying.delete(key);})});
  };
  /** Now and then the wood cracks and a few sparks jump well clear of the fire. */
  const crackle=(b:Burning,sparks:Phaser.GameObjects.Particles.ParticleEmitter)=>{
    b.pop=scene.time.delayedCall(Phaser.Math.Between(700,2600),()=>{
      sparks.emitParticleAt(b.fire.x,b.fire.y-b.fire.tile*.25,Phaser.Math.Between(2,5));crackle(b,sparks);
    });
  };
  const light=(f:Fire):Burning=>{
    const t=f.tile,size=t/32,at=depth+f.depth;
    const glow=scene.add.image(f.x,f.y-t*.2,DOT).setTint(0xff9a28).setDisplaySize(t*1.5,t*1.5).setAlpha(.24).setDepth(at);
    const pulse=scene.tweens.add({targets:glow,alpha:.16,scale:glow.scale*.9,duration:260,yoyo:true,repeat:-1,ease:'Sine.easeInOut'});
    /* Two flames one inside the other: a red-orange body and a yellow heart. */
    const tongue=(spread:number,rise:number,life:number,wide:number,color:number[])=>scene.add.particles(f.x,f.y-t*.06,DOT,{
      x:{min:-t*spread,max:t*spread},speedY:{min:-t*rise,max:-t*rise*.5},speedX:{min:-t*.05,max:t*.05},lifespan:{min:life*.6,max:life},frequency:34,
      scale:{start:size*wide,end:size*.06},alpha:{start:1,end:.5},color
    });
    const flames=f.sprite?[]:[tongue(.17,.85,520,.42,[0xff7a12,0xe8481a,0xb82e10]).setDepth(at+.0004),tongue(.08,.55,360,.28,[0xffe68a,0xffc21f,0xff8a18]).setDepth(at+.0005)];
    const smoke=scene.add.particles(f.x,f.y-t*(f.cooking?.8:.5),DOT,{
      x:{min:-t*.08,max:t*.08},speedY:{min:-t*.65,max:-t*.4},speedX:{min:-t*.12,max:t*.12},lifespan:1700,frequency:f.cooking?260:380,
      scale:{start:size*.2,end:size*.55},alpha:{start:f.cooking?.6:.45,end:0},tint:0xebebf0
    }).setDepth(at+.003);
    // Already burning when it comes into view.
    flames.forEach(p=>p.fastForward(600));smoke.fastForward(1700);
    const sparks=scene.add.particles(0,0,DOT,{speed:{min:t*.9,max:t*2.1},angle:{min:220,max:320},gravityY:t*4,lifespan:{min:420,max:850},
      scale:{start:size*.11,end:size*.03},alpha:{start:1,end:.3},color:[0xfff2b0,0xffb224,0xe8481a],emitting:false}).setDepth(at+.004);
    const b:Burning={parts:[glow,...flames,smoke,sparks],pulse,sign:'',fire:f};crackle(b,sparks);
    return b;
  };
  return {
    show(list,map){
      // Another map: nothing of the last one went out, it was just left behind.
      if(map!==shown){shown=map;for(const b of lit.values())put(b);lit.clear();for(const key of [...dying.keys()])settle(key);}
      const listed=new Set<string>();
      for(const f of list){
        listed.add(f.key);settle(f.key);
        const sign=[f.x,f.y,f.tile,f.cooking,f.sprite].join();let b=lit.get(f.key);
        if(b&&b.sign===sign)continue;
        if(b)put(b);
        b=light(f);b.sign=sign;lit.set(f.key,b);
      }
      for(const [key,b] of lit)if(!listed.has(key)){
        put(b);lit.delete(key);
        // Gone while in plain sight: it went out. Off the screen it was only scrolled away.
        if(scene.cameras.main.worldView.contains(b.fire.x,b.fire.y))die(key,b.fire);
      }
    },
    freeze(still){
      for(const d of dying.values())for(const p of d.parts){if(still)p.pause();else p.resume();}
      for(const b of lit.values()){
        if(still)b.pulse.pause();else b.pulse.resume();
        if(b.pop)b.pop.paused=still;
        for(const p of b.parts)if(p instanceof Phaser.GameObjects.Particles.ParticleEmitter){if(still)p.pause();else p.resume();}
      }
    }
  };
}
