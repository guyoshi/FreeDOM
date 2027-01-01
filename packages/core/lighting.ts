/** Deterministic presentation clock and grid-ray shadow geometry; no renderer dependencies. */
export type Vec={x:number;y:number};
const wrap=(n:number,m:number)=>((n%m)+m)%m;
/* Night is dark and only slightly blue: a slate blue-grey at midnight,
 * light enough to read the island by, never the bright saturated blue it
 * used to be. Lamps, fires and fireflies still stand out against it.
 * Dusk is a warm, dusty evening, not a red repaint: golden, then apricot,
 * then a muted rose-terracotta peak, then mauve, then night. Gui's ask
 * (01/01/2027) was to take the red down a step — the evening was too red —
 * and it is the DARK of this hour, not the red, that now makes the
 * silhouette: the ground keeps a soft warm light while what stands goes
 * nearly black with a warm top light on the side the sun is setting. */
/* The peak is a plateau, not a point: it holds from about 18.9 to 19.55,
 * so the silhouettes stay up long enough to be noticed before the mauve
 * closes into night. Dawn does not mirror it: morning comes up in pale
 * rose and gold, never the warm amber of the evening, so sunrise never
 * reads as sunset run backwards. Night sits lighter again at Gui's ask
 * (31/12/2026): slate blue-grey, readable without a lamp. */
const stops:[number,string][]=[[0,'#2f3d59'],[5,'#3a4763'],[5.55,'#5a4568'],[6,'#e8b09b'],[6.45,'#f2c3a4'],[7,'#f8d3b2'],[10,'#ffffff'],[15.5,'#ffffff'],[17.5,'#fbd8ae'],[18.35,'#e9aa80'],[18.9,'#d99272'],[19.55,'#d08a6e'],[20.15,'#8a6d8a'],[20.75,'#4d4066'],[21.25,'#3d4c6a'],[24,'#2f3d59']];
/** When the sun comes up and goes down; without it, the classic 6h and 19h. */
export type SunHours={dawn?:number;dusk?:number};
export function daylight(hour:number,sun?:SunHours):string{
 const h=wrap(hour,24),d=sun?.dawn,k=sun?.dusk;
 const set:[number,string][]|undefined=d===undefined||k===undefined?undefined:[[0,'#2f3d59'],[d-.75,'#3a4763'],[d-.45,'#5a4568'],[d,'#e8b09b'],[d+.45,'#f2c3a4'],[d+1,'#f8d3b2'],[d+3,'#ffffff'],[k-3.5,'#ffffff'],[k-1.75,'#fbd8ae'],[k-.9,'#e9aa80'],[k-.35,'#d99272'],[k+.3,'#d08a6e'],[k+.9,'#8a6d8a'],[k+1.5,'#4d4066'],[k+2,'#3d4c6a'],[24,'#2f3d59']];
 const list=set??stops;let i=0;while(i<list.length-2&&h>=list[i+1][0])i++;
 const [a,c1]=list[i],[b,c2]=list[i+1],f=(h-a)/(b-a);
 const channels=[1,3,5].map(k=>Math.round(parseInt(c1.slice(k,k+2),16)*(1-f)+parseInt(c2.slice(k,k+2),16)*f).toString(16).padStart(2,'0'));
 return '#'+channels.join('');
}
const rgbOf=(color:string)=>[1,3,5].map(k=>parseInt(color.slice(k,k+2),16));
/** How dark an ambient colour reads, 0 in plain daylight to 1 at night.
 *  Luminance, not the red channel alone: at the red peak of sunset the red
 *  channel is still near full, yet the scene is half dark, and lamps and
 *  fires must already stand out as warm points against it. */
export function ambientDarkness(ambient:string){
 const [r,g,b]=rgbOf(ambient);return clamp01(1-(.35*r+.45*g+.2*b)/255);
}
/** How far into the silhouette evening an ambient colour is, 0 to 1. Warm
 *  and already evening-dim counts (the sky going from apricot to rose-
 *  terracotta), golden hour barely counts, and the mauve and blue after it
 *  give none, so night keeps exactly its own look. Derived from the
 *  ambient itself, so game, title and any project sun agree. */
export function duskSilhouette(ambient:string){
 const [r,g,b]=rgbOf(ambient);
 return clamp01((r-b-30)/60)*clamp01((205-g)/55);
}
/** Sprite tints at a silhouette strength: what stands falls almost to
 *  black — dark, but never crushed flat, so contour and a hint of the
 *  sprite survive against the warm ground (the ground itself only takes
 *  the ambient, never this tint). A tree canopy keeps a warm top light
 *  (the last of the sun on its crown), still far darker than the water
 *  behind it; which side that top light leans to comes from the sun. */
export function duskTints(strength:number){
 const f=clamp01(strength),mix=(to:[number,number,number])=>to.map(v=>Math.round(255+(v-255)*f)) as [number,number,number];
 return {body:mix([26,21,24]),canopyTop:mix([226,176,118])};
}
/** The same silhouette for the 2D canvas (the title diorama and editor
 *  previews paint sprites there, with no Phaser tint): how far to dim a
 *  standing sprite at this strength. The ambient multiply still lands on
 *  top, so at the peak a standing sprite reads near-black while the ground
 *  beside it keeps its warm evening light. */
