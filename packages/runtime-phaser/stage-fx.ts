/** Effects of the Phaser screen: pooled objects for the pen, rain with particle emitters,
 *  lightning flash and camera shake, and the night vignette. */
import Phaser from 'phaser';
import {colorOf,type AmbientSpeck,type Pen,type Picture} from './pen.ts';
import {art as fogArt} from './fog-fx.ts';
import {METEOR_COLORS,METEOR_CAP,meteorFlight,meteorPoint,type MeteorFlight} from '../core/weather.ts';
import {BOLT_LAYERS,boltFork,boltPoints,boltRibbon} from '../core/lightning.ts';
import {rainbowArcs} from '../core/rainbow.ts';
import {MEADOW_FRAMES,type MeadowBlade} from '../core/meadow.ts';
import {perf} from '../core/perf.ts';
import {PARTICLE_BUDGET,rainBurstCount} from '../core/particle-budget.ts';

export type StagePen=Pen&{begin():void;end():void};
export function stagePen(scene:Phaser.Scene,depth:number,texture:(picture:Picture)=>string,frame:(key:string,crop:readonly [number,number,number,number])=>string,/** Nothing is drawn there: the fog covers it. */ hidden:(x:number,y:number)=>boolean=()=>false,/** Where the meadow blades layer sits: under what stands and over the ground shadows. */ bladeDepth=depth):StagePen{
  const shapes=scene.add.graphics().setDepth(depth+.2);
  const pool=<T extends Phaser.GameObjects.GameObject&Phaser.GameObjects.Components.Visible>(make:()=>T)=>{
    const all:T[]=[];let used=0;
    return {next(){const o=all[used]??(all[used]=make());used++;o.setVisible(true);return o;},begin(){used=0;},end(){for(let i=used;i<all.length;i++)all[i].setVisible(false);}};
  };
  if(!scene.textures.exists('soft-light')){
    const c=scene.textures.createCanvas('soft-light',64,64)!,light=c.context.createRadialGradient(32,32,0,32,32,32);
    light.addColorStop(0,'#ffffffff');light.addColorStop(1,'#ffffff00');c.context.fillStyle=light;c.context.fillRect(0,0,64,64);c.refresh();
  }
  /* Ambient specks (fireflies, pollen) in one SpriteGPULayer per group: populated once,
     then the shader drifts and pulses them, so a grove of fireflies costs one draw call
     and no per-frame work. Only what nobody interacts with goes here; residents, trees
     and anything collectable keep their own sprite, click and depth. WebGL only. */
  const gpu=scene.game.renderer.type===Phaser.WEBGL;
  if(gpu&&!scene.textures.exists('ambient-specks')){
    const c=scene.textures.createCanvas('ambient-specks',128,64)!,g=c.context;
    const soft=g.createRadialGradient(32,32,0,32,32,32);
    soft.addColorStop(0,'#ffffffff');soft.addColorStop(.22,'#ffffff8c');soft.addColorStop(.55,'#ffffff2e');soft.addColorStop(1,'#ffffff00');
    g.fillStyle=soft;g.fillRect(0,0,64,64);
    g.fillStyle='#ffffff';g.beginPath();g.arc(96,32,30,0,Math.PI*2);g.fill();
    c.refresh();c.add('soft',0,0,0,64,64);c.add('dot',0,64,0,64,64);
  }
  const ambientLayers=new Map<string,{key:string;layer:Phaser.GameObjects.SpriteGPULayer}>();
  const ambient=(group:string,key:string,build:()=>readonly AmbientSpeck[],alpha:number,blend:'add'|'normal'='add')=>{
    if(!gpu)return false;
    let held=ambientLayers.get(group);
    if(!held||held.key!==key){
      const specks=build().slice(0,PARTICLE_BUDGET.layers.ambientSpecks);
      held?.layer.destroy();
      const layer=scene.add.spriteGPULayer('ambient-specks',Math.max(1,specks.length)).setDepth(depth+.05)
        .setBlendMode(blend==='add'?Phaser.BlendModes.ADD:Phaser.BlendModes.NORMAL);
      for(const s of specks){
        const drift=(base:number,amount:number)=>({base:base-amount/2,amplitude:amount,duration:s.period*1000,delay:s.phase*s.period*1000,ease:'Sine.easeInOut',yoyo:true,loop:true});
        const tint=colorOf(s.color).rgb,scale=s.size/64;
        layer.addMember({frame:s.shape,x:drift(s.x,s.driftX),y:drift(s.y,s.driftY),scaleX:scale,scaleY:scale,
          alpha:{base:s.alpha*(1-s.pulse),amplitude:s.alpha*s.pulse,duration:s.period*700,delay:s.phase*s.period*700,ease:'Sine.easeInOut',yoyo:true,loop:true},
          tintBlend:1,tintBottomLeft:tint,tintTopLeft:tint,tintBottomRight:tint,tintTopRight:tint});
      }
      held={key,layer};ambientLayers.set(group,held);
    }
    held.layer.setAlpha(Math.max(0,Math.min(1,alpha))).setVisible(alpha>.01);
    return true;
  };
  /* Prado vivo (Fase G): folhas de capim decorativas numa SpriteGPULayer, com um atlas pequeno
     compartilhado — três tufos desenhados aqui mesmo em branco e cinza, para a tinta de cada
     folha dar a cor. O shader balança a rotação em volta do pé da folha; a camada inteira
     custa um desenho e nenhum trabalho por quadro. Só WebGL: sem ele o prado fica só com a
     arte do mapa, sem legado paralelo. */
  if(gpu&&!scene.textures.exists('meadow-blades')){
    const c=scene.textures.createCanvas('meadow-blades',32*MEADOW_FRAMES,32)!,g=c.context;
    const leaf=(cx:number,tipX:number,tipY:number,half:number)=>{
      g.beginPath();g.moveTo(cx-half,32);
      g.quadraticCurveTo(cx-half*.55,tipY+(32-tipY)*.5,tipX,tipY);
      g.quadraticCurveTo(cx+half*.65,tipY+(32-tipY)*.45,cx+half,32);
      g.closePath();g.fill();
    };
    for(let k=0;k<MEADOW_FRAMES;k++){
      const shade=g.createLinearGradient(0,32,0,3);
      shade.addColorStop(0,'#ffffff');shade.addColorStop(1,'#c6cdb8');
      g.save();g.translate(32*k,0);g.fillStyle=shade;
      if(k===0){leaf(16,12,4,2.4);leaf(16,8,13,1.8);leaf(16,23,12,1.9);}
      else if(k===1){leaf(14,21,3,2.2);leaf(14,7,11,1.8);}
      else{leaf(16,7,14,2);leaf(16,25,12,2);leaf(16,12,7,1.7);leaf(16,21,16,1.7);}
      g.restore();
    }
    c.refresh();
    for(let k=0;k<MEADOW_FRAMES;k++)c.add('b'+k,0,32*k,0,32,32);
  }
  const bladeLayers=new Map<string,{key:string;layer:Phaser.GameObjects.SpriteGPULayer}>();
  const blades=(group:string,key:string,build:()=>readonly MeadowBlade[],alpha:number)=>{
    if(!gpu)return false;
    let held=bladeLayers.get(group);
    if(!held||held.key!==key){
      const list=build().slice(0,PARTICLE_BUDGET.layers.meadowBlades);
      held?.layer.destroy();
      const layer=scene.add.spriteGPULayer('meadow-blades',Math.max(1,list.length)).setDepth(bladeDepth);
      for(const b of list){
        const tint=colorOf(b.color).rgb,scale=b.size/32;
        layer.addMember({frame:'b'+b.frame,x:b.x,y:b.y,originX:.5,originY:1,scaleX:scale,scaleY:scale,alpha:b.alpha,
          rotation:{base:b.lean,amplitude:b.sway,duration:b.period*1000,delay:b.phase*b.period*1000,ease:'Sine.easeInOut',yoyo:true,loop:true},
          tintBlend:1,tintBottomLeft:tint,tintTopLeft:tint,tintBottomRight:tint,tintTopRight:tint});
      }
      perf.meadowBuilds++;perf.meadowMembers=list.length;
      held={key,layer};bladeLayers.set(group,held);
    }
    held.layer.setAlpha(Math.max(0,Math.min(1,alpha))).setVisible(alpha>.01);
    return true;
  };
  const glows=pool(()=>scene.add.image(0,0,'soft-light').setDepth(depth+.1).setBlendMode(Phaser.BlendModes.ADD));
  const images=pool(()=>scene.add.image(0,0,'soft-light').setDepth(depth+.3));
  const texts=pool(()=>scene.add.text(0,0,'',{fontFamily:'system-ui',color:'#ffffff'}).setOrigin(.5,.5).setDepth(depth+.4).setResolution(2));
  const fill=(color:string,alpha:number)=>{const c=colorOf(color);shapes.fillStyle(c.rgb,Math.max(0,Math.min(1,alpha*c.alpha)));};
  const stroke=(color:string,width:number,alpha:number)=>{const c=colorOf(color);shapes.lineStyle(width,c.rgb,Math.max(0,Math.min(1,alpha*c.alpha)));};
  const path=(points:readonly (readonly [number,number])[])=>{shapes.beginPath();points.forEach(([x,y],i)=>i?shapes.lineTo(x,y):shapes.moveTo(x,y));};
  return {
    ambient,blades,
    begin(){shapes.clear();glows.begin();images.begin();texts.begin();for(const held of ambientLayers.values())held.layer.setVisible(false);for(const held of bladeLayers.values())held.layer.setVisible(false);},
    end(){glows.end();images.end();texts.end();},
    dot(x,y,r,color,alpha=1){if(hidden(x,y))return;fill(color,alpha);shapes.fillRect(x-r,y-r,r*2,r*2);},
    glow(x,y,r,color,alpha=1){if(hidden(x,y))return;glows.next().setPosition(x,y).setDisplaySize(r*2,r*2).setTint(colorOf(color).rgb).setAlpha(Math.max(0,Math.min(1,alpha)));},
    oval(x,y,rx,ry,turn,color,alpha=1){if(hidden(x,y))return;fill(color,alpha);shapes.save();shapes.translateCanvas(x,y);if(turn)shapes.rotateCanvas(turn);shapes.fillEllipse(0,0,rx*2,ry*2,12);shapes.restore();},
    ring(x,y,rx,ry,color,width,alpha=1){if(hidden(x,y))return;stroke(color,width,alpha);shapes.strokeEllipse(x,y,rx*2,ry*2,24);},
    line(points,color,width,alpha=1){if(points.length&&hidden(...points[0]))return;stroke(color,width,alpha);path(points);shapes.strokePath();},
    poly(points,color,alpha=1){if(points.length&&hidden(...points[0]))return;fill(color,alpha);path(points);shapes.closePath();shapes.fillPath();},
    image(picture,crop,x,y,w,h,alpha=1,angle=0,flip=false,tint){
      if(!picture.width||!picture.height||hidden(x+w/2,y+h/2))return;
      const key=texture(picture),image=images.next();
      image.setTexture(key,crop?frame(key,crop):'__BASE').setPosition(x+w/2,y+h/2).setDisplaySize(w,h).setAlpha(Math.max(0,Math.min(1,alpha))).setRotation(angle).setFlipX(flip);
      if(tint)image.setTintMode(Phaser.TintModes.MULTIPLY).setTint(colorOf(tint).rgb);else image.clearTint();
    },
    text(text,x,y,size,alpha=1){if(hidden(x,y))return;texts.next().setText(text).setFontSize(size).setPosition(x,y).setAlpha(Math.max(0,Math.min(1,alpha)));}
  };
}

