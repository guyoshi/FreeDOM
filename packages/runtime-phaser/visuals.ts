import {playerPrefs} from './prefs.ts';
import Phaser from 'phaser';
import {cancellable} from './cancellable.ts';
import {LAYER} from './layers.ts';
const rgb=(hex:string)=>Phaser.Display.Color.HexStringToColor(hex);
const hexNumber=(hex:string)=>rgb(hex).color;
/** Shared native Phaser presentation adapter. Scene-scoped, never used inside simulation. */
export class Visuals {
  private scene:Phaser.Scene;
  /** Criado só quando o módulo de partículas está ligado no projeto. */
  private emitter?:Phaser.GameObjects.Particles.ParticleEmitter;
  private textureKey:string;
  /** Tremor e flash de câmera: caem junto com o módulo de câmera; o resto da câmera continua. */
  private cameraFx:boolean;
  constructor(scene:Phaser.Scene,options:{particles?:boolean;cameraFx?:boolean}={}){
    this.scene=scene;
    this.cameraFx=options.cameraFx!==false;
    this.textureKey='freedom:particle:dot';
    if(options.particles===false)return;
    if(!scene.textures.exists(this.textureKey)){
      const g=scene.make.graphics({x:0,y:0});
      g.fillStyle(0xffffff).fillCircle(4,4,4);
      g.generateTexture(this.textureKey,8,8);g.destroy();
    }
    // one emitter for the scene, fixed pool cap; reused for every burst
    const emitter=scene.add.particles(0,0,this.textureKey,{emitting:false,lifespan:450,speed:{min:30,max:90},scale:{start:1,end:0},alpha:{start:1,end:0},maxParticles:150,maxAliveParticles:150});
    emitter.setDepth(LAYER.weather-1);this.emitter=emitter;
  }
  shake(duration:number,intensity:number,signal?:AbortSignal):Promise<void>{
    if(!this.cameraFx)return Promise.resolve();
    const cam=this.scene.cameras.main;return cancellable(signal,done=>{cam.shake(Math.max(1,duration),playerPrefs().motion?intensity:0,true,(_c:unknown,p:number)=>{if(p>=1)done();});},()=>cam.shakeEffect.reset());
  }
  flash(duration:number,color:string,signal?:AbortSignal):Promise<void>{
    if(!this.cameraFx)return Promise.resolve();
    const c=rgb(color),cam=this.scene.cameras.main;return cancellable(signal,done=>{cam.flash(Math.max(1,duration),...(playerPrefs().motion?[c.red,c.green,c.blue]:[0,0,0]) as [number,number,number],true,(_c:unknown,p:number)=>{if(p>=1)done();});},()=>cam.flashEffect.reset());
  }
  fade(direction:'in'|'out',duration:number,color:string,signal?:AbortSignal):Promise<void>{
    const c=rgb(color),cam=this.scene.cameras.main;
    return cancellable(signal,done=>{const callback=(_c:unknown,p:number)=>{if(p>=1)done();};if(direction==='in')cam.fadeIn(Math.max(1,duration),c.red,c.green,c.blue,callback);else cam.fadeOut(Math.max(1,duration),c.red,c.green,c.blue,callback);},()=>cam.fadeEffect.reset());
  }
  resetTransient(){const cam=this.scene.cameras.main;cam.shakeEffect.reset();cam.flashEffect.reset();cam.fadeEffect.reset();this.emitter?.killAll();}
  async ambient(color:string){this.requireWebGL();this.scene.lights.enable().setAmbientColor(hexNumber(color));}
  pointLight(x:number,y:number,radius:number,color:string,intensity:number){
    this.requireWebGL();this.scene.lights.enable();
    return this.scene.lights.addLight(x,y,radius,hexNumber(color),intensity);
  }
  lightable(sprite:Phaser.GameObjects.Sprite){this.requireWebGL();this.scene.lights.enable();sprite.setLighting(true);}
  glow(sprite:Phaser.GameObjects.Sprite,color:string,strength=2){this.requireWebGL();sprite.enableFilters();return sprite.filters!.internal.addGlow(hexNumber(color),strength);}
  async burst(x:number,y:number,count:number,color:string,signal?:AbortSignal){
    if(!this.emitter)return;
    signal?.throwIfAborted();this.emitter.setParticleTint(hexNumber(color));this.emitter.explode(count,x,y);
    let timer:Phaser.Time.TimerEvent|undefined;await cancellable(signal,done=>{timer=this.scene.time.delayedCall(450,done);},()=>{timer?.remove(false);this.emitter?.killAll();});
  }
  private requireWebGL(){if(this.scene.game.renderer.type!==Phaser.WEBGL)throw Error('Effect requires WebGL');}
}
