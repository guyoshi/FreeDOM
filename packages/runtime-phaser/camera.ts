import Phaser from 'phaser';
import {cancellable} from './cancellable.ts';
type Follow={target:{x:number;y:number};zoom:number;lerp:number};
export type CameraSnapshot={x:number;y:number;zoom:number;follow?:Follow};
export class CameraController{
 private followState?:Follow;
 private cam:Phaser.Cameras.Scene2D.Camera;
 private scene:Phaser.Scene;
 /** Zoom values given by callers are relative to `base`, the zoom of the game resolution. */
 private base:number;
 constructor(scene:Phaser.Scene,width:number,height:number,base=1){this.base=base;this.scene=scene;this.cam=scene.cameras.main;this.cam.setBounds(0,0,width,height);}
 snapshot():CameraSnapshot{return {x:this.cam.scrollX,y:this.cam.scrollY,zoom:this.cam.zoom,follow:this.followState};}
 stop(){this.cam.stopFollow();this.followState=undefined;}
 follow(target:{x:number;y:number},zoom:number,lerp:number){this.stop();this.followState={target,zoom,lerp};this.cam.setZoom(zoom*this.base);this.cam.startFollow(target,true,lerp,lerp);}
 restore(snapshot:CameraSnapshot){this.stop();this.cam.setZoom(snapshot.zoom);this.cam.setScroll(snapshot.x,snapshot.y);if(snapshot.follow){const f=snapshot.follow;this.follow(f.target,f.zoom,f.lerp);this.cam.setScroll(snapshot.x,snapshot.y);}}
 async focus(x:number,y:number,zoom:number,duration:number,signal?:AbortSignal){
  signal?.throwIfAborted();this.stop();
  if(duration===0){this.cam.setZoom(zoom*this.base);this.cam.centerOn(x,y);return;}
  let tween:Phaser.Tweens.Tween|undefined;
  await cancellable(signal,done=>{tween=this.scene.tweens.add({targets:this.cam,scrollX:x-this.cam.width/2,scrollY:y-this.cam.height/2,zoom:zoom*this.base,duration,ease:'Sine.easeInOut',onComplete:done});},()=>tween?.remove());
 }
}
