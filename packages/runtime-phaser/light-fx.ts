/** Night on the Phaser screen: the ambient colour with a round light per lamp, multiplied over the map, and a warm
 *  breath added around each one. Composed on the video card, so no picture is sent to it while the camera moves. */
import Phaser from 'phaser';
import type {Light} from './world-items.ts';

const SIZE=128;
/** A light falling off evenly from the middle, one texture per colour. */
function dot(scene:Phaser.Scene,color:string){
  const key='light-'+color;if(scene.textures.exists(key))return key;
  const c=document.createElement('canvas');c.width=c.height=SIZE;const g=c.getContext('2d')!,fade=g.createRadialGradient(SIZE/2,SIZE/2,0,SIZE/2,SIZE/2,SIZE/2);
  fade.addColorStop(0,color);fade.addColorStop(1,color+'00');g.fillStyle=fade;g.fillRect(0,0,SIZE,SIZE);scene.textures.addCanvas(key,c);return key;
}
export type Night={show(light:Light|undefined):void;freeze(still:boolean):void};
export function createNight(scene:Phaser.Scene,depths:{night:number;glow:number}):Night{
  let shade:Phaser.Textures.DynamicTexture|undefined,picture:Phaser.GameObjects.Image|undefined,sign='',count=0;
  const warm:Phaser.GameObjects.Image[]=[];let moon:Phaser.GameObjects.Rectangle|undefined;
  /* The light of a flame trembles: two waves out of step, a different start for each fire. */
  let flames:{image:Phaser.GameObjects.Image;size:number;alpha:number;at:number}[]=[],still=false,clock=0;
  scene.events.on('update',(_time:number,delta:number)=>{
    if(still||!flames.length)return;clock+=delta;
    for(const f of flames){
      const w=Math.sin(clock/97+f.at)*.6+Math.sin(clock/41+f.at*2.3)*.4;
      f.image.setDisplaySize(f.size*(1+.07*w),f.size*(1+.07*w)).setAlpha(f.alpha*(1.02+.3*w));
    }
  });
  const hide=()=>{picture?.setVisible(false);moon?.setVisible(false);warm.forEach(w=>w.setVisible(false));sign='';flames=[];};
  return {
    freeze(value){still=value;},
    show(light){
      if(!light)return hide();
      if(light.sign===sign)return;
      sign=light.sign;
      const {area,tile:t}=light,px=Math.min(12,2048/area.w,2048/area.h),w=Math.max(1,Math.ceil(area.w*px)),h=Math.max(1,Math.ceil(area.h*px));
      if(!shade||shade.width!==w||shade.height!==h){
        const old=shade?.key,key='night-'+(++count);
        shade=scene.textures.addDynamicTexture(key,w,h)!;
        if(picture)picture.setTexture(key);else picture=scene.add.image(0,0,key).setOrigin(0,0).setDepth(depths.night).setBlendMode(Phaser.BlendModes.MULTIPLY);
        if(old)scene.textures.remove(old);
      }
      shade.clear();shade.fill(parseInt(light.ambient.slice(1),16));
      for(const l of light.lamps)shade.stamp(dot(scene,l.color),undefined as unknown as string,(l.x+.5-area.x)*px,(l.y+.5-area.y)*px,{scale:l.radius*2*px/SIZE,alpha:Math.max(0,Math.min(1,l.strength??1)),blendMode:Phaser.BlendModes.ADD});
      shade.render();
      picture!.setPosition(area.x*t,area.y*t).setDisplaySize(w/px*t,h/px*t).setVisible(true);
      flames=[];
      light.warm.forEach((l,i)=>{
        const image=warm[i]??=scene.add.image(0,0,dot(scene,l.color)).setDepth(depths.glow).setBlendMode(Phaser.BlendModes.ADD);
        image.setTexture(dot(scene,l.color)).setPosition(l.x,l.y).setDisplaySize(l.r*2,l.r*2).setAlpha(l.alpha).setVisible(true);
        if(l.flicker)flames.push({image,size:l.r*2,alpha:l.alpha,at:(l.x*7+l.y*13)%628/100});
      });
      for(let i=light.warm.length;i<warm.length;i++)warm[i]!.setVisible(false);
      if(light.moon!==undefined){
        moon??=scene.add.rectangle(0,0,1,1,0).setOrigin(0,0).setDepth(depths.glow).setBlendMode(Phaser.BlendModes.ADD);
        moon.setPosition(area.x*t,area.y*t).setSize(area.w*t,area.h*t).setFillStyle(light.moon).setVisible(true);
      }else moon?.setVisible(false);
    }
  };
}
