/** Deterministic presentation clock and grid-ray shadow geometry; no renderer dependencies. */
export type Vec={x:number;y:number};
const wrap=(n:number,m:number)=>((n%m)+m)%m;
/* Night is properly dark and only slightly blue: a slate near-black at
 * midnight, never the bright saturated blue it used to be. Lamps, fires and
 * fireflies carry the readability; the ambient does not. */
const stops:[number,string][]=[[0,'#111826'],[5,'#1a2338'],[7,'#e8b58c'],[10,'#ffffff'],[15.5,'#ffffff'],[17.5,'#ffd9ae'],[18.75,'#f6a56d'],[19.75,'#e8835a'],[21,'#1d273d'],[24,'#111826']];
/** When the sun comes up and goes down; without it, the classic 6h and 19h. */
export type SunHours={dawn?:number;dusk?:number};
export function daylight(hour:number,sun?:SunHours):string{
 const h=wrap(hour,24),d=sun?.dawn,k=sun?.dusk;
 const set:[number,string][]|undefined=d===undefined||k===undefined?undefined:[[0,'#111826'],[d-.75,'#1a2338'],[d+.75,'#e8b58c'],[d+3,'#ffffff'],[k-3.5,'#ffffff'],[k-1.75,'#ffd9ae'],[k-.75,'#f6a56d'],[k-.1,'#e8835a'],[k+.75,'#1d273d'],[24,'#111826']];
 const list=set??stops;let i=0;while(i<list.length-2&&h>=list[i+1][0])i++;
 const [a,c1]=list[i],[b,c2]=list[i+1],f=(h-a)/(b-a);
 const channels=[1,3,5].map(k=>Math.round(parseInt(c1.slice(k,k+2),16)*(1-f)+parseInt(c2.slice(k,k+2),16)*f).toString(16).padStart(2,'0'));
 return '#'+channels.join('');
}
/** Where shadows fall: long to the west in the morning, short at noon, long to the east at the
 *  end of the day, and faint at night. `dx` from -1 to 1, `length` and `alpha` multiply the base shadow. */
export function sunShadow(hour:number,sun?:SunHours){
 const dawn=sun?.dawn??6,dusk=sun?.dusk??19,f=(Math.round(wrap(hour,24)*4)/4-dawn)/(dusk-dawn);
 if(f<0||f>1)return {dx:0,length:1,alpha:.45};
 const dx=2*f-1;
 return {dx,length:1+Math.abs(dx)*.8,alpha:1-Math.abs(dx)*.3};
}
export function advanceHour(hour:number,deltaMs:number,dayLengthMs:number){return wrap(hour+Math.max(0,deltaMs)/dayLengthMs*24,24);}
/** How strongly lamp posts and lanterns are lit, 0 by day to 1 at night. They
 *  fade in across dusk and back out across dawn, never switching in one frame. */
export function lampLevel(hour:number,sun?:SunHours){
 const h=wrap(hour,24),dawn=sun?.dawn??6,dusk=sun?.dusk??19;
 return Math.max(smooth(dusk-.9,dusk+.55,h),1-smooth(dawn-.55,dawn+.9,h));
}
/** How far into a real night the fireflies are, 0 to 1. Lamps may fade in
 *  across dusk, but fireflies wait until the sky has closed: with the classic
 *  19h dusk they only begin at 20:12, reach full strength at 21h, and are
 *  gone again before dawn starts to lighten. Title and game share this gate. */
export function fireflyLevel(hour:number,sun?:SunHours){
 const h=wrap(hour,24),dawn=sun?.dawn??6,dusk=sun?.dusk??19;
 const level=Math.max(smooth(dusk+1.2,dusk+2,h),1-smooth(dawn-2,dawn-1.2,h));
 return level<1e-9?0:level>1-1e-9?1:level;
}
const lampHash=(text:string)=>{let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);
 h^=h>>>15;h=Math.imul(h,2246822507);h^=h>>>13;return (h>>>0)/4294967296;};
/** The rare faulty-lamp pattern Gui asked for: mostly steady, then a short
 *  uneven blink (111101001010110010111111) before it settles again. Pure and
 *  deterministic per lamp, so title, canvas and Phaser all agree. */
