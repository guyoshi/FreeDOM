/** Effects of the Phaser screen: pooled objects for the pen, rain with particle emitters,
 *  lightning flash and camera shake, and the night vignette. */
import Phaser from 'phaser';
import {colorOf,type AmbientSpeck,type Pen,type Picture} from './pen.ts';
import {art as fogArt} from './fog-fx.ts';
import {METEOR_COLORS} from '../core/weather.ts';

export type StagePen=Pen&{begin():void;end():void};
export function stagePen(scene:Phaser.Scene,depth:number,texture:(picture:Picture)=>string,frame:(key:string,crop:readonly [number,number,number,number])=>string,/** Nothing is drawn there: the fog covers it. */ hidden:(x:number,y:number)=>boolean=()=>false):StagePen{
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
      const specks=build().slice(0,12000);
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
  const glows=pool(()=>scene.add.image(0,0,'soft-light').setDepth(depth+.1).setBlendMode(Phaser.BlendModes.ADD));
  const images=pool(()=>scene.add.image(0,0,'soft-light').setDepth(depth+.3));
  const texts=pool(()=>scene.add.text(0,0,'',{fontFamily:'system-ui',color:'#ffffff'}).setOrigin(.5,.5).setDepth(depth+.4).setResolution(2));
  const fill=(color:string,alpha:number)=>{const c=colorOf(color);shapes.fillStyle(c.rgb,Math.max(0,Math.min(1,alpha*c.alpha)));};
  const stroke=(color:string,width:number,alpha:number)=>{const c=colorOf(color);shapes.lineStyle(width,c.rgb,Math.max(0,Math.min(1,alpha*c.alpha)));};
  const path=(points:readonly (readonly [number,number])[])=>{shapes.beginPath();points.forEach(([x,y],i)=>i?shapes.lineTo(x,y):shapes.moveTo(x,y));};
  return {
    ambient,
    begin(){shapes.clear();glows.begin();images.begin();texts.begin();for(const held of ambientLayers.values())held.layer.setVisible(false);},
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
  /* Falling stars of the shower (chuva de estrelas): one additive layer, capped count. */
  private meteorOn=false;
  private meteorGfx?:Phaser.GameObjects.Graphics;
  private meteors:{x:number;y:number;vx:number;vy:number;len:number;size:number;color:number;life:number;max:number}[]=[];
  private meteorSpawn=0;
  private rainbowGfx?:Phaser.GameObjects.Graphics;
  constructor(){super('sky');}
  create(){
    const art=(key:string,w:number,h:number,draw:(g:CanvasRenderingContext2D)=>void)=>{const c=this.textures.createCanvas(key,w,h)!;draw(c.context);c.refresh();};
    art('rain-drop',8,28,g=>{g.strokeStyle='#bed7ff';g.lineWidth=1.8;g.beginPath();g.moveTo(6,1);g.lineTo(2,27);g.stroke();});
    this.meteorGfx=this.add.graphics().setDepth(1).setBlendMode(Phaser.BlendModes.ADD);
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
  /* Falling stars: on/off, a capped pool, varied colours and an occasional big bright one. */
  meteorsOn(on:boolean){this.meteorOn=on;if(!on){this.meteors.length=0;this.meteorGfx?.clear();}}
  /* A rainbow after a daytime rain: a screen arc that glows softly and fades on its own after a few seconds. */
  rainbow(on:boolean){
    const g=this.rainbowGfx;if(!g)return;
    this.tweens.killTweensOf(g);
    if(!on){g.setAlpha(0).setVisible(false);return;}
    const w=this.scale.width,h=this.scale.height,cx=w/2,cy=h*1.08,r=Math.min(w,h)*.6,bands=['#ff5a5a','#ff9a3c','#ffe24a','#5ad46a','#4aa8ff','#5f6dff','#b06cff'];
    g.clear();g.setVisible(true).setAlpha(0);
    bands.forEach((color,i)=>{g.lineStyle(r*.042,parseInt(color.slice(1),16),.6);g.beginPath();g.arc(cx,cy,r-i*r*.045,Math.PI,Math.PI*2,false);g.strokePath();});
    this.tweens.chain({targets:g,tweens:[{alpha:.55,duration:900,ease:'Sine.easeOut'},{alpha:.55,duration:4000},{alpha:0,duration:1800,ease:'Sine.easeIn'}],onComplete:()=>g.setVisible(false).clear()});
  }
  private spawnMeteor(){
    const sl=this.scale.height/720,big=Math.random()<.07,total=METEOR_COLORS.reduce((n,c)=>n+c.weight,0);
    let r=Math.random()*total,color=0xffffff;
    for(const c of METEOR_COLORS){r-=c.weight;if(r<=0){color=parseInt(c.color.slice(1),16);break;}}
    const angle=(27+Math.random()*17)*Math.PI/180,speed=(big?300:470+Math.random()*380)*sl;
    this.meteors.push({x:Math.random()*this.scale.width*1.15,y:-24-Math.random()*40,vx:-Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
      len:big?.42:.26+Math.random()*.16,size:(big?3.4:1.3+Math.random()*1.2)*sl,color,life:0,max:big?2.8:1.6});
  }
  private updateMeteors(delta:number){
    const g=this.meteorGfx;if(!g)return;
    const dt=Math.min(.05,delta/1000),h=this.scale.height;
    g.clear();
    if(this.meteorOn){
      this.meteorSpawn-=dt;
      if(this.meteorSpawn<=0&&this.meteors.length<26){this.meteorSpawn=.34+Math.random()*.82;this.spawnMeteor();}
    }
    for(let i=this.meteors.length-1;i>=0;i--){
      const m=this.meteors[i];m.x+=m.vx*dt;m.y+=m.vy*dt;m.life+=dt;
      if(m.life>m.max||m.y>h+40||m.x<-70){this.meteors.splice(i,1);continue;}
      const fade=Math.min(1,(m.max-m.life)*3)*Math.min(1,m.life*6),tx=m.x-m.vx*m.len,ty=m.y-m.vy*m.len;
      g.lineStyle(m.size*.95,m.color,.32*fade);g.lineBetween(m.x,m.y,tx,ty);
      g.lineStyle(m.size*.42,m.color,.85*fade);g.lineBetween(m.x,m.y,(m.x+tx)/2,(m.y+ty)/2);
      g.fillStyle(m.color,.17*fade);g.fillCircle(m.x,m.y,m.size*2.5);
      g.fillStyle(m.color,.95*fade);g.fillCircle(m.x,m.y,m.size*.9);
      g.fillStyle(0xffffff,.9*fade);g.fillCircle(m.x,m.y,m.size*.5);
    }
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
    this.drift(delta);this.updateMeteors(delta);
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
    // Drops per burst, scaled with the width of the screen.
    const amount=intensity*(storm?15:8)*(reduced?.3:1)*Math.min(1.6,this.scale.width/1280),count=Math.round(amount);
    if(count){drops.setQuantity(count);drops.emitting||drops.start();}
    else if(drops.emitting)drops.stop();
  }
}
