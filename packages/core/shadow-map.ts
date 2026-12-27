/** Soft, multi-light shadow composition. Pure math: the adapter only uploads the pixels. */
import type {OccluderGrid,Vec} from './lighting.ts';
export type ShadowLight={x:number;y:number;radius:number;color:string;intensity:number};
export type ShadowView={x:number;y:number;width:number;height:number};
export type ShadowOptions={opacity:number;ambient:string;cell:number;rays?:number;softness?:number;samples?:number};
const rgb=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
/** Centre plus points on a disc: the source has a size, so edges get a penumbra. */
function sources(light:ShadowLight,softness:number,count:number,grid:OccluderGrid):Vec[]{
 const out:Vec[]=[{x:light.x,y:light.y}];
 for(let i=1;i<count;i++){
  const a=(i-1)/(count-1)*Math.PI*2,p={x:light.x+Math.cos(a)*softness,y:light.y+Math.sin(a)*softness};
  // A sample inside a wall would darken the whole light.
  if(!grid.has(Math.floor(p.x/grid.tileSize),Math.floor(p.y/grid.tileSize)))out.push(p);
 }
 return out;
}
/**
 * RGB multiply factor per cell. For each pixel: (ambient + visible light) / (ambient + all light),
 * so a place blocked from one lamp stays lit by the others.
 */
export function shadowMap(grid:OccluderGrid,lights:readonly ShadowLight[],view:ShadowView,o:ShadowOptions){
 const width=Math.max(1,Math.ceil(view.width/o.cell)),height=Math.max(1,Math.ceil(view.height/o.cell));
 const rays=Math.max(16,Math.min(384,o.rays??192)),softness=o.softness??grid.tileSize*.3,samples=Math.max(1,o.samples??5);
 const amb=rgb(o.ambient),total=new Float32Array(width*height*3),visible=new Float32Array(width*height*3);
 const bleed=grid.tileSize*.35,TAU=Math.PI*2;
 for(const light of lights){
  if(light.intensity<=0)continue;
  const x0=Math.max(0,Math.floor((light.x-light.radius-view.x)/o.cell)),x1=Math.min(width,Math.ceil((light.x+light.radius-view.x)/o.cell));
  const y0=Math.max(0,Math.floor((light.y-light.radius-view.y)/o.cell)),y1=Math.min(height,Math.ceil((light.y+light.radius-view.y)/o.cell));
  if(x0>=x1||y0>=y1)continue;
  const fans=sources(light,softness,samples,grid).map(s=>({s,d:Float32Array.from({length:rays},(_,i)=>grid.ray(s,i/rays*TAU,light.radius+softness))}));
  const [r,g,b]=rgb(light.color);
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   const px=view.x+(x+.5)*o.cell,py=view.y+(y+.5)*o.cell;
   const away=Math.hypot(px-light.x,py-light.y)/light.radius;if(away>=1)continue;
   const weight=light.intensity*(1-away*away);
   let seen=0;
   for(const {s,d} of fans){
    const dx=px-s.x,dy=py-s.y,a=(Math.atan2(dy,dx)+TAU)%TAU/TAU*rays,i=Math.floor(a)%rays,f=a-Math.floor(a);
    const dist=Math.sqrt(dx*dx+dy*dy);
    // Blend the two neighbouring rays' answers, not their lengths, to avoid streaks at corners.
    seen+=(dist<=d[i]+bleed?1-f:0)+(dist<=d[(i+1)%rays]+bleed?f:0);
   }
   seen/=fans.length;
   const k=(y*width+x)*3;
   total[k]+=weight*r;total[k+1]+=weight*g;total[k+2]+=weight*b;
   visible[k]+=weight*r*seen;visible[k+1]+=weight*g*seen;visible[k+2]+=weight*b*seen;
  }
 }
 const data=new Uint8ClampedArray(width*height*4);
 for(let i=0;i<width*height;i++){
  for(let c=0;c<3;c++){
   const all=amb[c]+total[i*3+c],factor=all>0?(amb[c]+visible[i*3+c])/all:1;
   data[i*4+c]=255*(1-o.opacity*(1-factor));
  }
  data[i*4+3]=255;
 }
 return {width,height,data};
}
