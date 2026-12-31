/** A small set of shapes that effects draw with, in map pixels. The Phaser screen keeps real
 *  objects for them (stage-fx.ts); the old 2D view paints them on a canvas. */
export type Picture=HTMLImageElement|HTMLCanvasElement;
/** One speck of ambient life (a firefly halo, a grain of pollen): nobody clicks, collects or
 *  stands in front of it, so the Phaser screen may keep thousands of them in one GPU layer,
 *  animated by the shader. Position and size in map pixels; it drifts and pulses on its own. */
export type AmbientSpeck={x:number;y:number;size:number;color:string;alpha:number;shape:'soft'|'dot';
  driftX:number;driftY:number;/** Seconds for one drift there and back. */ period:number;/** 0 to 1, where in its cycle it starts. */ phase:number;
  /** How much of its alpha comes and goes, 0 (steady) to 1 (blinks out). */ pulse:number};
export type {MeadowBlade} from '../core/meadow.ts';
export type Pen={
  /** Hand a whole group of ambient specks to the GPU layer, rebuilt only when `key` changes;
   *  `build` runs then, not every frame. `alpha` fades the whole group (rain, daylight).
   *  Returns false where there is no GPU layer, and the caller draws the specks itself. */
  ambient?(group:string,key:string,build:()=>readonly AmbientSpeck[],alpha:number,blend?:'add'|'normal'):boolean;
  /** Prado vivo (Fase G): hand the decorative grass blades to a GPU layer of their own, below
   *  everything that stands and above the ground shadows, rebuilt only when `key` changes
   *  (map, rules or a coarse step of the wind). `alpha` fades the whole meadow. WebGL only:
   *  returns false without a GPU layer, and nothing is drawn by hand — blades are extra decor,
   *  never a replacement for the map's own art. */
  blades?(group:string,key:string,build:()=>readonly import('../core/meadow.ts').MeadowBlade[],alpha:number):boolean;
  dot(x:number,y:number,r:number,color:string,alpha?:number):void;
  /** Soft light, added to what is under it on the Phaser screen. */
  glow(x:number,y:number,r:number,color:string,alpha?:number):void;
  oval(x:number,y:number,rx:number,ry:number,turn:number,color:string,alpha?:number):void;
  ring(x:number,y:number,rx:number,ry:number,color:string,width:number,alpha?:number):void;
  line(points:readonly (readonly [number,number])[],color:string,width:number,alpha?:number):void;
  poly(points:readonly (readonly [number,number])[],color:string,alpha?:number):void;
  image(picture:Picture,crop:readonly [number,number,number,number]|undefined,x:number,y:number,w:number,h:number,alpha?:number,angle?:number,flip?:boolean,tint?:string):void;
  text(text:string,x:number,y:number,size:number,alpha?:number):void;
};
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
/** '#rrggbb' or '#rrggbbaa' as a number and the alpha that came with it. */
export const colorOf=(color:string)=>({rgb:parseInt(color.slice(1,7),16),alpha:color.length>7?parseInt(color.slice(7,9),16)/255:1});

export function canvasPen(g:CanvasRenderingContext2D):Pen{
  const path=(points:readonly (readonly [number,number])[])=>{g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));};
  return {
    dot(x,y,r,color,alpha=1){g.globalAlpha=clamp(alpha);g.fillStyle=color;g.fillRect(x-r,y-r,r*2,r*2);},
    glow(x,y,r,color,alpha=1){const light=g.createRadialGradient(x,y,0,x,y,r);light.addColorStop(0,color.slice(0,7));light.addColorStop(1,color.slice(0,7)+'00');g.globalAlpha=clamp(alpha);g.fillStyle=light;g.fillRect(x-r,y-r,r*2,r*2);},
    oval(x,y,rx,ry,turn,color,alpha=1){g.globalAlpha=clamp(alpha);g.fillStyle=color;g.beginPath();g.ellipse(x,y,Math.max(0,rx),Math.max(0,ry),turn,0,Math.PI*2);g.fill();},
    ring(x,y,rx,ry,color,width,alpha=1){g.globalAlpha=clamp(alpha);g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.ellipse(x,y,Math.max(0,rx),Math.max(0,ry),0,0,Math.PI*2);g.stroke();},
    line(points,color,width,alpha=1){g.globalAlpha=clamp(alpha);g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.lineJoin='round';path(points);g.stroke();},
    poly(points,color,alpha=1){g.globalAlpha=clamp(alpha);g.fillStyle=color;path(points);g.closePath();g.fill();},
    image(picture,crop,x,y,w,h,alpha=1,angle=0,flip=false,tint){
      g.save();g.globalAlpha=clamp(alpha);g.imageSmoothingEnabled=false;g.translate(x+w/2,y+h/2);if(angle)g.rotate(angle);if(flip)g.scale(-1,1);
      if(tint){
        // Multiply the colour over the art alone, on a scratch canvas, so the
        // ground behind it is not tinted too.
        const sw=crop?crop[2]:picture.width,sh=crop?crop[3]:picture.height;
        const scratch=document.createElement('canvas');scratch.width=Math.max(1,sw);scratch.height=Math.max(1,sh);
        const sg=scratch.getContext('2d')!;sg.imageSmoothingEnabled=false;
        if(crop)sg.drawImage(picture,...crop,0,0,sw,sh);else sg.drawImage(picture,0,0,sw,sh);
        sg.globalCompositeOperation='multiply';sg.fillStyle=tint;sg.fillRect(0,0,sw,sh);
        sg.globalCompositeOperation='destination-in';
        if(crop)sg.drawImage(picture,...crop,0,0,sw,sh);else sg.drawImage(picture,0,0,sw,sh);
        g.drawImage(scratch,-w/2,-h/2,w,h);
      }else if(crop)g.drawImage(picture,...crop,-w/2,-h/2,w,h);else g.drawImage(picture,-w/2,-h/2,w,h);
      g.restore();
    },
    text(text,x,y,size,alpha=1){g.globalAlpha=clamp(alpha);g.font=`${size}px system-ui`;g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';g.fillText(text,x,y);}
  };
}
