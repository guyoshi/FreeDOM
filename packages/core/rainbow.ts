/** The rainbow, shared by the game screen and the title diorama: one wide
 *  arc dissolved into the sky, never seven dry painted bands. Dozens of
 *  thin arcs interpolate the colours and fade to nothing at both edges of
 *  the band, and the geometry is screen-wide: the feet of the arc leave
 *  through both sides of the screen, from one edge to the other. A second,
 *  almost-vanished arc with the colours reversed hangs outside it, the way
 *  a real secondary bow does. Pure numbers; Phaser and canvas only stroke. */
export type RainbowArc={radius:number;width:number;color:string;alpha:number};
export type Rainbow={cx:number;cy:number;arcs:RainbowArc[]};
/** Spectral stops, outside (red) to inside (violet). */
const STOPS=['#ff6a5e','#ffa04a','#ffe45e','#62d96e','#4db2ff','#6577ff','#b878ff'];
const rgb=(hex:string)=>[1,3,5].map(k=>parseInt(hex.slice(k,k+2),16));
const mix=(a:string,b:string,f:number)=>'#'+rgb(a).map((v,i)=>
  Math.round(v+(rgb(b)[i]-v)*f).toString(16).padStart(2,'0')).join('');
/** Colour at `f` across the band, 0 at the red edge to 1 at the violet. */
export function rainbowColour(f:number){
  const x=Math.max(0,Math.min(1,f))*(STOPS.length-1),i=Math.min(STOPS.length-2,Math.floor(x));
  return mix(STOPS[i],STOPS[i+1],x-i);
}
export function rainbowArcs(width:number,height:number):Rainbow{
  const w=Math.max(1,width),h=Math.max(1,height);
  /* Radius past half the width and centre below the screen, so the arc's
   * feet exit through both side edges whatever the aspect, and its crown
   * sits just under the top of the screen. */
  const radius=Math.max(w*.62,h*.92),cx=w/2,band=radius*.11,cy=radius+band*.18+h*.04,steps=56,arcs:RainbowArc[]=[];
  const bow=(outer:number,peak:number,reverse:boolean)=>{
    for(let i=0;i<steps;i++){
      const f=(i+.5)/steps;
      arcs.push({radius:outer-f*band,width:band/steps*1.6,
        color:rainbowColour(reverse?1-f:f),
        /* Bell across the band: nothing at either edge, soft peak inside. */
        alpha:peak*Math.pow(Math.sin(f*Math.PI),1.4)});
    }
  };
  bow(radius+band*.18,.07,true);
  bow(radius,.36,false);
  return {cx,cy,arcs};
}
/** Where the arc meets a screen edge height: the half-span at `y`. Past
 *  half the width means the feet are off-screen on both sides. */
export function rainbowHalfSpan(width:number,height:number,y=height){
  const {cy,arcs}=rainbowArcs(width,height),r=arcs[arcs.length-1].radius;
  return Math.sqrt(Math.max(0,r*r-(cy-y)*(cy-y)));
}