export function duskSpriteShade(strength:number,canopy=false){
 const f=clamp01(strength);
 return {brightness:1-(canopy?.78:.88)*f,saturate:1-(canopy?.62:.70)*f};
}
/** Where shadows fall: long to the west in the morning, short at noon, long to the east at the
 *  end of the day, and faint at night. `dx` from -1 to 1, `length` and `alpha` multiply the base shadow. */
export function sunShadow(hour:number,sun?:SunHours){
 const dawn=sun?.dawn??6,dusk=sun?.dusk??19,f=(Math.round(wrap(hour,24)*4)/4-dawn)/(dusk-dawn);
 if(f<0||f>1)return {dx:0,length:1,alpha:.45};
 const dx=2*f-1;
 return {dx,length:1+Math.abs(dx)*.8,alpha:1-Math.abs(dx)*.3};
}
/** Height of the sun over the horizon: 0 at its rise and set, 1 at noon, 0 through the night. */
export function sunHeight(hour:number,sun?:SunHours){
 const h=wrap(hour,24),dawn=sun?.dawn??6,dusk=sun?.dusk??19;
 return h<=dawn||h>=dusk?0:Math.sin((h-dawn)/(dusk-dawn)*Math.PI);
}
/** Warm rim of the low sun on the edges turned to it: which side is lit (+1 the right/east in the
 *  morning, -1 the left/west in the evening) and how strong. Zero at noon and at night, and almost
 *  none in rain or storm, where a warm rim would not make sense; fades in after dawn and out after
 *  the sunset peak. Pure numbers: the Phaser screen and the 2D drawing only apply them. */
export function sunRim(hour:number,options:{sun?:SunHours;sky?:string}={}){
 const h=wrap(hour,24),dawn=options.sun?.dawn??6,dusk=options.sun?.dusk??19;
 const morning=smooth(dawn-.15,dawn+.4,h)*(1-smooth(dawn+2.4,dawn+3.4,h));
 const evening=smooth(dusk-2.8,dusk-1.8,h)*(1-smooth(dusk+.2,dusk+.6,h));
 const sky=options.sky??'clear',clear=sky==='clear'?1:sky==='cloudy'?.25:sky==='rain'?.12:.04;
 const strength=clamp01(Math.max(morning,evening))*clear;
 return strength<.03?{side:0,strength:0}:{side:morning>=evening?1:-1,strength};
}
/** Colour of the sunlit edge at a rim strength: warm and bright, mixed from white so a weak rim
 *  barely touches the art (it is a multiply tint on the sprite, never a painted neon outline). */
export function sunRimTint(strength:number){const f=clamp01(strength);return [255,228,184].map(v=>Math.round(255+(v-255)*f)) as [number,number,number];}
/** How dark the drifting cloud shadows are (0 none): only under a sunlit sky with clouds, strongest
 *  in a storm, fading as the sun drops and gone at night. Never a rule: just how much to dim. */
export function cloudShade(hour:number,sky:string,sun?:SunHours){
 const weight=sky==='cloudy'?.5:sky==='rain'?.75:sky==='storm'?1:0;
 return clamp01(weight*Math.min(1,sunHeight(hour,sun)*1.6));
}
/** A lighthouse beam turning with the clock: where it points (radians) and how bright. A generic
 *  preset for a lighthouse prop; no map uses it yet and nothing turns it on by itself. */