export const LAMP_FLICKER_PATTERN='111101001010110010111111';
export function lampFlicker(key:string,nowMs:number){
 const bucketMs=90000,bucket=Math.floor(Math.max(0,nowMs)/bucketMs);
 if(lampHash(key+':'+bucket)>.055)return 1;
 const at=(Math.max(0,nowMs)%bucketMs)/1000-lampHash(key+':at:'+bucket)*80;
 if(at>=LAMP_FLICKER_PATTERN.length*.11)return 1;
 return LAMP_FLICKER_PATTERN[Math.floor(at/.11)]==='1'?1:.08;
}
export class OccluderGrid{
 private readonly occupied:Set<number>;
 readonly width:number;readonly height:number;readonly tileSize:number;
 constructor(width:number,height:number,tileSize:number,cells:readonly Vec[]){
  this.width=width;this.height=height;this.tileSize=tileSize;
  this.occupied=new Set(cells.filter(c=>Number.isSafeInteger(c.x)&&Number.isSafeInteger(c.y)&&c.x>=0&&c.y>=0&&c.x<width&&c.y<height).map(c=>c.y*width+c.x));
 }
 get count(){return this.occupied.size;}
 has(x:number,y:number){return x>=0&&y>=0&&x<this.width&&y<this.height&&this.occupied.has(y*this.width+x);}
 /** Exact ray/AABB grid traversal; bounded by radius and cell crossings. */
 ray(origin:Vec,angle:number,radius:number):number{
  const t=this.tileSize,dx=Math.cos(angle),dy=Math.sin(angle);let x=Math.floor(origin.x/t),y=Math.floor(origin.y/t);
  if(this.has(x,y))return 0;
  const sx=dx<0?-1:1,sy=dy<0?-1:1;
  let tx=Math.abs(dx)<1e-10?Infinity:((sx>0?(x+1)*t:x*t)-origin.x)/dx;
  let ty=Math.abs(dy)<1e-10?Infinity:((sy>0?(y+1)*t:y*t)-origin.y)/dy;
  const stepx=Math.abs(t/dx),stepy=Math.abs(t/dy);
  const maxSteps=Math.ceil(radius/t*2)+4;
  for(let i=0;i<maxSteps;i++){
   const distance=Math.min(tx,ty);if(distance>=radius)return radius;
   // At corner crossings include both side cells to avoid leaks.
   if(Math.abs(tx-ty)<1e-8){if(this.has(x+sx,y)||this.has(x,y+sy))return Math.max(0,distance);x+=sx;y+=sy;tx+=stepx;ty+=stepy;}
   else if(tx<ty){x+=sx;tx+=stepx;}else{y+=sy;ty+=stepy;}
   if(this.has(x,y))return Math.max(0,distance);
  }
  return radius;
 }
}
export function shadowWedges(grid:OccluderGrid,origin:Vec,radius:number,rays=192):Vec[][]{
 const n=Math.max(16,Math.min(384,Math.floor(rays))),points=Array.from({length:n},(_,i)=>{
  const a=i/n*Math.PI*2,d=grid.ray(origin,a,radius),at=(r:number)=>({x:origin.x+Math.cos(a)*r,y:origin.y+Math.sin(a)*r});
  return {d,near:at(d),far:at(radius)};
 });
 return points.flatMap((p,i)=>{const q=points[(i+1)%n];return p.d<radius||q.d<radius?[[p.near,p.far,q.far,q.near]]:[];});
}

/** Explicit authoring layer wins; legacy maps infer only tree tiles (never all collision cells). */
export function sceneOccluders(scene:{width:number;height:number;tileSize:number;tiles:readonly string[];occluders?:readonly Vec[]}){
 const cells=scene.occluders??scene.tiles.flatMap((tile,i)=>tile==='tree'?[{x:i%scene.width,y:Math.floor(i/scene.width)}]:[]);
 return new OccluderGrid(scene.width,scene.height,scene.tileSize,cells);
}

/** Camera grade for an hour: selective bloom, a GradientMap ramp and, in a heat
 *  wave, a weak heat shimmer. Pure numbers; the Phaser stage only applies them.
 *  Bloom is strongest at night, softer at dusk, off in plain daylight so pixel
 *  art stays crisp. The heat grade is a pale yellow sky, never a strong filter. */
export type LightGrade={bloom:number;grade:'none'|'night'|'dusk'|'heat';gradeAmount:number;shimmer:number};
const clamp01=(n:number)=>Math.max(0,Math.min(1,n));
const smooth=(a:number,b:number,x:number)=>{const f=clamp01((x-a)/(b-a));return f*f*(3-2*f);};
export function lightGrade(hour:number,options:{heat?:boolean;sun?:SunHours}={}):LightGrade{
 const h=wrap(hour,24),dawn=options.sun?.dawn??6,dusk=options.sun?.dusk??19;
 const night=h<dawn?smooth(dawn,dawn-1.5,h):smooth(dusk-.5,dusk+1,h);
 const duskGlow=Math.max(1-Math.abs(h-(dusk-1))/1.6,1-Math.abs(h-(dawn+.6))/1.4,0)*(1-night);
 // Heat peaks early afternoon and is gone by evening; shimmer stays weak.
 const heat=options.heat?smooth(9.5,12,h)*(1-smooth(16,18,h)):0;
 if(heat>.25&&night<.5)return {bloom:.18*heat,grade:'heat',gradeAmount:.38*heat,shimmer:.16*heat};
 if(night>.08)return {bloom:.55*night,grade:'night',gradeAmount:.34*night,shimmer:0};
 if(duskGlow>.08)return {bloom:.38*duskGlow,grade:'dusk',gradeAmount:.3*duskGlow,shimmer:0};
 return {bloom:0,grade:'none',gradeAmount:0,shimmer:0};
}