/** `sky` is how much the rain itself darkens the screen (0 when the world is already tinted). */
export type RainState={intensity:number;storm:boolean;sky:number;reduced:boolean;paused:boolean;/** Drop fall speed factor with the game speed; quantity never grows. */fall?:number};
/** Screen space above the map: it does not move with the camera. Rain marks are not
 * drawn here: rings belong only on water and puddles, in the world layer (particles). */
export class SkyScene extends Phaser.Scene{
  private sources=new Map<object,RainState>();
  private drops?:Phaser.GameObjects.Particles.ParticleEmitter;
  private dark?:Phaser.GameObjects.Rectangle;
  private light?:Phaser.GameObjects.Rectangle;
  /** Mist of an overcast sky: a pale veil and a few wide clouds drifting across. */
  private veil?:Phaser.GameObjects.Rectangle;
  private mist:Phaser.GameObjects.Image[]=[];
  private cloud={target:0,now:0,time:0,still:false,light:false};
  /** Shared wind (docs/WIND.md): the screen direction of the clouds and the slant of the rain. */
  private air={x:1,speed:0};
  private slant=NaN;
  private fall=1;
  private pendingFlash=0;
  /* Falling stars of the shower (chuva de estrelas): one additive layer, capped
     count. Each star is born with its landing point in the lower screen and
     falls to exactly there — no fading out in mid-air — then bursts where it
     touches: short flash, ring opening on the ground, sparks of its colour. */
  private meteorOn=false;
  private meteorReduced=false;
  private meteorGfx?:Phaser.GameObjects.Graphics;
  private meteors:{flight:MeteorFlight;color:number;age:number;sparkIn:number}[]=[];
  private impacts:{x:number;y:number;color:number;size:number;big:boolean;age:number}[]=[];
  private sparkles:{x:number;y:number;vx:number;vy:number;age:number;max:number;color:number;size:number;alpha:number}[]=[];
  private meteorSpawn=0;
  /* The ambient bolt drawn in view (about one clap in three): screen space,
     near where the player is looking, felling nothing. */
  private boltGfx?:Phaser.GameObjects.Graphics;
  private boltAt:{fraction:number;age:number}|undefined;
  private rainbowGfx?:Phaser.GameObjects.Graphics;
  constructor(){super('sky');}
  create(){
    const art=(key:string,w:number,h:number,draw:(g:CanvasRenderingContext2D)=>void)=>{const c=this.textures.createCanvas(key,w,h)!;draw(c.context);c.refresh();};
    art('rain-drop',8,28,g=>{g.strokeStyle='#bed7ff';g.lineWidth=1.8;g.beginPath();g.moveTo(6,1);g.lineTo(2,27);g.stroke();});
    this.meteorGfx=this.add.graphics().setDepth(1).setBlendMode(Phaser.BlendModes.ADD);
    /* Phaser's own glow filter over the whole star layer when WebGL carries
       it; the layered additive halo drawn under it is the fallback (and the
       body of the light either way), so canvas keeps the same stars. */
    if(this.game.renderer.type===Phaser.WEBGL){
      try{this.meteorGfx.enableFilters();const glow=this.meteorGfx.filters?.internal.addGlow(0xffffff,1.1,0,1,false,10,16);glow?.setPaddingOverride(null);}
      catch{/* no glow filter on this build: the halo layers carry it */}
    }
    this.boltGfx=this.add.graphics().setDepth(1.5).setBlendMode(Phaser.BlendModes.ADD);
    /* Phaser's glow over the bolt layer, like the falling stars: the layered
       transparent ribbon is the body, the filter melts its edge into the sky
       so nobody can tell where the bolt ends. Canvas keeps the layers. */
    if(this.game.renderer.type===Phaser.WEBGL){
      try{this.boltGfx.enableFilters();const glow=this.boltGfx.filters?.internal.addGlow(0xbcd4ff,1.6,0,1,false,10,18);glow?.setPaddingOverride(null);}
      catch{/* no glow filter on this build: the transparent layers carry it */}
    }
    this.rainbowGfx=this.add.graphics().setDepth(1).setVisible(false);
    this.dark=this.add.rectangle(0,0,10,10,0x131b30,0).setOrigin(0,0);
    const across={onEmit:()=>Math.random()*this.scale.width*1.15};
    this.drops=this.add.particles(0,0,'rain-drop',{x:across,y:-30,speedY:{min:750,max:1150},speedX:{min:-170,max:-120},
      lifespan:{onEmit:()=>(this.scale.height+60)/900*1000},alpha:.65,frequency:30,quantity:0,emitting:false});
    this.light=this.add.rectangle(0,0,10,10,0xeef3ff,0).setOrigin(0,0).setDepth(2);
    fogArt(this);
    this.veil=this.add.rectangle(0,0,10,10,0xdbe2ec,0).setOrigin(0,0);
    this.mist=Array.from({length:14},()=>this.add.image(0,0,'fog-puff').setTint(0xeef2f8).setVisible(false));
    if(this.pendingFlash){const strength=this.pendingFlash;this.pendingFlash=0;this.flash(strength);}
  }
  /** `on` under an overcast sky; `light` keeps only the veil, `still` holds the clouds. It comes and goes slowly. */
  haze(on:boolean,still=false,light=false){this.cloud.target=on?1:0;this.cloud.still=still;this.cloud.light=light;}
  /** Shared wind for the clouds and the slant of the rain: `x` is the screen direction. */
  windAt(x:number,speed:number){this.air={x:x>=0?1:-1,speed:Math.max(0,Math.min(1,speed))};}
  /* Falling stars: on/off, a capped pool, varied colours and an occasional big
     bright one. Turning off only stops new stars: the ones already falling
     land and burst, they never vanish in the air. Reduced motion/weather:
     fewer stars and no extra flash where they touch. */
  meteorsOn(on:boolean,reduced=false){this.meteorOn=on;this.meteorReduced=reduced;}
  /** Draw one ambient bolt falling in view at `x` (a fraction of the width). */
  bolt(x:number){this.boltAt={fraction:Math.max(.05,Math.min(.95,x)),age:0};}
  /* A rainbow after a daytime rain: a screen arc that glows softly and fades on its own after a few seconds. */
  rainbow(on:boolean){
    const g=this.rainbowGfx;if(!g)return;
    this.tweens.killTweensOf(g);
    if(!on){g.setAlpha(0).setVisible(false);return;}
    const {cx,cy,arcs}=rainbowArcs(this.scale.width,this.scale.height);
    g.clear();g.setVisible(true).setAlpha(0);
    for(const arc of arcs){g.lineStyle(arc.width,parseInt(arc.color.slice(1),16),arc.alpha);g.beginPath();g.arc(cx,cy,arc.radius,Math.PI,Math.PI*2,false);g.strokePath();}
    this.tweens.chain({targets:g,tweens:[{alpha:.95,duration:900,ease:'Sine.easeOut'},{alpha:.95,duration:4000},{alpha:0,duration:1800,ease:'Sine.easeIn'}],onComplete:()=>g.setVisible(false).clear()});
  }
  private spawnMeteor(){
    const total=METEOR_COLORS.reduce((n,c)=>n+c.weight,0);
    let r=Math.random()*total,color=0xffffff;
    for(const c of METEOR_COLORS){r-=c.weight;if(r<=0){color=parseInt(c.color.slice(1),16);break;}}
    this.meteors.push({flight:meteorFlight(this.scale.width,this.scale.height),color,age:0,sparkIn:0});
  }
  private updateMeteors(delta:number){
    const g=this.meteorGfx;if(!g)return;
    const dt=Math.min(.05,delta/1000),sl=Math.max(.4,this.scale.height/720);
    g.clear();
    if(this.meteorOn){
      this.meteorSpawn-=dt;
      const cap=this.meteorReduced?6:METEOR_CAP;
      if(this.meteorSpawn<=0&&this.meteors.length<cap){
        this.meteorSpawn=this.meteorReduced?1.1+Math.random()*1.4:.3+Math.random()*.75;this.spawnMeteor();}
    }
    for(let i=this.meteors.length-1;i>=0;i--){
      const m=this.meteors[i],f=m.flight;m.age+=dt;
      const progress=m.age/f.duration;
      if(progress>=1){
        // It touches the ground exactly where it was born to land.
        this.meteors.splice(i,1);
        this.impacts.push({x:f.landX,y:f.landY,color:m.color,size:f.size,big:f.big,age:0});
        const sparks=this.meteorReduced?6:f.big?22:14;
        for(let k=0;k<sparks&&this.sparkles.length<PARTICLE_BUDGET.layers.meteorSparks;k++){
          const a=Math.random()*Math.PI*2,v=(40+Math.random()*130)*sl*(f.big?1.5:1);
          this.sparkles.push({x:f.landX,y:f.landY,vx:Math.cos(a)*v,vy:-Math.abs(Math.sin(a))*v*.8-20*sl,
            age:0,max:.4+Math.random()*.45,color:m.color,size:f.size*(.35+Math.random()*.4),alpha:.95});
        }
        continue;
      }
      const head=meteorPoint(f,progress),back=meteorPoint(f,Math.max(0,progress-f.tail/f.duration));
      const mid={x:(head.x+back.x)/2,y:(head.y+back.y)/2};
      /* Sparkles shed from the head and the tail, dimmer and sparser the
         lower the star has fallen. */
      m.sparkIn-=dt;
      if(m.sparkIn<=0&&this.sparkles.length<PARTICLE_BUDGET.layers.meteorSparks){
        m.sparkIn=(this.meteorReduced?.09:.035)+progress*.05;
        const from=Math.random()<.55?head:meteorPoint(f,Math.max(0,progress-Math.random()*f.tail/f.duration));
        this.sparkles.push({x:from.x+(Math.random()-.5)*f.size*3,y:from.y+(Math.random()-.5)*f.size*3,
          vx:(Math.random()-.5)*36*sl,vy:(Math.random()-.7)*36*sl,age:0,max:.3+Math.random()*.4,
          color:m.color,size:f.size*(.3+Math.random()*.45)*(1-progress*.45),alpha:.9*(1-progress*.65)});
      }
      // Layered additive halo: wide soft tail, bright core, glowing head.
      g.lineStyle(f.size*3.1,m.color,.13);g.lineBetween(head.x,head.y,back.x,back.y);
      g.lineStyle(f.size*1.6,m.color,.3);g.lineBetween(head.x,head.y,back.x,back.y);
      g.lineStyle(f.size*.75,m.color,.85);g.lineBetween(head.x,head.y,mid.x,mid.y);
      g.fillStyle(m.color,.1);g.fillCircle(head.x,head.y,f.size*5);
      g.fillStyle(m.color,.2);g.fillCircle(head.x,head.y,f.size*3);
      g.fillStyle(m.color,.42);g.fillCircle(head.x,head.y,f.size*1.7);
      g.fillStyle(m.color,.95);g.fillCircle(head.x,head.y,f.size*.9);
      g.fillStyle(0xffffff,.95);g.fillCircle(head.x,head.y,f.size*.5);
    }
    // Where a star touched: a short flash, a ring opening on the ground.
    for(let i=this.impacts.length-1;i>=0;i--){
      const hit=this.impacts[i];hit.age+=dt;
      const life=.55,p=hit.age/life;
      if(p>=1){this.impacts.splice(i,1);continue;}
      if(!this.meteorReduced&&hit.age<.18){
        const flash=1-hit.age/.18;
        g.fillStyle(hit.color,.28*flash);g.fillCircle(hit.x,hit.y,hit.size*(7+hit.age*40));
        g.fillStyle(0xffffff,.75*flash);g.fillCircle(hit.x,hit.y,hit.size*2.2);
      }
      const ease=1-(1-p)*(1-p),rx=(hit.big?95:58)*sl*ease;
      g.lineStyle(Math.max(1.2,2.6*sl*(1-p*.6)),hit.color,.8*(1-p));
      g.strokeEllipse(hit.x,hit.y,rx*2,rx*.64,32);
      g.lineStyle(Math.max(1,1.4*sl),0xffffff,.5*(1-p));
      g.strokeEllipse(hit.x,hit.y,rx*1.3,rx*.42,32);
    }
    for(let i=this.sparkles.length-1;i>=0;i--){
      const s=this.sparkles[i];s.age+=dt;
      if(s.age>=s.max){this.sparkles.splice(i,1);continue;}
      s.vy+=150*sl*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;
      const left=1-s.age/s.max;
      g.fillStyle(s.color,s.alpha*left);g.fillCircle(s.x,s.y,Math.max(.6,s.size*left));
      g.fillStyle(0xffffff,s.alpha*.7*left);g.fillCircle(s.x,s.y,Math.max(.4,s.size*.45*left));
    }
  }
  private updateBolt(delta:number){
    const g=this.boltGfx;if(!g)return;
    g.clear();
    if(!this.boltAt)return;
    this.boltAt.age+=Math.min(.05,delta/1000);
    const age=this.boltAt.age*1000,life=520;
    if(age>=life){this.boltAt=undefined;return;}
    const h=this.scale.height,unit=h/13.5,groundY=h*.8;
    const flicker=Math.floor(age/70),fade=age<300?1:1-(age-300)/(life-300);
    if(age<400&&flicker%3!==2){
      const points=boltPoints(this.boltAt.fraction*this.scale.width,groundY,unit,flicker);
      /* Layered transparent ribbons, widest and faintest first, pointed at
         both ends: no hard edge anywhere, and the glow filter above melts
         what is left of the border. Forks are thinner ribbons of the same. */
      const ribbon=(path:readonly (readonly [number,number])[],scale:number)=>{
        for(const layer of BOLT_LAYERS){
          g.fillStyle(parseInt(layer.color.slice(1),16),layer.alpha*fade);
          g.beginPath();boltRibbon(path,unit*layer.width*scale).forEach(([x,y],k)=>k?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillPath();
        }};
      ribbon(points,1);
      for(const i of [3,5,7])ribbon(boltFork(points,i,unit,flicker),.45);
    }
    for(const [r,a] of [[2.6,.07],[1.8,.12],[1.1,.2],[.55,.32]] as const){
      g.fillStyle(0xdfe8ff,a*fade*(1-age/life));g.fillCircle(this.boltAt.fraction*this.scale.width,groundY,unit*r);}
  }
  private drift(ms:number){
    const c=this.cloud,{veil}=this;if(!veil||(!c.target&&!c.now))return;
    const step=Math.min(ms,100)/3000;c.now=c.target>c.now?Math.min(c.target,c.now+step):Math.max(c.target,c.now-step);
    if(!c.still)c.time+=Math.min(ms,100)/1000;
    const w=this.scale.width,h=this.scale.height;veil.setSize(w,h).setAlpha(.2*c.now);
    // The clouds travel with the shared wind: faster in a gale, drifting back the other way when it turns.
    const push=1+this.air.speed*1.6,travel=c.time*push*this.air.x;
    this.mist.forEach((p,i)=>{
      // Spread by the golden ratio, so they never line up.
      const size=w*(.34+(i*.37%1)*.3),span=w+size,raw=(i*.618%1)*span+travel*(9+(i%5)*3);
      const x=((raw%span)+span)%span-size/2,y=(i*.381%1)*h+Math.sin(c.time*.12+i)*h*.04;
      p.setVisible(!c.light&&c.now>0).setPosition(x,y).setDisplaySize(size,size*.6).setAlpha(.26*c.now);
    });
  }
  /** Each shower keeps its own state: one fades out while the next fades in. */
  rain(source:object,state?:RainState){
    if(state&&state.intensity>0){this.sources.set(source,state);return;}
    // Taken away before it had faded: a cut, so the drops already falling go too.
    if(this.sources.delete(source)&&!state&&!this.sources.size)this.drops?.stop().killAll();
  }
  /** The lightning flash: always two pulses, and never lost — called before
   *  the scene is created it waits and fires on create, still ahead of the
   *  thunder, which the caller only sounds 650–1300ms later. */
  flash(strength:number){
    if(!this.light){this.pendingFlash=Math.max(this.pendingFlash,strength);return;}
    this.tweens.killTweensOf(this.light);this.light.setSize(this.scale.width,this.scale.height).setAlpha(strength);
    // Two pulses, like real lightning: bright, dip, bright again, then fade.
    this.tweens.chain({targets:this.light,tweens:[
      {alpha:strength*.15,duration:90,ease:'Cubic.easeOut'},
      {alpha:strength*.8,duration:70,ease:'Cubic.easeIn'},
      {alpha:0,duration:420,ease:'Cubic.easeIn'}
    ]});
  }
  update(_time?:number,delta=16){
    this.drift(delta);this.updateMeteors(delta);this.updateBolt(delta);
    const {drops,dark}=this;if(!drops||!dark)return;
    // The slant of the rain follows the shared wind (docs/WIND.md): it leans the way it blows.
    const want=Math.round(Math.max(-420,Math.min(420,-145+this.air.x*this.air.speed*300)));
    if(want!==this.slant){
      this.slant=want;
      try{(drops as unknown as {ops:{speedX:{loadConfig(config:object):void}}}).ops.speedX.loadConfig({speedX:{min:want-22,max:want+22}});}
      catch{/* another Phaser build: the rain keeps its own slant */this.slant=NaN;}
    }
    let intensity=0,sky=0,reduced=false,storm=false,paused=false,fall=1;
    for(const s of this.sources.values()){intensity=Math.max(intensity,s.intensity);sky=Math.max(sky,s.sky*s.intensity);reduced=s.reduced;storm||=s.storm;paused=s.paused;fall=Math.max(fall,s.fall??1);}
    if(Math.abs(fall-this.fall)>.01){
      this.fall=fall;
      try{(drops as unknown as {ops:{speedY:{loadConfig(config:object):void}}}).ops.speedY.loadConfig({speedY:{min:750*fall,max:1150*fall}});}
      catch{/* another Phaser build: the rain keeps its own fall */this.fall=1;}
    }
    dark.setSize(this.scale.width,this.scale.height).setAlpha(.55*sky);
    if(paused){drops.pause();return;}
    drops.resume();
    // Drops per burst: scaled with the screen, held under the rain ceiling (core/particle-budget.ts).
    const count=rainBurstCount({intensity,storm,reduced,width:this.scale.width,height:this.scale.height,frequencyMs:30,fall:this.fall});
    if(count){drops.setQuantity(count);drops.emitting||drops.start();}
    else if(drops.emitting)drops.stop();
  }
}