export function beamSweep(nowMs:number,options:{periodMs?:number;strength?:number}={}){
 const period=Math.max(1000,options.periodMs??9000);
 return {angle:wrap(nowMs/period,1)*Math.PI*2,strength:clamp01(options.strength??1)};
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
/** A light someone carries (a lantern in the hand): it breathes slowly, two
 *  waves out of step like a flame, never blinking hard. Strength multiplier
 *  stays in a gentle band; reduced motion keeps it perfectly steady. */
export function heldLightPulse(nowMs:number,phase=0,reduced=false){
 if(reduced)return 1;
 return 1+Math.sin(nowMs/900+phase)*.055+Math.sin(nowMs/370+phase*2.3)*.035;
}
/** The rare held-lantern fault Gui asked for: steady, then this long uneven
 *  blink repeating for a while before it settles. Zeros are truly dark. */
export const HELD_LAMP_PATTERN='11111111101010101100010010010000001001000101011';
/** One bit of the fault pattern, 110ms each, repeating until the fault ends. */
export const HELD_LAMP_BIT_MS=110;
export type HeldLampFault={/** Stable id of this fault, for saying one line per fault. */id:string;
 /** Milliseconds since the fault began, in presentation time. */elapsedMs:number};
/** Whether this carrier's lantern faults tonight, and where in the fault we
 *  are. Deterministic per carrier and night (about one night in twelve, once,
 *  for a fraction of a game hour), so a reloaded save sees the same event at
 *  the same hour instead of rolling again. `dayLengthMs` turns game hours
 *  into the milliseconds the pattern is timed in. */
export function heldLampFault(key:string,day:number,hour:number,sun?:SunHours,dayLengthMs=24*60000):HeldLampFault|undefined{
 const dawn=sun?.dawn??6,dusk=sun?.dusk??19,night=hour<12?day-1:day;
 if(lampHash(key+':held:'+night)>.085)return undefined;
 const span=wrap(dawn-dusk,24)-1.2;if(span<=0)return undefined;
 const start=dusk+.6+lampHash(key+':held-at:'+night)*span;
 const into=wrap(hour-start,24),length=.3;
 if(into>=length)return undefined;
 return {id:key+':'+night,elapsedMs:into/24*dayLengthMs};
}
/** Strength of a carried light right now: the gentle pulse, or the fault
 *  pattern while it lasts. Reduced motion or weather turns the blink into a
 *  soft weakening, never a flash. */
export function heldLampStrength(key:string,day:number,hour:number,nowMs:number,
 options:{sun?:SunHours;dayLengthMs?:number;reduced?:boolean}={}){
 const fault=heldLampFault(key,day,hour,options.sun,options.dayLengthMs);
 if(!fault)return heldLightPulse(nowMs,lampHash(key)*6.28,options.reduced);
 if(options.reduced)return .62+.18*Math.sin(fault.elapsedMs/700);
 const bit=Math.floor(fault.elapsedMs/HELD_LAMP_BIT_MS)%HELD_LAMP_PATTERN.length;
 return HELD_LAMP_PATTERN[bit]==='1'?heldLightPulse(nowMs,lampHash(key)*6.28):0;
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
 *  wave, a strong yellow grade with heat shimmer, daytime only. Pure numbers;
 *  the Phaser stage only applies them. Bloom is strongest at night — stronger
 *  still under a star shower — softer at dusk, off in plain daylight so pixel
 *  art stays crisp. */
export type LightGrade={bloom:number;grade:'none'|'night'|'dusk'|'dawn'|'heat';gradeAmount:number;shimmer:number;
 /** Warm rim of the low sun on the edges turned to it: which side (+1 right/east, -1 left/west) and how strong (0 none). */rim:{side:number;strength:number}};
const clamp01=(n:number)=>Math.max(0,Math.min(1,n));
const smooth=(a:number,b:number,x:number)=>{const f=clamp01((x-a)/(b-a));return f*f*(3-2*f);};
export function lightGrade(hour:number,options:{heat?:boolean;sun?:SunHours;sky?:string;/** Star-shower night: the night itself is lit, bloom rises. */meteors?:boolean}={}):LightGrade{
 const h=wrap(hour,24),dawn=options.sun?.dawn??6,dusk=options.sun?.dusk??19;
 /* Night only closes after the red peak and the purple: the dusk grade owns
    the whole sunset, it does not hand over to night mid-peak. */
 const night=h<dawn?smooth(dawn,dawn-1.5,h):smooth(dusk+.55,dusk+2.1,h);
 /* Evening keeps the red ramp; morning gets its own softer one, scaled
    down, so dawn never grades like the sunset it is not. */
 const duskGlow=Math.max(1-Math.abs(h-(dusk+.1))/2,0)*(1-night);
 const dawnGlow=Math.max(1-Math.abs(h-(dawn+.3))/1.7,0)*.55*(1-night);
 /* Heat peaks early afternoon and is gone by evening. Daytime only, by the
    project's own sun: a custom early dusk or a DEV heat override at night
    never yellows or lights the night. The yellow is strong now — grade and
    shimmer both well up from the old pale wash. */
 const day=smooth(dawn+.5,dawn+2,h)*(1-smooth(dusk-2.2,dusk-.8,h));
 const heat=options.heat?smooth(9.5,12,h)*(1-smooth(16,18,h))*day:0;
 // The warm rim of the low sun rides along with every grade: the screen puts it on canopies and roofs.
 const rim=sunRim(h,{sun:options.sun,sky:options.sky});
 if(heat>.25&&night<.5)return {bloom:.18*heat,grade:'heat',gradeAmount:.55*heat,shimmer:.30*heat,rim};
 if(duskGlow>.35)return {bloom:.45*duskGlow,grade:'dusk',gradeAmount:.5*duskGlow,shimmer:0,rim};
 if(dawnGlow>.35)return {bloom:.3*dawnGlow,grade:'dawn',gradeAmount:.32*dawnGlow,shimmer:0,rim};
 /* A star-shower night is lit by the shower: bloom well up (with the brighter
    ambient in meteorAmbient), only once night has truly closed. */
 if(night>.08)return {bloom:(options.meteors?.85:.55)*night,grade:'night',gradeAmount:.26*night,shimmer:0,rim};
 if(duskGlow>.08)return {bloom:.45*duskGlow,grade:'dusk',gradeAmount:.5*duskGlow,shimmer:0,rim};
 if(dawnGlow>.08)return {bloom:.3*dawnGlow,grade:'dawn',gradeAmount:.32*dawnGlow,shimmer:0,rim};
 return {bloom:0,grade:'none',gradeAmount:0,shimmer:0,rim};
}
