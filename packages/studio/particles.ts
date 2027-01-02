/** Ambient particles over the game view: fireflies, pollen, falling leaves, petals, spores, embers,
 *  drops after rain, dust under walking feet and the glow of night pieces. Drawn on their own layer,
 *  so the scene underneath is not repainted for them. Which scenery gives off what is project data.
 *  Nearly everything is a function of time and place; only the dust remembers anything. */
import {propBounds,propDrawBounds} from '../core/tileset-pack.ts';
import {createWildlife,recolorBirdPixels,recolorCritterPixels} from '../core/wildlife.ts';
import {farmFrame,farmPalette,recolorFarmPixels} from '../core/farm-animals.ts';
import type {FarmAnimal,FarmSpecies} from '../core/farm-animals.ts';
import {outlines} from '../core/organic-border.ts';
import {hasNest,isAnthill,isBig,natureNames} from '../core/nature.ts';
import {puddleCell,METEOR_COLORS} from '../core/weather.ts';
import {windAnswer,windRulesOf,type WindSample} from '../core/wind.ts';
import {meadowBlades,meadowRulesOf,meadowWindStep} from '../core/meadow.ts';
import {beamSweep} from '../core/lighting.ts';
import {branchTap} from './branch-taps.ts';
import type {Project,Scene} from '../core/model.ts';
import type {WorldItem} from '../runtime-phaser/world-items.ts';
import type {AmbientSpeck,Pen,Picture} from '../runtime-phaser/pen.ts';

export type Glow={x:number;y:number;color:string;sparkle?:boolean};
/** A horizontal strip of frames. */
type Strip=CanvasImageSource&{complete:boolean;naturalWidth:number;naturalHeight?:number;height:number};
type Walker={id:string;x:number;y:number;moving?:boolean;hidden?:boolean};
/** Something that just fell (visual plan, Fase F): a fruit off a shaken tree, a nest off a felled one.
 *  Positions in cells; `born` is a performance.now() mark; the view resolves the picture. */
export type FallItem={kind:'fruit'|'nest';x0:number;y0:number;x1:number;y1:number;born:number;/** Seconds it lasts on screen. */life:number;/** Seconds of falling; the rest is the short bounce. */fall:number;size:number;color:string;picture?:CanvasImageSource;crop?:readonly [number,number,number,number];/** Tree prop ref, for the loose leaves' colour. */leafRef?:string};
export type AirState={
  project:Project;map:Scene;actors:readonly Walker[];glows:readonly Glow[];
  /** Who is striking something this turn, and what flies off it. */ work?:readonly {x:number;y:number;facing?:string;kind:'chips'|'sparks'|'soil'|'fibers'|'drops'|'steam'|'dust'}[];
  /** Characters asleep or worn out: letters rise from them instead of a balloon. */ sleepers?:readonly string[];
  dark:boolean;weather:string;surfaceAt:(p:{x:number;y:number})=>string;
  /** The shared wind of the project (docs/WIND.md): direction, strength and gusts at a place, in cells.
   *  Absent, the old fixed drift is used, so a project without wind rules looks exactly as before. */
  wind?:(x:number,y:number)=>WindSample|undefined;
  /** How lit the lamps are right now, 0 by day to 1 at night: the lighthouse beam fades in and out with them. */
  lampLevel?:number;
  /** Dew on the grass and flowers at first light, 0 none to 1 heavy (docs/WEATHER.md, Fase D). */
  dew?:number;
  /** Mouths of chimneys whose home keeps a fireplace burning right now (visual plan, Fase D). */
  chimneys?:readonly {x:number;y:number}[];
  /** Things falling right now (visual plan, Fase F); the view keeps the list and drops old entries. */
  falls?:readonly FallItem[];
  /** Firefly strength for this hour, 0 until the night has truly closed. */
  fireflies?:number;
  /** Falling-star shower (chuva de estrelas): a few stars ring the water in their own colour. */
  meteors?:boolean;
  /** Full-moon night: a moonlight shimmer on the rivers and lakes. */
  fullMoon?:boolean;
  /** The sea's living look (docs/WEATHER.md, Fase C): crystal 0..1 (exceptionally clear sea), lakeMist
   *  0..1 (morning mist on the lakes), surf 0..1 (storm surf, the target: it eases here). Absent: the sea
   *  keeps exactly its old look. */
  sea?:{crystal:number;lakeMist:number;surf:number;/** Living cyan light in the shallows, 0..1 (clear closed night). */bioluminescence?:number};
  /** False where the caller already draws its own rain rings (the title). */
  rainRings?:boolean;
  water?:{foam?:Strip;ripples?:Strip;spot?:Strip};
  /** Where the fish are today, and which of them have rings on the water, how strong (0 to 1). */ spots?:readonly {x:number;y:number}[];rippling?:readonly {x:number;y:number}[];spotRipples?:number;
  /** Stretches of water in their rare state (`rules.waters[].rare`): a tint over the water and a soft shimmer. */
  rareWater?:readonly {x:number;y:number;w:number;h:number;tint?:string}[];
  /** Sheet of an animal named in the settings. */ sheet?:(ref:string)=>Strip|undefined;
  /** Things standing in the water (boats), in cells. */ stormComing?:boolean;afloat?:readonly {x:number;y:number;w:number;h:number}[];
  /** The Phaser screen: animals are listed here, to stand among the things, instead of painted. */ critters?:WorldItem[];
  farmAnimals?:readonly (FarmAnimal&{speciesDef:FarmSpecies})[];
  farmOnly?:boolean;
  /** Reduced motion: falling leaves stay off. Absent means motion is on. */
  motion?:boolean;
  /** Visible part, in cells, and canvas pixels per map pixel (used by the 2D view). */ view:{x:number;y:number;w:number;h:number;scale:number};
};
/** How fast ambient nature runs for a simulation tick interval, damped by
 *  the square root of the simulation speed: normal 1x, fast (80 ms) about
 *  1.9x, very fast (30 ms) about 3.2x. Only the visual clock advances more;
 *  no extra particle is born, so the frame costs the same. Reduced motion
 *  and light quality keep 1x. */
export function natureSpeedFactor(tickMs:number,calm=false){
  if(calm||!(tickMs>0))return 1;
  return Math.max(.5,Math.min(3.2,Math.sqrt(300/tickMs)));
}
/** Rain falls only a little faster with the game speed, and never denser. */
export function rainSpeedFactor(tickMs:number,calm=false){
  return Math.min(1.5,1+(natureSpeedFactor(tickMs,calm)-1)*.25);
}
/** In a storm nothing rises: spores, petals, dandelion seeds, chimney smoke,
 *  fire embers, waterfall mist and cooking steam stay down — the wind and
 *  the rain press everything to the ground or sideways. Ordinary rain keeps
 *  the old behaviour where it was already right; the lock is the storm's. */
export const risingParticlesAllowed=(weather:string)=>weather!=='storm';
/** A point on a sprite, normalised 0..1 across its drawn box. */
export type DripPoint={x:number;y:number};
/** Where drops may be born on a wet tree: the underside of the crown in
 *  the sprite itself, never the empty corners of its rectangle. For each
 *  sampled column of the alpha mask, the bottom of the topmost solid run
 *  (the canopy) is a birth point, as long as it ends well above the
 *  ground; columns where crown and trunk merge into one run to the foot
 *  give nothing, so no drop is born in mid-air beside the tree. */
export function dripPointsFromAlpha(alpha:ArrayLike<number>,width:number,height:number,threshold=24):DripPoint[]{
  const points:DripPoint[]=[];
  if(!(width>0&&height>0))return points;
  const step=Math.max(1,Math.floor(width/48));
  for(let x=0;x<width;x+=step){
    let top=-1;
    for(let y=0;y<height;y++){
      const solid=(alpha[y*width+x]??0)>threshold;
      if(solid&&top<0)top=y;
      if(!solid&&top>=0){
        const bottom=y-1;
        if(bottom-top>=height*.03&&bottom>height*.06&&bottom<height*.84)
          points.push({x:(x+.5)/width,y:(bottom+.5)/height});
        break;
      }
    }
  }
  return points;
}
/** No readable art: the lower rim of a crown ellipse, still never the
 *  corners of the box. */
export function fallbackDripPoints():DripPoint[]{
  return Array.from({length:17},(_,i)=>{
    const f=i/16,dx=(f-.5)*1.7;
    return {x:.5+dx*.44,y:.34+Math.sqrt(Math.max(0,1-dx*dx))*.3};
  });
}
const dripMasks=new WeakMap<object,DripPoint[]>();
/** Crown underside of a prop's own art, read once and kept per image. */
function dripPointsOf(strip:Strip|undefined):DripPoint[]{
  if(!strip?.complete||!strip.naturalWidth)return fallbackDripPoints();
  const held=dripMasks.get(strip);if(held)return held;
  let points=fallbackDripPoints();
  try{
    const w=Math.min(96,strip.naturalWidth),h=Math.max(1,Math.round(w*(strip.naturalHeight||strip.height||strip.naturalWidth)/strip.naturalWidth));
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d',{willReadFrequently:true});
    if(g){g.drawImage(strip as CanvasImageSource,0,0,w,h);
      const data=g.getImageData(0,0,w,h).data,alpha=new Uint8ClampedArray(w*h);
      for(let i=0;i<w*h;i++)alpha[i]=data[i*4+3];
      const found=dripPointsFromAlpha(alpha,w,h);
      if(found.length>=3)points=found;}
  }catch{/* tainted canvas: the ellipse rim stands in */}
  dripMasks.set(strip,points);return points;
}
/** Seconds that trees go on dripping after the rain. */
const DRIP=30;
/** Share of trees that drip after rain: some, never the whole wood at once. */
export const DRIP_SHARE=.4;
/** Stable per tree, so the same trees drip after every rain. */
export const dripsAfterRain=(x:number,y:number)=>hash(x,y,53)<DRIP_SHARE;
/** How wide a nest in a crown is drawn, in cells. */
export const NEST_SIZE=.9;
/** Fireflies are green, not yellow: a deep green halo, a bright green body of light and a mint core. */
export const FIREFLY={outer:'#1fe35c',mid:'#5cff78',core:'#dcffe4'} as const;
/** Rain on screen fades for about three seconds after the sky turns clear; fireflies wait for it to be gone,
 *  then come back slowly. In rain or storm the target is zero at once. The night
 *  level is the shared firefly gate: twilight is zero, full night is one. */
export function fireflyGlowStep(current:number,night:number|boolean,weather:string,drySeconds:number,seconds:number){
  const level=typeof night==='boolean'?(night?1:0):Math.max(0,Math.min(1,night));
  const target=weather==='clear'&&drySeconds>=3?level:0,step=Math.max(0,seconds)/(target>current?1.8:.45);
  return target>current?Math.min(target,current+step):Math.max(target,current-step);
}
/** Small pictures for what lies on the ground or the water, under whoever walks. */
const drawn=new Map<string,HTMLCanvasElement>();
function art(name:'print'|'puddle'|'leaf'|'surf'){
  let c=drawn.get(name);if(c)return c;
  c=document.createElement('canvas');[c.width,c.height]=name==='print'?[10,16]:name==='puddle'?[64,32]:name==='leaf'?[16,10]:[64,14];
  const g=c.getContext('2d')!,oval=(x:number,y:number,rx:number,ry:number,color:string)=>{g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill();};
  if(name==='print'){oval(5,6,3.5,5,'#6b4a26');oval(5,13,2.6,2.4,'#6b4a26');}
  else if(name==='puddle'){oval(30,17,28,12,'#3f6f8fb0');oval(44,14,17,10,'#3f6f8fb0');oval(28,16,22,9,'#6fa9cc90');g.strokeStyle='#d8f2ffaa';g.lineWidth=2;g.beginPath();g.moveTo(14,14);g.quadraticCurveTo(22,8,34,9);g.stroke();}
  else if(name==='leaf'){oval(8,5,7,3.6,'#7fb547');g.strokeStyle='#3f6b2a';g.lineWidth=1;g.beginPath();g.moveTo(1,5);g.lineTo(15,5);g.stroke();}
  else{g.lineCap='round';for(const [y,width,color] of [[5,4,'#ffffffe0'],[11,2,'#dff4ff90']] as const){g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(2,y);for(let x=2;x<=62;x+=10)g.quadraticCurveTo(x+5,y+(x%20<10?-3:3),Math.min(62,x+10),y);g.stroke();}}
  drawn.set(name,c);return c;
}
/** Something flat on the map, turned round its middle. Position and size in map pixels. */
const lay=(into:WorldItem[],key:string,name:Parameters<typeof art>[0],x:number,y:number,w:number,h:number,alpha:number,angle=0,depth=2)=>
  into.push({key,band:'ground',depth,x:x-w/2,y:y-h/2,w,h,picture:art(name),alpha,...angle?{angle,pivot:[x,y] as const}:{}});
/** For every river cell, the next one on the way to the sea. -1 where there is no way (a lake). */
const currents=new WeakMap<object,Int32Array>();
function currentOf(map:Scene){
  const materials=map.materials!;let next=currents.get(materials);if(next)return next;
  currents.set(materials,next=new Int32Array(materials.length).fill(-1));
  const {width,height}=map,around=(i:number)=>[i%width?i-1:-1,i%width<width-1?i+1:-1,i>=width?i-width:-1,i<width*(height-1)?i+width:-1].filter(n=>n>=0);
  const queue:number[]=[];
  for(let i=0;i<materials.length;i++)if(materials[i]?.endsWith(':rio')){const mouth=around(i).find(n=>materials[n]?.endsWith(':agua'));if(mouth!==undefined){next[i]=mouth;queue.push(i);}}
  for(let q=0;q<queue.length;q++){const i=queue[q]!;for(const n of around(i))if(next[n]===-1&&materials[n]?.endsWith(':rio')){next[n]=i;queue.push(n);}}
  return next;
}
/** The beach line as the ground draws it (curves included): short pieces, by cell, each facing the sea. */
type Surf={x:number;y:number;length:number;angle:number;nx:number;ny:number};
const coasts=new WeakMap<object,Map<number,Surf[]>>();
function coastOf(map:Scene){
  const materials=map.materials!;let cells=coasts.get(materials);if(cells)return cells;
  coasts.set(materials,cells=new Map());
  const {width,height}=map,curve=new Map((map.curves??[]).filter(q=>q.layer===undefined).map(q=>[q.x+','+q.y,q.smooth]));
  const at=(x:number,y:number)=>x>=0&&y>=0&&x<width&&y<height?materials[Math.floor(y)*width+Math.floor(x)]??'':'';
  const sea=(x:number,y:number)=>at(x,y).endsWith(':agua');
  for(const loop of outlines(width,height,(x,y)=>!sea(x,y),(x,y)=>curve.get(x+','+y)??0)){
    const mid=(i:number)=>{const a=loop[i%loop.length]!,b=loop[(i+1)%loop.length]!;return [(a[0]+b[0])/2,(a[1]+b[1])/2] as const;};
    for(let i=0;i<loop.length;i++){
      const [ax,ay]=mid(i),[bx,by]=mid(i+1),x=(ax+bx)/2,y=(ay+by)/2,length=Math.hypot(bx-ax,by-ay);
      if(x<0||y<0||x>=width||y>=height||length<.05)continue;
      let nx=-(by-ay)/length,ny=(bx-ax)/length;
      if(!sea(x+nx*.7,y+ny*.7)){nx=-nx;ny=-ny;}
      if(!sea(x+nx*.7,y+ny*.7)||![.4,1.1].some(d=>at(x-nx*d,y-ny*d).endsWith(':areia')))continue;
      // The piece reads left to right with the water below it.
      const key=Math.floor(y)*width+Math.floor(x),list=cells.get(key)??[];
      list.push({x,y,length,angle:Math.atan2(-nx,ny),nx,ny});cells.set(key,list);
    }
  }
  return cells;
}
const hash=(a:number,b:number,c=0)=>{const n=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return n-Math.floor(n);};
/** Share of each tree's own cycle spent shedding leaves. The rest is a real
 *  pause: a short burst now and then, never every tree shedding all the time.
 *  Phases differ by tree, so only about this share of trees is active at once. */
export const LEAF_BURST_SHARE=.2;
/** Where a tree is in its leaf burst, 0..1, or null while it is pausing.
 *  Each tree has its own 18-28s cycle and phase; the burst is the first
 *  fifth of it (about 4-6s), followed by a 14-22s pause. */
export function leafBurst(x:number,y:number,clock:number){
  const period=18+hash(x,y,71)*10;
  const phase=((clock/period+hash(x,y,73))%1+1)%1;
  return phase<LEAF_BURST_SHARE?phase/LEAF_BURST_SHARE:null;
}
/** Average colour of a sprite, for the soft reflection smudges on the water: computed once per image
 *  and kept, so a reflection costs the same as any other speck. Tainted or empty art gives a calm green. */
const tints=new WeakMap<object,string>();
function averageColour(strip:Strip){
  const held=tints.get(strip);if(held)return held;
  let colour='#7c8f6b';
  try{
    const c=document.createElement('canvas');c.width=c.height=1;const g=c.getContext('2d');
    if(g){g.drawImage(strip as CanvasImageSource,0,0,1,1);const d=g.getImageData(0,0,1,1).data,a=d[3]/255;
      if(a>.02){const un=(v:number)=>Math.max(0,Math.min(255,Math.round(v/a)));colour='#'+[un(d[0]),un(d[1]),un(d[2])].map(v=>v.toString(16).padStart(2,'0')).join('');}}
  }catch{/* tainted canvas: keep the neutral colour */}
  tints.set(strip,colour);return colour;
}
type Wake={x:number;y:number;vx:number;vy:number;at:number;until:number};

/** One ant dot around its mound, in cells. Each ant keeps its own short trail
 *  and walks it out and back on a smooth cosine, easing as it turns at the
 *  hole and at the far end, so its position never jumps from one place to
 *  another. `retreat` (0 out, 1 all inside before a storm) pulls it back to
 *  the hole along the same trail and fades it there. Null once it is inside. */
export function anthillAnt(x:number,y:number,i:number,big:boolean,clock:number,retreat=0){
  const gone=Math.max(0,Math.min(1,retreat*1.6-hash(i,y,3)*.6));
  if(gone>=.97)return null;
  const angle=hash(x,i,y)*Math.PI*2,reach=big?.68:.42,period=7+hash(i,x,11)*5;
  const trip=.5-.5*Math.cos((clock/period+hash(i,y,7))*Math.PI*2);
  const out=(.08+(reach-.08)*trip)*(1-gone);
  // A small sideways wiggle while walking, still on the same trail.
  const wiggle=Math.sin(clock*2.2+i*1.7+hash(i,x,y)*6)*.018*Math.sin(trip*Math.PI)*(1-gone);
  return {x:x+.5+Math.cos(angle)*out-Math.sin(angle)*wiggle,
    y:y+.72+(Math.sin(angle)*out+Math.cos(angle)*wiggle)*.55,
    alpha:.95*Math.min(1,(1-gone)/.15)};
}

export function createParticles(enabled=true){
  let clock=0,drips=0,wet=false,dry=3,fireflyLight=0;
  /** Storm surf eases in and out over a couple of seconds; boats that move leave a short wake. */
  let surfNow=0;
  const wakes=new Map<number,Wake>();
  /** Dandelion seeds shaken loose by a passer-by, with a cooldown per plant; feathers shed by birds. */
  const seeded=new Map<string,number>(),seedsOut:{x:number;y:number;at:number;life:number;seed:number}[]=[],shed=new Set<string>();
  const feathers:{x:number;y:number;at:number;life:number;tilt:number;seed:number;color:string}[]=[];
  /** Last landing already turned into a branch tremor, per bird (small map, never saved). */
  const perchNudge=new Map<string,number>();
  const wild=createWildlife();
  const farmArt=new Map<string,HTMLCanvasElement>();
  const critterArt=new Map<string,HTMLCanvasElement>();
  /** What may come out of what is felled, by what it gave. */
  const hiding:Record<string,{chance:number;come:string[]}[]>={
    tree:[{chance:.35,come:['passarinho','passarinho','passarinho']},{chance:.2,come:['lagarto']},{chance:.1,come:['sapo']},{chance:.1,come:['joaninha','borboleta']}],
    pedra:[{chance:.2,come:['lagarto']},{chance:.08,come:['caranguejo']}],
    planta:[{chance:.2,come:['borboleta','borboleta']},{chance:.1,come:['sapo']},{chance:.1,come:['joaninha']}],
  };
  const dust:{x:number;y:number;at:number;seed:number}[]=[],stepped=new Map<string,number>();
  /** Footprints in the sand, splashes at the water's edge, and how soaked the ground is. */
  const prints:{x:number;y:number;angle:number;at:number;lasts:number;n:number}[]=[],paced=new Map<string,{at:number;x:number;y:number;foot:number}>(),splashes:{x:number;y:number;at:number}[]=[];
  const thuds:{x:number;y:number;side:number;at:number}[]=[];
  let soak=0,stepNumber=0;
  /** How far into the hole the ants are, from 0 (out) to 1. */
  let antsIn=0,antsAt=0;
  /** Bees after someone, and ants running from a broken mound. */
  const swarms=new Map<string,number>(),chases=new Map<string,{from:number;until:number;x:number;y:number;dx:number;dy:number;stung:number;sting:()=>void;home?:{x:number;y:number}}>(),broken:{x:number;y:number;at:number}[]=[];
  /** Stars and hearts that rise over somebody for a moment. */
  const bursts:{id:string;kind:'stars'|'hearts';at:number}[]=[];
  /** Colourful bits thrown up over somebody (the new-house celebration). */
  const confetti:{id:string;color:string;count:number;at:number}[]=[];
  return {
    /** A trunk hits the ground: dust and splinters all along it. */
    thud(x:number,y:number,side:number,delay:number){if(!enabled)return;thuds.push({x,y,side,at:clock+delay});},
    burst(id:string,kind:'stars'|'hearts'){if(!enabled)return;bursts.push({id,kind,at:clock});},
    /** A burst of small coloured bits springing up and fluttering down over a character. */
    confetti(id:string,color:string,count:number){if(!enabled)return;confetti.push({id,color,count,at:clock});},
    swarm(id:string,seconds=8){swarms.set(id,clock+seconds);},
    /** The swarm runs after someone: falls behind, darts in and stings, over and over. */
    /** With a home (hive still in its tree) the bees fly back to it afterwards; without one they scatter and leave for good. */
    chase(id:string,seconds:number,sting:()=>void,home?:{x:number;y:number}){swarms.delete(id);chases.set(id,{from:clock,until:clock+seconds,x:NaN,y:0,dx:1,dy:0,stung:0,sting,home});},
    scatter(x:number,y:number){broken.push({x,y,at:clock});},
    /** A tree came down, a rock broke or a plant was cut: sometimes someone was living there. */
    disturb(x:number,y:number,what:string){
      let luck=hash(x,y,clock);
      for(const h of hiding[what]??[]){if(luck<h.chance){wild.startle(x,y,h.come,clock);return;}luck-=h.chance;}
    },
    draw(pen:Pen,s:AirState,seconds:number){
      clock+=seconds;
      const raining=s.weather!=='clear',storm=!risingParticlesAllowed(s.weather);
      if(wet&&!raining)drips=clock+DRIP;
      wet=raining;dry=raining?0:dry+seconds;
      fireflyLight=fireflyGlowStep(fireflyLight,s.fireflies??s.dark,s.weather,dry,seconds);
      const surfGoal=s.sea?.surf??0;surfNow+=Math.sign(surfGoal-surfNow)*Math.min(Math.abs(surfGoal-surfNow),Math.max(0,seconds)/2.5);
      const t=s.map.tileSize,{view}=s;
      // Positions are given in cells and handed to the pen in map pixels.
      const dot=(x:number,y:number,r:number,color:string,alpha:number)=>pen.dot(x*t,y*t,r*t,color,alpha);
      const halo=(x:number,y:number,r:number,color:string,alpha:number)=>pen.glow(x*t,y*t,r*t,color,alpha);
      const petal=(x:number,y:number,r:number,turn:number,color:string,alpha:number)=>pen.oval(x*t,y*t,r*t,r*t*.5,turn,color,alpha);
      const materials=s.map.materials,outside=s.map.weatherExposed!==false;
      const kindAt=(x:number,y:number)=>materials&&x>=0&&y>=0&&x<s.map.width&&y<s.map.height?materials[y*s.map.width+x]??'':'';
      const wetAt=(x:number,y:number)=>[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>/:(agua|rio)$/.test(kindAt(x+a!,y+b!)));
      /* Footprints in the sand, and a splash for whoever walks along the water's edge.
         Cheap and readable, so they run in light quality too (the farmOnly path below
         returns before the ambient layer) and on screens without the Phaser world list
         (title, 2D fallback), where the pen draws them instead of listing them. */
      const footprints=()=>{
        for(const a of s.actors){
          if(!a.moving||a.hidden)continue;
          const last=paced.get(a.id);if(last&&clock-last.at<.2)continue;
          const x=Math.round(a.x),y=Math.round(a.y),foot=1-(last?.foot??0);
          paced.set(a.id,{at:clock,x:a.x,y:a.y,foot});
          if(!kindAt(x,y).endsWith(':areia'))continue;
          const dx=last?a.x-last.x:0,dy=last?a.y-last.y:1,far=Math.hypot(dx,dy);if(far<.02||far>1.5)continue;
          const edge=wetAt(x,y),off=(foot?.11:-.11)/far;
          /* The print is where the foot just was, never ahead of the walker:
             spawning it at the current spot put it in the cell in front. */
          const px=(last?.x??a.x)+.5,py=(last?.y??a.y)+.62;
          prints.push({x:px-dy*off,y:py+dx*off*.6,angle:Math.atan2(dx,-dy),at:clock,lasts:edge?2.8:16,n:stepNumber++});
          if(edge)splashes.push({x:px,y:py,at:clock});
        }
        while(prints.length>240||prints.length&&clock-prints[0]!.at>16)prints.shift();
        while(splashes.length&&clock-splashes[0]!.at>.6)splashes.shift();
        for(const p of prints){
          const age=clock-p.at;if(age>=p.lasts)continue;
          if(p.x<view.x-1||p.y<view.y-1||p.x>view.x+view.w+1||p.y>view.y+view.h+1)continue;
          const alpha=.62*Math.min(1,(p.lasts-age)/(p.lasts*.3));
          if(s.critters)lay(s.critters,'print:'+p.n,'print',p.x*t,p.y*t,t*.2,t*.3,alpha,p.angle);
          else{
            const fx=Math.sin(p.angle),fy=-Math.cos(p.angle),turn=p.angle-Math.PI/2;
            pen.oval((p.x+fx*.07)*t,(p.y+fy*.07)*t,t*.075,t*.11,turn,'#6b4a26',alpha);
            pen.oval((p.x-fx*.09)*t,(p.y-fy*.09)*t,t*.06,t*.07,turn,'#6b4a26',alpha);
          }
        }
        for(const p of splashes){
          const life=(clock-p.at)/.6;
          pen.ring(p.x*t,p.y*t,t*(.1+life*.35),t*(.04+life*.14),'#e7f8ff',t*.03,1-life);
          for(let i=0;i<5;i++)dot(p.x+(i-2)*.09*(1+life),p.y-Math.sin(life*Math.PI)*(.12+hash(i,p.at)*.18),.03*(1-life*.6),'#e7f8ff',1-life);
        }
      };
      // Zoomed far out there would be thousands of specks nobody can see.
      const few=!s.farmOnly&&view.w*view.h<=2200;
      const defs=new Map((s.project.packs??[]).flatMap(k=>k.props.map(d=>[k.id+':'+d.id,d] as const)));
      if(enabled&&few&&s.water)drawWater(pen,s,defs,clock,raining,s.meteors??false,surfNow,wakes);
      if(enabled&&few&&s.spotRipples)for(const p of s.rippling??[]){
        if(p.x<view.x-2||p.y<view.y-2||p.x>view.x+view.w+1||p.y>view.y+view.h+1)continue;
        // Three rings, one after the other, wide and flat as seen from above; each spot at its own beat.
        for(let i=0;i<3;i++){
          const q=(clock/2.6+hash(p.x,p.y,9)+i/3)%1,fade=Math.min(1,q*5)*(1-q);
          pen.ring((p.x+.5)*t,(p.y+.5)*t,t*(.2+q*.95),t*(.12+q*.57),'#e8f7ff',t*.05,fade*s.spotRipples*(s.dark?.55:.85));
        }
      }
      const spot=s.water?.spot;
      if(enabled&&few&&spot?.complete&&spot.naturalWidth){
        const size=spot.height;
        for(const p of s.spots??[])if(p.x>=view.x-1&&p.y>=view.y-1&&p.x<=view.x+view.w&&p.y<=view.y+view.h)
          pen.image(spot as HTMLImageElement,[(Math.floor(clock*6+hash(p.x,p.y)*6)%(spot.naturalWidth/size))*size,0,size,size],(p.x-.15)*t,(p.y-.15)*t,t*1.3,t*1.3,s.dark?.7:1);
      }
      const animals=few?s.project.settings?.wildlife:undefined;
      if(animals){
        const sheets=new Map(animals.map(k=>[k.id,k.sheet?s.sheet?.(k.sheet):undefined] as const));
        const behaviors=new Map(animals.map(k=>[k.id,k.behavior] as const));
        for(const c of wild.list(animals,{map:s.map,view,time:clock,dark:s.dark,raining,actors:s.actors})){
          // A bird settling on a tree shakes the branch it touched (Fase D): one tap per landing.
          if(c.branch&&c.landed!==undefined&&c.landed<.16){
            const key=c.kind+':'+c.key;
            if(clock-(perchNudge.get(key)??-9)>1){if(perchNudge.size>160)perchNudge.clear();perchNudge.set(key,clock);branchTap(c.branch.x,c.branch.y);}
          }
          // Now and then a feather comes loose from a bird overhead: ephemeral, never an item.
          if((c.kind==='passarinho'||c.kind==='gaivota')&&c.alpha>.5&&!raining){
            const bucket=Math.floor(clock/7),fkey=c.key+':'+bucket;
            if(hash(bucket,c.x,c.y)<.22&&!shed.has(fkey)){
              if(shed.size>240)shed.clear();
              shed.add(fkey);
              feathers.push({x:c.x,y:c.y-c.lift+.1,at:clock,life:4+hash(bucket,c.x,11)*1.5,tilt:(hash(bucket,c.x,7)-.5)*2,seed:hash(bucket,c.y,9)*6.28,color:c.kind==='gaivota'?'#f4f4f2':c.colors?.wing??'#d9d2c4'});
            }
          }
          // Sand flying while a crab digs in or surfaces: grains arc out of
          // the hole and fall back, each on its own beat.
          if(c.digging){
            pen.oval(c.x*t,c.y*t,t*.3*c.digging,t*.11*c.digging,0,'#c9a86a',.55*c.digging);
            for(let i=0;i<14;i++){
              const life=(clock*2.2+hash(i,c.x*7,c.y*13))%1,side=hash(i,c.y,c.x)-.5;
              dot(c.x+side*(.25+life*.75),c.y-.04-Math.sin(life*Math.PI)*(.12+hash(i,c.x)*.22),
                .028*(1-life*.5),i%3?'#e3c98f':'#c9a86a',(1-life)*.9*c.digging);
            }
          }
          const strip=sheets.get(c.kind);if(!strip?.complete||!strip.naturalWidth)continue;
          const size=strip.height,w=c.size*t,sunk=(c.sink??0)*c.size*.55;
          // A coloured critter (a butterfly) is repainted in code, frame by
          // frame, and cached: strong wing colours and a pattern, not a tint
          // multiplied over whatever colour the sheet already had.
          let picture:HTMLImageElement|HTMLCanvasElement=strip as HTMLImageElement;
          let crop:readonly [number,number,number,number]=[c.frame*size,0,size,size];
          if(c.colors){
            const bird=behaviors.get(c.kind)==='bird';
            const cacheKey=[c.kind,c.frame,strip.naturalWidth,c.colors.wing,c.colors.accent,c.colors.pattern,bird?'bird':'wing'].join(':');
            let painted=critterArt.get(cacheKey);
            if(!painted){
              painted=document.createElement('canvas');painted.width=size;painted.height=size;
              const g=painted.getContext('2d');
              if(g){g.drawImage(strip as HTMLImageElement,c.frame*size,0,size,size,0,0,size,size);
                const data=g.getImageData(0,0,size,size);
                data.data.set(bird?recolorBirdPixels(data.data,size,size,c.colors):recolorCritterPixels(data.data,size,size,c.colors));
                g.putImageData(data,0,0);}
              if(critterArt.size>512)critterArt.clear();
              critterArt.set(cacheKey,painted);
            }
            picture=painted;crop=[0,0,size,size];
          }
          if(s.critters){
            s.critters.push({key:c.kind+':'+c.key,band:c.lift>.25?'over':'standing',depth:c.y*t,x:c.x*t-w/2,y:(c.y-c.lift+sunk)*t-w*.82,w,h:w,
              picture,crop,alpha:c.alpha,flip:c.flip});
            continue;
          }
          pen.image(picture,crop,c.x*t-w/2,(c.y-c.lift+sunk)*t-w*.82,w,w,c.alpha*(s.dark?.6:1),0,c.flip);
        }
      }

      // Domestic animals: persistent, drawn among scenery when art is linked.
      // Missing sheet/masks skip drawing only; simulation/save never wait.
      for(const animal of s.farmAnimals??[]){
        const species=animal.speciesDef,art=species.art,strip=art?.sheet?s.sheet?.(art.sheet):undefined;
        if(!art||!strip?.complete||!strip.naturalWidth)continue;
        const fw=art.frameWidth,fh=art.frameHeight,frame=farmFrame(animal,clock,art.fps);
        const sx=(frame%5)*fw,sy=Math.floor(frame/5)*fh;
        const cacheKey=[animal.id,animal.variant,animal.pattern,frame,strip.naturalWidth].join(':');
        let picture=farmArt.get(cacheKey);
        if(!picture){
          picture=document.createElement('canvas');picture.width=fw;picture.height=fh;
          const g=picture.getContext('2d');if(!g)continue;
          g.drawImage(strip as HTMLImageElement,sx,sy,fw,fh,0,0,fw,fh);
          const maskPixels=(ref?:string)=>{
            const mask=ref?s.sheet?.(ref):undefined;
            if(!mask?.complete||!mask.naturalWidth)return undefined;
            const c=document.createElement('canvas');c.width=fw;c.height=fh;
            const mg=c.getContext('2d');if(!mg)return undefined;
            mg.drawImage(mask as HTMLImageElement,sx,sy,fw,fh,0,0,fw,fh);
            return mg.getImageData(0,0,fw,fh).data;
          };
          const regions=maskPixels(art.regions),patterns=maskPixels(art.patternsMask);
          if(regions||patterns){
            const data=g.getImageData(0,0,fw,fh);
            data.data.set(recolorFarmPixels(data.data,regions,patterns,farmPalette(species,animal),animal.pattern));
            g.putImageData(data,0,0);
          }
          if(farmArt.size>512)farmArt.clear();
          farmArt.set(cacheKey,picture);
        }
        const w=species.size*t,h=w*fh/fw;
        const x=animal.x*t-w*(art.anchor.x/fw),y=animal.y*t-h*(art.anchor.y/fh);
        if(s.critters)s.critters.push({key:'farm:'+animal.id,band:'standing',depth:animal.y*t,x,y,w,h,picture,alpha:1});
        else pen.image(picture,[0,0,fw,fh],x,y,w,h,s.dark?.65:1);
      }
      if(s.farmOnly){if(enabled)footprints();return;}
      /* Bichos do cenário (formigas, abelhas, formigueiros, ninhos): continuam de pé
         mesmo com o módulo de partículas desligado. */
      // Arriving in the middle of the rain, they are already inside.
      if(raining&&!antsAt)antsIn=1;
      antsIn=Math.max(0,Math.min(1,antsIn+(s.stormComing?1:-1)*Math.max(0,Math.min(1,clock-antsAt))/8));antsAt=clock;
      const nature=s.project.settings?.nature;
      if(nature&&few){
        const names=natureNames(nature),nest=s.sheet?.(nature.pack+':'+names.nest);
        for(const p of s.map.packProps??[]){
          if(p.x<view.x-3||p.y<view.y-1||p.x>view.x+view.w+3||p.y>view.y+view.h+4)continue;
          if(p.pack===nature.pack&&isAnthill(names,p.prop)){
            const big=isBig(names,p.prop);
            // Little dots walking out and back along their own short trails,
            // staying around the mound; before a storm they head for the hole.
            for(let i=0;i<(big?14:5);i++){
              const ant=anthillAnt(p.x,p.y,i,big,clock,antsIn);
              if(ant)dot(ant.x,ant.y,.022,'#2a120c',ant.alpha);
            }
          }else if(nest?.complete&&nest.naturalWidth&&nature.nests.trees.includes(p.pack+':'+p.prop)&&hasNest(s.project.id,p.id,nature.nests.percent)){
            const def=defs.get(p.pack+':'+p.prop);if(!def)continue;
            const {left,top,w:nw,h:nh}=propDrawBounds(def,p.x,p.y);
            pen.image(nest as HTMLImageElement,[0,0,nest.height,nest.height],(left+nw*.5-NEST_SIZE/2)*t,(top+nh*.2)*t,t*NEST_SIZE,t*NEST_SIZE,s.dark?.6:1);
          }
        }
      }
      for(const [id,until] of swarms){
        const a=s.actors.find(x=>x.id===id);
        if(clock>until||!a){swarms.delete(id);continue;}
        for(let i=0;i<12;i++){
          const turn=clock*(5+hash(i,1)*4)+i*2.3,r=.25+hash(i,2)*.4;
          dot(a.x+.5+Math.cos(turn)*r,a.y+.15+Math.sin(turn*1.7)*r*.6,.035,'#ffd21f',1);dot(a.x+.5+Math.cos(turn)*r+.03,a.y+.15+Math.sin(turn*1.7)*r*.6,.022,'#2a1c05',1);
        }
      }
      for(const [id,c] of chases){
        const a=s.actors.find(x=>x.id===id);
        // After the chase: back to the hive if it still hangs in its tree, otherwise scatter and leave.
        const leaving=(clock-c.until)/1.8;
        if(leaving>=1||!a&&leaving<0){chases.delete(id);continue;}
        if(a&&leaving<0){const mx=a.x-c.x,my=a.y-c.y,far=Math.hypot(mx,my);
          if(far>.01&&far<2){c.dx=mx/far;c.dy=my/far;}
          c.x=a.x;c.y=a.y;}
        const age=clock-c.from,round=Math.max(0,age-.9)/1.4,part=round%1;
        const lag=age<.9?1.3:part<.72?1.7*Math.sin(part/.72*Math.PI/2):1.7*(1-(part-.72)/.28);
        if(leaving<0&&Math.floor(round)>c.stung){c.stung=Math.floor(round);c.sting();}
        const ease=leaving<=0?0:leaving*leaving*(3-2*leaving);
        for(let i=0;i<14;i++){
          const turn=clock*(5+hash(i,1)*4)+i*2.3,r=.2+hash(i,2)*.35,back=lag*(.7+hash(i,3)*.6);
          let x=c.x+.5-c.dx*back+Math.cos(turn)*r,y=c.y+.2-c.dy*back+Math.sin(turn*1.7)*r*.6;
          if(leaving>0){const tx=c.home?c.home.x+Math.cos(turn)*r*.4:x+(hash(i,7)-.5)*7,ty=c.home?c.home.y+Math.sin(turn*1.7)*r*.3:y-2.5-hash(i,8)*2;
            x+=(tx-x)*ease;y+=(ty-y)*ease;}
          const alpha=leaving>0&&!c.home?1-leaving:1;
          dot(x,y,.035,'#ffd21f',alpha);dot(x+.03,y,.022,'#2a1c05',alpha);
        }
      }
      while(broken.length&&clock-broken[0].at>2.5)broken.shift();
      for(const b of broken){
        const life=(clock-b.at)/2.5;
        for(let i=0;i<30;i++){const a=hash(i,b.x,b.y)*Math.PI*2,far=life*(.5+hash(i,b.y)*1.6);dot(b.x+.5+Math.cos(a)*far+Math.sin(clock*12+i)*.03,b.y+.7+Math.sin(a)*far*.6,.024,'#2a120c',1-life);}
      }
      /* Partículas, clima e efeitos: com o módulo desligado, param aqui. */
      if(!enabled)return;
      /* Fireflies and pollen are pure ambient life: nobody clicks, collects or stands in
         front of them, so on the Phaser screen they live in SpriteGPULayer groups,
         populated once per map and animated by the shader. Everything interactive keeps
         its own sprite. Without a GPU layer the same specks are drawn by hand below. */
      const rules=few?s.project.settings?.particles??[]:[];
      const byProp=new Map<string,string[]>();
      for(const r of rules)for(const ref of r.props)byProp.set(ref,[...byProp.get(ref)??[],r.kind]);
      const kindsOf=(pack:string,prop:string)=>byProp.get(pack+':'+prop)??byProp.get(pack+':*')??[];
      const ambientProps=few?(s.map.packProps??[]).filter(q=>kindsOf(q.pack,q.prop).some(k=>k==='fireflies'||k==='pollen')):[];
      let ambientHash=ambientProps.length*2654435761>>>0;
      for(const q of ambientProps)ambientHash=(ambientHash^((q.x*73856093)^(q.y*19349663)^((q.pack+':'+q.prop).length*83492791)))>>>0;
      const ambientKey=s.map.id+':'+t+':'+ambientHash+':'+JSON.stringify(s.project.settings?.fireflyGroves??[])+':'+JSON.stringify(rules);
      const fireflySpecks=(x:number,y:number,seed:number):AmbientSpeck[]=>{
        const period=3+seed*3,phase=seed,drift={driftX:1.6*t,driftY:t,period,phase,pulse:.85};
        return [
          {x:x*t,y:y*t,size:.92*t,color:FIREFLY.outer,alpha:.34,shape:'soft',...drift},
          {x:x*t,y:y*t,size:.46*t,color:FIREFLY.mid,alpha:.68,shape:'soft',...drift},
          {x:x*t,y:y*t,size:.07*t,color:FIREFLY.core,alpha:1,shape:'dot',...drift}];
      };
      const gpuFireflies=!!pen.ambient&&few&&pen.ambient('fireflies',ambientKey,()=>{
        const specks:AmbientSpeck[]=[];
        for(const grove of s.project.settings?.fireflyGroves??[])for(let i=0;i<grove.count;i++){
          const far=Math.sqrt(hash(i,grove.x,1))*grove.radius,turn=hash(i,grove.y,2)*Math.PI*2;
          specks.push(...fireflySpecks(grove.x+.5+Math.cos(turn)*far,grove.y+.5+Math.sin(turn)*far,hash(i,grove.x+grove.y,7)));
        }
        for(const q of ambientProps){
          if(!kindsOf(q.pack,q.prop).includes('fireflies'))continue;
          const seed=hash(q.x,q.y);if(seed>.25)continue;
          for(let i=0;i<(seed>.12?2:1);i++)specks.push(...fireflySpecks(q.x+.5,q.y,hash(q.x+i,q.y,11)));
        }
        return specks;
      },fireflyLight,'add');
      const gpuPollen=!!pen.ambient&&few&&pen.ambient('pollen',ambientKey,()=>{
        const specks:AmbientSpeck[]=[];
        for(const q of ambientProps){
          if(!kindsOf(q.pack,q.prop).includes('pollen'))continue;
          const seed=hash(q.x,q.y);
          for(let i=0;i<3;i++)specks.push({x:(q.x+.5+(hash(i,q.x,q.y)-.5)*.7)*t,y:(q.y+.2+(hash(q.y,i,q.x)-.5)*.5)*t,
            size:.07*t,color:'#fff2a8',alpha:.8,shape:'dot',driftX:.9*t,driftY:.6*t,period:4+seed*3+i,phase:hash(i,q.y,13),pulse:.55});
        }
        return specks;
      },s.dark||raining?0:1,'normal');
      /* Prado vivo (Fase G): folhas de capim decorativas na camada GPU (SpriteGPULayer), no
         mesmo vento compartilhado da grama do mapa (docs/WIND.md). Pura decoração: nada se
         colhe, clica ou colide numa folha, por isso podem viver na GPU; sem WebGL o prado fica
         só com a arte do mapa, sem legado paralelo. A camada só é repovoada quando muda o
         mapa, a regra ou um degrau grosseiro do vento. */
      const meadow=meadowRulesOf(s.project);
      if(meadow&&few&&pen.blades){
        const at=s.wind?.(view.x+view.w/2,view.y+view.h/2);
        const answer=at?windAnswer(windRulesOf(s.project),'grama',at):undefined;
        const motion=s.motion!==false,step=meadowWindStep(at);
        const key=['meadow',s.map.id,t,step,motion?'m':'s',[...meadow.materials].sort().join(','),meadow.colors.join(''),
          meadow.density,meadow.size,meadow.alpha,meadow.cap].join(':');
        pen.blades('meadow',key,()=>meadowBlades(meadow,s.map,t,
          answer?{x:answer.x,lean:answer.lean,sway:answer.sway,speed:at?.speed??0}:undefined,motion),1);
      }
      // Groves: the same fireflies, in the same corners, every clear night.
      if(!gpuFireflies&&few&&!raining&&fireflyLight>.01)for(const grove of s.project.settings?.fireflyGroves??[]){
        if(grove.x+grove.radius+2<view.x||grove.y+grove.radius+2<view.y||grove.x-grove.radius-2>view.x+view.w||grove.y-grove.radius-2>view.y+view.h)continue;
        for(let i=0;i<grove.count;i++){
          const far=Math.sqrt(hash(i,grove.x,1))*grove.radius,turn=hash(i,grove.y,2)*Math.PI*2,a=clock*(.3+hash(i,3)*.4)+i;
          const x=grove.x+.5+Math.cos(turn)*far+Math.sin(a)*.8+Math.sin(a*2.7)*.25,y=grove.y+.5+Math.sin(turn)*far+Math.cos(a*.8)*.5,blink=Math.max(0,Math.sin(clock*1.6+i*2.4));
          halo(x,y,.46,FIREFLY.outer,(.04+.3*blink)*fireflyLight);halo(x,y,.23,FIREFLY.mid,(.1+.58*blink)*fireflyLight);dot(x,y,.032,FIREFLY.core,(.3+.7*blink)*fireflyLight);
        }
      }
      for(const l of s.glows)halo(l.x+.5,l.y+.6,.95+.1*Math.sin(clock*1.7+l.x*7+l.y*3),l.color,.6);
      if(s.dark)for(const p of s.map.packProps??[]){
        if(p.x<view.x-4||p.y<view.y-4||p.x>view.x+view.w+4||p.y>view.y+view.h+4)continue;
        const own=defs.get(p.pack+':'+p.prop),def=own?.night?defs.get(p.pack+':'+own.night):own;if(!def?.glow&&def?.effect!=='fire')continue;
        const flicker=Math.sin(clock*7+p.x*5)*.5+Math.sin(clock*11.3+p.y*3)*.5;
        halo(p.x+.5,p.y+(def.effect==='fire'?.5:-.4),(def.effect==='fire'?1.7:1.25)+flicker*.1,def.glowColor??'#ffb45e',.2+flicker*.05);
      }
      for(const p of few?s.map.packProps??[]:[]){
        const ref=p.pack+':'+p.prop,def=defs.get(ref);if(!def)continue;
        if(p.x<view.x-def.w||p.y<view.y-2||p.x>view.x+view.w+def.w||p.y>view.y+view.h+def.h)continue;
        const kinds=byProp.get(ref)??byProp.get(p.pack+':*')??[],seed=hash(p.x,p.y);
        const {left,top,w:dw,h:dh}=propDrawBounds(def,p.x,p.y),cx=left+dw/2,cy=top+dh*.35,ground=top+dh-.15;
        if(def.beam){
          /* A lighthouse beam (docs/WEATHER.md): a soft shaft turning on the clock, painted only where it
             falls on water or beach, under the same fog rule as everything on this layer. At night only. */
          const level=s.lampLevel??(s.dark?1:0);
          if(level>.02){
            const radius=def.beam.radius??8,color=def.beam.color??'#fff0c4',turn=beamSweep(clock*1000,{periodMs:def.beam.periodMs??11000}).angle;
            const mats=s.map.materials,ox=cx,oy=p.y+.55;
            const onCoast=(x:number,y:number)=>{const xx=Math.floor(x),yy=Math.floor(y);return !!mats&&xx>=0&&yy>=0&&xx<s.map.width&&yy<s.map.height&&/:(agua|areia)$/.test(mats[yy*s.map.width+xx]??'');};
            pen.glow((left+dw/2)*t,(top+dh*.2)*t,t*.85,color,.24*level);
            for(let k=0;k<7;k++){
              const d=radius*(k+.5)/7,px=ox+Math.cos(turn)*d,py=oy+Math.sin(turn)*d;
              if(!onCoast(px,py))continue;
              pen.glow(px*t,py*t,t*(.4+d*.42),color,level*.15*(1-.45*k/6)*(.8+.2*Math.sin(clock*3+k)));
            }
          }
        }
        if(def.effect==='waterfall'&&!storm){
          // Mist breathing off the plunge pool, and foam flecks where the fall lands.
          // The falling water, rock and pool are the prop's own animated art.
          for(let i=0;i<14;i++){
            const life=(clock/2.8+i/14+seed)%1,spread=(hash(i,p.x,p.y)-.5)*dw*.62;
            const x=cx+spread+Math.sin(life*5+i*1.7)*.22*life,y=ground-.12-life*1.15;
            halo(x,y,.34+life*.55,'#eaf7ff',Math.sin(life*Math.PI)*(s.dark?.07:.15));
          }
          for(let i=0;i<10;i++){
            const life=(clock/1.1+i/10+seed)%1,x=cx+(hash(p.y,i,p.x)-.5)*dw*.5;
            dot(x,ground-.16-Math.sin(life*Math.PI)*.16,.028,'#ffffff',(1-life)*(s.dark?.35:.8));
          }
        }
        if(def.effect==='fire'&&!storm)for(let i=0;i<7;i++){
          const life=(clock/1.4+i/7+seed)%1,x=p.x+.5+Math.sin(life*7+i*2.4)*.22*life+(hash(i,p.x)-.5)*.3,y=p.y+.6-life*1.5;
          halo(x,y,.09,'#ffb347',(1-life)*.7);dot(x,y,.022,i%3?'#ffd166':'#ff7b29',1-life);
        }
        const air=s.wind?.(p.x,p.y);
        /* Dew on the grass and flowers at first light, and pale cotton tufts now and then on a breeze. */
        if(s.dew&&(def.sway||def.ground)){
          for(let i=0;i<2;i++){
            if(hash(p.x+i,p.y,i+17)>.55)continue;
            const tw=.5+.5*Math.sin(clock*(1.2+i*.5)+hash(i,p.x,p.y)*6.28);
            dot(cx+(hash(i,p.y)-.5)*dw*.7,cy+(hash(p.y,i+3)-.5)*.4,.022,'#f4fbff',s.dew*(.16+.46*tw)*(s.dark?.35:1));
          }
        }
        if(!raining&&air&&air.speed>.03&&(def.sway||def.ground)){
          const h1=hash(p.x,p.y,151);
          if(h1<.5){
            const life=(clock/(7+h1*6)+hash(p.x,p.y,153))%1,a=Math.sin(life*Math.PI)*(s.dark?.22:.5)*Math.min(1,air.speed*7);
            if(a>.02){
              const x=cx+(hash(p.y,p.x,155)-.35)*dw*.6+life*air.x*(.7+air.speed*1.5),y=cy-def.h*.25+life*(.4+Math.sin(life*5+p.x)*.22)+life*air.y*air.speed*.5;
              dot(x,y,.045+.02*Math.sin(life*9),'#f6f4ea',a);dot(x+.03,y-.02,.03,'#ffffff',a*.8);
            }
          }
        }
        const petalArt=s.sheet?.(p.pack+':'+p.prop),petalColour=petalArt?.complete&&petalArt.naturalWidth?averageColour(petalArt):'#ff9ec7';
        for(const kind of kinds){
          if(kind==='leaves'||kind==='petals'){
            if(kind==='leaves'&&(raining||s.motion===false))continue;
            if(kind==='petals'&&storm)continue;
            const petals=kind==='petals';
            // Petals never stop. Leaves come in a short burst on about a
            // fifth of each tree's own cycle, then the tree pauses: at any
            // moment only about 20% of trees are shedding, not all of them.
            const burst=petals?null:leafBurst(p.x,p.y,clock);
            for(let i=0;i<(petals?9:2);i++){
              let life:number,alpha=1;
              if(petals){const turn=clock/5+hash(p.x,p.y,i);life=turn%1;alpha=life>.85?(1-life)/.15:1;}
              else{
                if(burst===null)break;
                // Two leaves, loosened one after the other inside the burst,
                // fading in as they leave the canopy and out as they land.
                life=(burst-i*.1)/.9;
                if(life<0||life>1)continue;
                alpha=Math.min(1,life/.08,(1-life)/.15);
              }
              // The shared wind carries them its own way, each leaf with a little turbulence of its own;
              // without a wind field they drift to the right as before.
              const sway=Math.sin(life*9+i)*.18*(1+(air?air.speed*1.2:0)),driftX=air?air.x*(.25+air.speed*1.25):.5,driftY=air?air.y*air.speed*.3:0;
              const x=cx+(hash(i,p.y,p.x)-.5)*dw*.8+sway+life*driftX,y=cy+(hash(p.y,i)-.5)*.5+life*(ground-cy+driftY);
              // Petals take the colour of the species they fall from (its own art), never a random pink.
              const color=petals?petalColour:(s.dark?['#3f6b33','#5c6b2a']:['#6fae3f','#b9b23a'])[i%2];
              petal(x,y,(petals?.085:.12)*(.75+.25*Math.abs(Math.sin(life*14+i))),life*8+i+Math.sin(life*11)*.8,color,alpha);
            }
          }else if(kind==='pollen'){
            if(gpuPollen||s.dark||raining)continue;
            for(let i=0;i<3;i++){const a=clock*.35+seed*9+i*2.1;dot(p.x+.5+Math.sin(a)*.45+(air?air.x*air.speed*.5:0),p.y+.35+Math.cos(a*1.3+i)*.3-((clock*.08+i/3)%1)*.3+(air?air.y*air.speed*.35:0),.034,'#fff2a8',.45+.35*Math.sin(a*2.2));}
          }else if(kind==='fireflies'){
            // Away from the groves they are few: one or two, here and there.
            if(gpuFireflies||raining||fireflyLight<=.01||seed>.25)continue;
            for(let i=0;i<(seed>.12?2:1);i++){
              const a=clock*.5+seed*40+i*3.3,x=p.x+.5+Math.sin(a)*.9+Math.sin(a*2.7)*.3,y=p.y+Math.cos(a*.8)*.6+Math.sin(a*3.1)*.18,blink=Math.max(0,Math.sin(clock*1.9+seed*20+i*2));
              halo(x,y,.46,FIREFLY.outer,(.04+.3*blink)*fireflyLight);halo(x,y,.23,FIREFLY.mid,(.1+.58*blink)*fireflyLight);dot(x,y,.032,FIREFLY.core,(.3+.7*blink)*fireflyLight);
            }
          }else if(kind==='spores'){
            if(storm)continue;
            for(let i=0;i<4;i++){
              const life=(clock/4+i/4+seed)%1,x=p.x+.5+Math.sin(life*5+i*1.9+seed*6)*.3+(air?air.x*air.speed*.35*life:0),y=p.y+.6-life*.9+(air?air.y*air.speed*.25*life:0),alpha=Math.sin(life*Math.PI)*(s.dark?.9:.35);
              if(s.dark)halo(x,y,.11,'#8ff5e0',alpha*.6);dot(x,y,.02,'#d5fff4',alpha);
            }
          }else if(kind==='seeds'){
            // Dandelion: a walker brushing past shakes the seeds loose; a cooldown keeps it from repeating endlessly.
            const near=storm?undefined:s.actors.find(a=>a.moving&&!a.hidden&&Math.abs(a.x-p.x)<1&&Math.abs(a.y-p.y)<.9);
            const key=p.pack+':'+p.prop+'@'+p.x+','+p.y;
            if(near&&clock-(seeded.get(key)??-99)>14){
              seeded.set(key,clock);
              for(let i=0;i<7;i++)seedsOut.push({x:p.x+.5+(hash(i,p.x,p.y)-.5)*.5,y:p.y+.3+(hash(p.y,i)-.5)*.3,at:clock+(i%3)*.05,life:2.6+hash(i,p.x)*1.4,seed:hash(i,p.y,p.x)*6.28});
            }
          }else if(kind==='drops'){
            if(clock>=drips||!dripsAfterRain(p.x,p.y))continue;
            const fade=Math.min(1,(drips-clock)/8),points=dripPointsOf(petalArt);
            for(let i=0;i<4;i++){
              /* Born on the crown underside of the tree's own sprite and
               * falling from there, never from the empty corners of the
               * rectangle around it. */
              const point=points[Math.floor(hash(p.x,i,p.y)*points.length)%points.length]!;
              const life=(clock*.9+hash(i,p.x,p.y))%1,x=left+point.x*dw,start=top+point.y*dh;
              if(start>=ground)continue;
              const y=start+life*life*(ground-start);
              if(life<.9)pen.line([[x*t,y*t],[x*t,(y+.11)*t]],'#bfe4ff',t*.035,fade*.85);
              else pen.ring(x*t,ground*t,(life-.9)*t*1.4,(life-.9)*t*.5,'#bfe4ff',t*.025,fade*(1-life)*8);
            }
          }
        }
      }
      // What flies off the work, thrown out at the moment the tool lands.
      for(const w of s.work??[]){
        const dx=w.facing==='left'?-1:w.facing==='right'?1:0,dy=w.facing==='up'?-1:w.facing==='down'?1:0;
        const x=w.x+.5+dx*.65,y=w.y+.55+dy*.5,kind=w.kind;
        if(kind==='steam'){
          if(storm)continue;
          for(let i=0;i<5;i++){const life=(clock/1.6+i/5+hash(w.x,i))%1;dot(x+Math.sin(life*5+i*2)*.14,y-.3-life*.9,.07+life*.1,'#f2f2f6',Math.sin(life*Math.PI)*.45);}
          continue;
        }
        if(kind==='drops'){
          for(let i=0;i<10;i++){const life=(clock*1.6+i/10)%1,side=(hash(i,w.x,w.y)-.5)*.5,px=x-dx*.25*(1-life)+side*life,py=y-.45+life*life*.75;
            if(life<.85)pen.line([[px*t,py*t],[px*t,(py+.08)*t]],'#8fd0ff',t*.04,.95);
            else pen.ring(px*t,(y+.3)*t,(life-.8)*t*.8,(life-.8)*t*.32,'#cfe9ff',t*.025,(1-life)*6);}
          continue;
        }
        // Same beat as the swing of the tool.
        const now=performance.now()/600,stroke=Math.floor(now-.62),life=(now-.62-stroke)/.75;
        if(life>=1)continue;
        if(kind==='sparks'&&life<.18)halo(x,y,.4,'#fff1b0',1-life/.18);
        const soil=kind==='soil',dust=kind==='dust';
        for(let i=0;i<(soil||dust?11:9);i++){
          const side=(hash(stroke,i,w.x)-.5)*(dust?1.1:1.5),up=dust?.2+hash(i,stroke,w.y)*.3:.55+hash(i,stroke,w.y)*.8;
          let px=x+side*life,py=y-up*life+(dust?.2:1.4)*life*life;const alpha=1-life*life;
          // Chips, clods and sparks hit the ground and bounce.
          const floor=y+.34;if(!dust&&kind!=='fibers'&&py>floor)py=floor-(py-floor)*.5;
          if(kind==='sparks'){
            const tail=Math.max(0,life-.09);
            if(s.dark)halo(px,py,.13,'#ffb347',alpha*.6);
            pen.line([[(x+side*tail)*t,(y-up*tail+1.4*tail*tail)*t],[px*t,py*t]],i%3?'#ffe27a':'#ff9a2e',t*.035,alpha);
          }else if(dust)dot(px,py,.05+life*.07,'#cdb996',(1-life)*.65);
          else if(soil){dot(px,py,.028+hash(i,w.y)*.035,['#7a5230','#946a41','#5c3d24'][i%3]!,alpha);}
          else if(kind==='fibers'){const turn=life*9+i,l=.07;pen.line([[(px-Math.cos(turn)*l)*t,(py-Math.sin(turn)*l)*t],[(px+Math.cos(turn)*l)*t,(py+Math.sin(turn)*l)*t]],['#9ccc55','#c9d96a','#6fa83c'][i%3]!,t*.03,alpha);}
          else petal(px,py,.085,life*10+i,['#c99254','#e3b878','#8d5f31'][i%3]!,alpha);
        }
      }
      // Letters rising from whoever sleeps, one after the other.
      for(const id of s.sleepers??[]){
        const a=s.actors.find(x=>x.id===id);if(!a||a.hidden)continue;
        for(let i=0;i<3;i++){
          const life=(clock/2.4+i/3+hash(a.x,a.y))%1,size=.07+life*.1,x=a.x+.62+life*.45+Math.sin(life*6)*.07,y=a.y-.25-life*.9,alpha=Math.min(1,life*5)*(1-life*life);
          const z=[[x*t,y*t],[(x+size)*t,y*t],[x*t,(y+size)*t],[(x+size)*t,(y+size)*t]] as [number,number][];
          pen.line(z,'#2b2250',t*.075,alpha);pen.line(z,'#ffffff',t*.035,alpha);
        }
      }
      for(let n=bursts.length-1;n>=0;n--){
        const b=bursts[n]!,age=(clock-b.at)/1.5,a=s.actors.find(x=>x.id===b.id);
        if(age>=1){bursts.splice(n,1);continue;}
        if(!a||a.hidden)continue;
        for(let i=0;i<7;i++){
          const life=age*1.35-i*.05;if(life<=0||life>=1)continue;
          const x=(a.x+.5+(hash(i,b.at)-.5)*1.2*Math.sqrt(life))*t,y=(a.y-.1-life*(.6+hash(b.at,i)*.7))*t,size=t*(.11+hash(i,i,b.at)*.06)*Math.min(1,life*6),alpha=1-life**3;
          const shape=b.kind==='stars'?Array.from({length:8},(_,k)=>{const q=k*Math.PI/4,r=k%2?size*.38:size*1.15;return [x+Math.cos(q)*r,y+Math.sin(q)*r] as const;})
            :Array.from({length:14},(_,k)=>{const q=k/14*Math.PI*2;return [x+size*Math.sin(q)**3,y-size*(13*Math.cos(q)-5*Math.cos(2*q)-2*Math.cos(3*q)-Math.cos(4*q))/16] as const;});
          pen.poly(shape,b.kind==='stars'?'#ffe45e':'#ff6b8f',alpha);
        }
      }
      while(thuds.length&&clock-thuds[0]!.at>1.1)thuds.shift();
      for(let n=confetti.length-1;n>=0;n--){
        const c=confetti[n]!,age=(clock-c.at)/1.9,a=s.actors.find(x=>x.id===c.id);
        if(age>=1){confetti.splice(n,1);continue;}
        if(!a||a.hidden)continue;
        const alpha=age<.75?1:(1-age)/.25;
        for(let i=0;i<c.count;i++){
          // Each bit springs out with its own sideways push and height, then flutters back down.
          const seed=hash(i,c.at,c.count*7),dir=(hash(i,c.at,3)-.5)*2.4,up=.7+hash(i,c.at,5)*.9;
          const x=a.x+.5+dir*age*.85+Math.sin(age*9+i+seed*6)*.09,y=a.y-.15-up*age+2.1*age*age;
          const tw=.55+.45*Math.abs(Math.sin(age*11+i+seed*5));
          dot(x,y,.045+.03*seed,c.color,alpha*tw);
        }
      }
      for(const h of thuds){
        const age=(clock-h.at)/1.1;if(age<0||age>=1)continue;
        for(let i=0;i<22;i++){
          const along=h.x+.5+h.side*(.3+hash(i,h.x)*2.2),x=along+(hash(i,h.y)-.5)*age*1.2,base=h.y+.85+(hash(h.x,i)-.5)*.3;
          if(i%3)dot(x,base-age*.5*hash(i,i),.07+age*.14,'#cdb996',(1-age)*.6);
          else petal(x,base-Math.abs(Math.sin(age*Math.PI*2))*(1-age)*(.4+hash(i,h.y,3)*.5),.09,age*12+i,['#c99254','#8d5f31'][i%2]!,1-age*age);
        }
      }
      footprints();
      // Puddles fill while it rains and dry slowly afterwards.
      soak=Math.max(0,Math.min(1,soak+(raining?seconds/40:-seconds/100)));
      if(soak>0&&outside&&few&&s.critters)for(let y=Math.max(0,Math.floor(view.y)-1);y<Math.min(s.map.height,view.y+view.h+1);y++)for(let x=Math.max(0,Math.floor(view.x)-1);x<Math.min(s.map.width,view.x+view.w+1);x++){
        if(!puddleCell(x,y)||!/:(grama|grama-clara|musgo-escuro|terra|terra-agulhas|cascalho)$/.test(kindAt(x,y)))continue;
        // The shallow ones show later and dry first.
        const depth=Math.max(0,Math.min(1,(soak-hash(x,y,43)*.5)*2));if(!depth)continue;
        const size=t*(.55+hash(x,y,47)*.55)*(.5+depth*.5),cx=(x+.3+hash(y,x,5)*.4)*t,cy=(y+.3+hash(x,y,6)*.4)*t;
        lay(s.critters,'puddle:'+x+','+y,'puddle',cx,cy,size,size*.5,Math.min(1,depth*1.5)*(s.dark?.6:.9));
        // A small sheen on the puddle itself: it catches the light, never a mirror of the whole scene.
        const sheen=(clock*.5+hash(x,y,8))%1;
        if(sheen<.5)pen.glow(cx,cy,size*.22,'#dff2ff',(1-sheen*2)*(s.dark?.18:.32)*depth);
        if(raining){const life=(clock*1.3+hash(x,y,7))%1;pen.ring(cx+(hash(Math.floor(clock*1.3+hash(x,y,7)),x)-.5)*size*.5,cy,size*.3*life,size*.14*life,'#e7f8ff',t*.02,1-life);}
      }
      // Dust kicked up on earth and sand, one puff every few steps.
      for(const a of s.actors){
        if(!a.moving||a.hidden||raining||clock-(stepped.get(a.id)??-1)<.22)continue;
        const ground=s.surfaceAt({x:Math.round(a.x),y:Math.round(a.y)});if(ground!=='terra'&&ground!=='areia')continue;
        stepped.set(a.id,clock);dust.push({x:a.x+.5,y:a.y+.92,at:clock,seed:dust.length+clock});
      }
      while(dust.length&&clock-dust[0].at>.7)dust.shift();
      for(const d of storm?[]:dust){
        const life=(clock-d.at)/.7,air=s.wind?.(d.x,d.y);
        for(let i=0;i<4;i++)dot(d.x+(hash(d.seed,i)-.5)*(.2+life*.5)+life*(air?air.x*air.speed*.35:0),d.y-life*.16*hash(i,d.seed),.03+life*.025,'#cdb27c',(1-life)*.7);
      }
      /* Fase F — o que cai (visual plan): fruta sacudida de uma árvore colhida e o ninho de uma árvore
         derrubada. Queda acelerada da copa até o chão, quique curto, giro e folhas soltas; nada é salvo. */
      if(s.falls?.length){
        const nowMs=performance.now();
        for(const f of s.falls){
          const t=(nowMs-f.born)/1000;if(t<0||t>=f.life)continue;
          const strip=f.leafRef?s.sheet?.(f.leafRef):undefined;
          // Leaves take the colour of the tree that shed them; a nest drops dry bits of its own.
          const leafColour=f.kind==='nest'?'#8a6a3f':strip?.complete&&strip.naturalWidth?averageColour(strip as Strip):'#7c9a52';
          const p=Math.min(1,t/f.fall),since=t-f.fall;
          const hop=since>0?Math.max(0,Math.sin(Math.min(1,since/.26)*Math.PI))*.2*Math.max(0,1-since/1.1):0;
          const x=f.x0+(f.x1-f.x0)*p,y=f.y0+(f.y1-f.y0)*p*p-hop;
          // Two or three leaves come loose beside it and flutter down on their own beat.
          for(let i=0;i<3;i++){
            const q=(t*1.15+i*.1)/(f.fall+.45+i*.1);if(q<=0||q>=1)continue;
            const lx=f.x0+(f.x1-f.x0)*q+(i-1)*.2+Math.sin(q*9+i*2.1)*.1;
            const ly=f.y0+(f.y1-f.y0)*q*q+Math.sin(q*Math.PI)*.1;
            petal(lx,ly,.075+.02*i,q*3+i,leafColour,Math.sin(q*Math.PI)*.8);
          }
          const fade=Math.max(0,Math.min(1,(f.life-t)/.35));
          const img=f.picture as (CanvasImageSource&{complete?:boolean;naturalWidth?:number})|undefined;
          const spin=Math.sin(p*Math.PI*1.5)*(1-p)*1.35;
          if(img&&img.complete!==false&&(img.naturalWidth===undefined||img.naturalWidth>0))
            pen.image(img as Picture,f.crop,(x-f.size/2)*t,(y-f.size/2)*t,f.size*t,f.size*t,fade,spin);
          else dot(x,y,f.size*.34,f.color,fade*.95);
          // The nest kicks up a little dust where it lands; a fruit does not.
          if(f.kind==='nest'&&since>0&&since<.5){
            const q=since/.5;
            for(let i=0;i<5;i++){const a=hash(i,f.x1,f.y1)*6.28;dot(f.x1+Math.cos(a)*q*.45,f.y1+Math.sin(a)*q*.18,.032*(1-q),'#c9b78f',(1-q)*.5);}
          }
        }
      }
      /* Chimney smoke at night (visual plan, Fase D): a thin, short plume that rises from the mouth and
         leans with the shared wind. Only homes that keep a fireplace burning send it. */
      for(const ch of storm?[]:s.chimneys??[]){
        if(ch.x<view.x-6||ch.y<view.y-8||ch.x>view.x+view.w+3||ch.y>view.y+view.h+3)continue;
        const w=s.wind?.(ch.x,ch.y),breeze=w?w.speed:0;
        for(let i=0;i<4;i++){
          const life=(clock/3.4+i/4+hash(ch.x,ch.y,201))%1,age=life*3.4,thin=Math.sin(life*Math.PI);
          const x=ch.x+Math.sin(age*1.6+i*1.9)*.06*(1+age*.35)+(w?w.x:0)*breeze*age*age*.35;
          const y=ch.y-age*.42+(w?w.y:0)*breeze*age*age*.2+(hash(ch.y,ch.x,203)-.5)*.06;
          const size=.055+age*.085,a=thin*(s.dark?.85:.35);
          halo(x,y,size*3,'#e8e5df',a*.3);dot(x,y,size,'#f3f0ea',a);
        }
      }
      /* Dandelion seeds: they rise a little, then ride the shared wind with a little disorder of their own. */
      for(let i=seedsOut.length-1;i>=0;i--){
        const sd=seedsOut[i],age=(clock-sd.at)/sd.life;
        if(age>=1){seedsOut.splice(i,1);continue;}
        if(age<0)continue;
        const w=s.wind?.(sd.x,sd.y),drift=(w?w.speed:0)*age*1.5,rise=storm?0:Math.min(1,age*3)*.35;
        const x=sd.x+(w?w.x:1.1)*drift+Math.sin(age*7+sd.seed)*.12,y=sd.y-rise+age*age*(storm?1.1:.45)+(w?w.y:0)*drift*.6;
        if(s.dark)halo(x,y,.12,'#ffffff',(1-age)*.25);
        dot(x,y,.034*(1-age*.5),'#fdfbf2',(1-age)*.9);
        dot(x+Math.sin(age*9+sd.seed)*.03,y-.04,.018,'#e7e2d0',(1-age)*.8);
      }
      /* Feathers from birds overhead: they fall swaying, drift with the wind and fade out. */
      for(let i=feathers.length-1;i>=0;i--){
        const f=feathers[i],age=(clock-f.at)/f.life;
        if(age>=1){feathers.splice(i,1);continue;}
        if(age<0)continue;
        const w=s.wind?.(f.x,f.y),drift=(w?w.speed:0)*age*1.4;
        const x=f.x+Math.sin(age*5+f.seed)*.3+(w?w.x:1)*drift,y=f.y+age*(storm?1.8:.9)+age*(w?w.y*.5:0);
        petal(x,y,.07*(1-age*.3),f.tilt+Math.sin(age*6+f.seed)*1.1,f.color,Math.max(0,1-age*age*.8));
      }
      /* Rare low grains of sand on the beach, as many as the wind asks for; never a sandstorm, never hiding pickups. */
      if(s.wind&&s.map.materials){
        const wc=s.wind(view.x+view.w/2,view.y+view.h/2);
        if(wc&&wc.speed>.08){
          const mats=s.map.materials,W=s.map.width,H=s.map.height;
          for(let cy=Math.max(0,Math.floor(view.y));cy<Math.min(H,view.y+view.h);cy++)for(let cxi=Math.max(0,Math.floor(view.x));cxi<Math.min(W,view.x+view.w);cxi++){
            if(!(mats[cy*W+cxi]??'').endsWith(':areia'))continue;
            if(hash(cxi,cy,131)>.02*wc.speed*1.6)continue;
            const ph=(clock*(.5+wc.speed)+hash(cxi,cy,133))%1,jit=(hash(Math.floor(clock*2+hash(cxi,cy,135)*5),cxi,cy)-.5)*.35;
            const px=cxi+.5+ph*2.4*wc.x+Math.sin(ph*8+jit*6)*.12,py=cy+.75+ph*1.4*wc.y+jit*.3*ph;
            dot(px,py,.022+ph*.012,'#f0e0b8',(1-ph)*.55*wc.speed);
          }
        }
      }
      for(const l of s.glows)if(l.sparkle)for(const [n,[dx,dy]] of [[.2,.45],[.8,.35],[.6,.85]].entries()){
        const phase=(clock/1.1+n/3+(l.x*7+l.y*3)%10/10)%1,size=Math.max(0,Math.sin(phase*Math.PI*2))*t*.13;if(size<=0)continue;
        const x=(l.x+dx)*t,y=(l.y+dy)*t;
        pen.poly(Array.from({length:8},(_,i)=>{const a=i*Math.PI/4,r=i%2?size*.28:size;return [x+Math.cos(a)*r,y+Math.sin(a)*r] as const;}),'#fff6b8',1);
      }
    }
  };
}

const FRAMES=6;
/** Foam where the sea meets sand and, now and then, a ring on open water. Nothing is kept: both follow the clock. */
function drawWater(pen:Pen,s:AirState,defs:ReadonlyMap<string,Parameters<typeof propBounds>[0]>,clock:number,raining:boolean,meteors=false,surf=0,wakes=new Map<number,Wake>()){
  const {map,view}=s,t=map.tileSize,materials=map.materials;if(!materials)return;
  /** The sea's new dressing (docs/WEATHER.md, Fase C) only exists for a project that asked for it. */
  const live=s.sea;
  const ready=(i?:Strip)=>i&&i.complete&&i.naturalWidth?i:undefined,foam=ready(s.water?.foam),ripples=ready(s.water?.ripples);
  const is=(x:number,y:number,name:string)=>x>=0&&y>=0&&x<map.width&&y<map.height&&!!materials[y*map.width+x]?.endsWith(name);
  const wet=(x:number,y:number)=>is(x,y,':agua')||is(x,y,':rio')||is(x,y,':lago')||is(x,y,':lagoa');
  const x0=Math.max(0,Math.floor(view.x)-1),y0=Math.max(0,Math.floor(view.y)-1),x1=Math.min(map.width,Math.ceil(view.x+view.w)+1),y1=Math.min(map.height,Math.ceil(view.y+view.h)+1);
  const taken=new Set<number>(),take=(left:number,top:number,w:number,h:number)=>{for(let y=Math.floor(top);y<top+h;y++)for(let x=Math.floor(left);x<left+w;x++)taken.add(y*map.width+x);};
  /** Tall props at the shore whose own colour will show, very softly, on the water right in front. */
  const reflects:{x:number;y:number;w:number;colour:string}[]=[];
  for(const p of map.packProps??[]){
    if(p.x<x0-8||p.y<y0-8||p.x>x1+8||p.y>y1+8)continue;
    const def=defs.get(p.pack+':'+p.prop);if(!def)continue;
    const {left,top}=propBounds(def,p.x,p.y);take(left,top,def.w,def.h);
    if(live&&def.h>=2&&!def.float){
      let front=false;const row=Math.floor(top+def.h);
      for(let x=Math.floor(left);x<left+def.w&&!front;x++)if(x>=0&&row>=0&&x<map.width&&row<map.height&&!taken.has(row*map.width+x)&&wet(x,row))front=true;
      const art=front?s.sheet?.(p.pack+':'+p.prop):undefined;
      if(front&&art?.complete&&art.naturalWidth)reflects.push({x:left+def.w/2,y:top+def.h,w:def.w,colour:averageColour(art)});
    }
  }
  for(const b of s.afloat??[])take(b.x,b.y,b.w,b.h);
  // Boats that really move leave a short V wake behind; a boat at rest has none.
  if(live)(s.afloat??[]).forEach((b,i)=>{
    const cx=b.x+b.w/2,cy=b.y+b.h/2,prev=wakes.get(i);let vx=0,vy=0,moving=false;
    if(prev){const dt=Math.max(.016,clock-prev.at),dx=cx-prev.x,dy=cy-prev.y,d=Math.hypot(dx,dy);if(d>.001&&d<4){vx=dx/dt;vy=dy/dt;moving=true;}}
    wakes.set(i,{x:cx,y:cy,vx,vy,at:clock,until:moving?clock+2.2:prev?.until??-1});
  });
  if(live)for(const w of wakes.values()){
    const speed=Math.hypot(w.vx,w.vy);if(speed<.05||clock>w.until)continue;
    const ux=w.vx/speed,uy=w.vy/speed,fade=Math.max(0,Math.min(1,(w.until-clock)/2.2));
    for(let k=1;k<=3;k++){
      const back=k*.55,bx=w.x-ux*back,by=w.y-uy*back,side=k*.24,rx=t*(.3-k*.05),ry=t*(.1-k*.02),a=.5*fade*(1-k*.22)*(s.dark?.5:.9),turn=Math.atan2(uy,ux);
      pen.oval((bx-uy*side)*t,(by+ux*side)*t,rx,ry,turn,'#eef8ff',a);
      pen.oval((bx+uy*side)*t,(by-ux*side)*t,rx,ry,turn,'#eef8ff',a);
    }
  }
  const flow=s.critters?currentOf(map):undefined;
  const stamp=(strip:Strip,frame:number,x:number,y:number,turn:number,alpha=s.dark?.4:.9)=>{
    const size=strip.height;pen.image(strip as HTMLImageElement,[frame*size,0,size,size],x*t-t/2,y*t-t/2,t,t,alpha,turn);
  };
  /* Light of a lamp or a fire on the water beside it: a short, broken, wavering streak, never a mirror.
     Only where a water cell really sits next to the source. */
  if(live)for(const gl of s.glows){
    if(gl.x<x0-3||gl.y<y0-3||gl.x>x1+3||gl.y>y1+3)continue;
    const gx=Math.floor(gl.x),gy=Math.floor(gl.y);
    if(![[0,1],[1,0],[-1,0],[0,-1],[1,1],[-1,1]].some(([a,b])=>wet(gx+a,gy+b)))continue;
    const ph=clock*1.4+gl.x*2.1+gl.y*1.3;
    for(const [k,[dx,dy]] of [[0,1],[1,1],[-1,1],[0,2]].entries()){
      const cx=gl.x+.5+dx*(.35+.12*Math.sin(ph+k)),cy=gl.y+.6+dy*(.45+.1*k);
      if(!wet(Math.floor(cx),Math.floor(cy)))continue;
      pen.glow(cx*t,cy*t,t*(.34+.1*Math.sin(ph*1.3+k)),gl.color,(s.dark?.34:.2)*(1-k*.18)*(.75+.25*Math.sin(ph+k*2)));
    }
  }
  // Without a foam picture, the sea still rolls in and out along the sand.
  if(!foam&&s.critters){
    const coast=coastOf(map);
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)for(const [n,c] of (coast.get(y*map.width+x)??[]).entries()){
      const roll=.5+.5*Math.sin(clock*1.4+(c.x+c.y)*.35),off=.24-roll*.22;
      lay(s.critters,'surf:'+x+','+y+':'+n,'surf',(c.x+c.nx*off)*t,(c.y+c.ny*off)*t,c.length*t*1.3,t*.2,(.45+roll*.55)*(s.dark?.8:1)*(1+surf*.35),c.angle,3);
    }
  }
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const sea=is(x,y,':agua'),lake=!sea&&(is(x,y,':lago')||is(x,y,':lagoa'));
    if((!sea&&!is(x,y,':rio')&&!lake)||taken.has(y*map.width+x)||map.overlays?.[y*map.width+x])continue;
    // A water in its rare state (docs/FISHING: waters[].rare) is tinted and glitters, with no fish drawn.
    const rare=s.rareWater?.find(r=>x>=r.x&&y>=r.y&&x<r.x+r.w&&y<r.y+r.h);
    if(rare){
      const tint=rare.tint??'#ffd15c';
      pen.oval((x+.5)*t,(y+.5)*t,t*.8,t*.8,0,tint,s.dark?.26:.2);
      for(let k=0;k<2;k++){
        const beat=Math.floor(clock*2.4+hash(x,y,k+31)*9);
        if((beat+k)%3!==0)continue;
        const ph=hash(x,y,k+7);
        const a=(s.dark?.85:.72)*(.55+.45*Math.sin(clock*3+ph*6));
        if(a<=0)continue;
        pen.glow((x+.22+ph*.56)*t,(y+.22+hash(x,y,k+13)*.56)*t,t*(.15+.07*Math.sin(clock*2+k)),'#fff4c9',a);
      }
    }
    let shore=false;
    if(sea&&foam)for(const [dx,dy,turn] of [[0,-1,0],[0,1,Math.PI],[-1,0,-Math.PI/2],[1,0,Math.PI/2]] as const){
      if(!is(x+dx,y+dy,':areia'))continue;
      shore=true;
      // The wave rolls along the coast, so neighbours are a little out of step.
      const frame=Math.floor(clock*4+(x+y)*.7)%FRAMES;
      stamp(foam,frame,x+.5+dx*.4,y+.5+dy*.4,turn);
      // Storm surf (docs/WEATHER.md): broken, heavier foam further up the sand and spray off the crest.
      if(surf>.04){
        const seg=hash(x,y,Math.floor(clock*2.4)+7);
        if(seg<.3+surf*.5){
          const heavy=Math.floor(clock*6+(x+y)*.9)%FRAMES;
          stamp(foam,heavy,x+.5+dx*.74,y+.5+dy*.74,turn,Math.min(.85,.45+.45*seg)*surf*(s.dark?.5:1));
          for(let i=0;i<2;i++){const life=(clock*1.5+hash(x,y,i+91))%1;
            pen.dot((x+.5+dx*(.3+life*.42)+(hash(i,x,y)-.5)*.32)*t,(y+.5+dy*(.3+life*.42)-life*.36*hash(i,y,x))*t,t*(.03+.02*(1-life)),'#f4fbff',(1-life)*.85*surf*(s.dark?.6:1));}
        }
      }
    }
    // Low waves come and go: rocking on the sea, running with the current on the river. Rougher in a storm.
    if(!shore&&!ripples&&s.critters&&hash(x,y,5)<.2+.22*surf){
      const h=hash(x,y),span=2.6+h*2,life=(clock/span+h*7)%1,swell=Math.sin(life*Math.PI);
      let to=-1;
      if(!sea&&flow){let at=y*map.width+x;for(let i=0;i<6&&flow[at]!>=0&&materials[at]?.endsWith(':rio');i++)to=at=flow[at]!;}
      const dx=to<0?1:(to%map.width)-x,dy=to<0?0:Math.floor(to/map.width)-y,far=Math.hypot(dx,dy)||1,fx=dx/far,fy=dy/far;
      const move=(life-.5)*(sea?.35:.9);
      lay(s.critters,'wave:'+x+','+y,'surf',(x+.5+fx*move)*t,(y+.3+hash(y,x)*.4+fy*move)*t,t*(.45+swell*(.35+surf*.2)),t*.14,swell*(s.dark?.45:.65)*(1+surf*.45),to<0?0:Math.atan2(fy,fx),1);
    }
    // Leaves on the river ride the current down to the sea.
    if(!sea&&flow&&s.critters&&hash(x,y,23)<.075){
      const run=(clock*.3+hash(x,y,29)*5)%5;let at=y*map.width+x,done=0;
      while(done<Math.floor(run)&&flow[at]!>=0&&materials[at]?.endsWith(':rio')){at=flow[at]!;done++;}
      const to=flow[at]!,part=run%1,ax=at%map.width,ay=Math.floor(at/map.width),bx=to<0?ax:to%map.width,by=to<0?ay:Math.floor(to/map.width);
      if(materials[at]?.endsWith(':rio'))lay(s.critters,'drift:'+x+','+y,'leaf',(ax+(bx-ax)*part+.5+Math.sin(clock+x)*.08)*t,(ay+(by-ay)*part+.5+Math.sin(clock*1.7+y)*.05)*t,t*.4,t*.25,Math.min(1,run,5-run)*(s.dark?.85:1),Math.sin(clock*.8+x+y),4);
    }
    if(!shore&&ripples&&hash(x,y,3)<.07){
      const beat=Math.floor(clock*6+hash(x,y)*24)%24;
      if(beat<FRAMES)stamp(ripples,beat,x+.5,y+.5,0);
    }
    // Water touching a rock, a post or any prop standing in it: a soft foam arc where they meet.
    if(live&&!shore&&s.critters&&hash(x,y,81)<.6){
      const touch=taken.has(y*map.width+x+1)||taken.has(y*map.width+x-1)||taken.has((y+1)*map.width+x)||taken.has((y-1)*map.width+x);
      if(touch){
        const beat=.5+.5*Math.sin(clock*1.6+(x+y)*.5);
        pen.ring((x+.5)*t,(y+.5)*t,t*(.3+.06*beat),t*(.17+.04*beat),'#e9f6ff',t*.03,(.16+.12*beat)*(s.dark?.45:.8)*(1+surf*.45));
      }
    }
    // Sparse bubbles rising and popping in the water.
    if(live&&!shore&&hash(x,y,71)<.03){
      const turn=clock*.7+hash(x,y,73)*4,round=Math.floor(turn),life=turn-round;
      if(life<.8){
        const bx=x+.3+hash(round,x,y)*.4,by=y+.5+hash(round,y,x)*.3;
        for(let i=0;i<3;i++){const r=.026+.012*Math.sin(life*9+i);
          pen.ring((bx+Math.sin(life*7+i*2)*.05)*t,(by-life*.13-hash(i,round,x)*.05)*t,t*r,t*r,'#eaf7ff',t*.02,(1-life/.8)*.75*(s.dark?.5:.9));}
      }
    }
    // Morning mist on the lakes (docs/WEATHER.md): soft smoky patches over the surface, fading with the morning and the wind.
    if(lake&&live&&live.lakeMist>.01&&hash(x,y,61)<.5){
      const ph=clock*.22+hash(x,y,63)*6.28,w=s.wind?.(x,y),push=w?w.x*w.speed*.7*Math.sin(clock*.18+hash(x,y,65)*3):0;
      const cx=(x+.5+Math.sin(ph)*.22+push)*t,cy=(y+.5+Math.cos(ph*.7)*.16)*t;
      pen.glow(cx,cy,t*(.62+.22*Math.sin(ph*1.3)),'#eef4f8',live.lakeMist*(.12+.06*Math.sin(ph*.9)));
    }
    // Full moon: rivers and lakes shimmer with moonlight, drifting like a reflection; near the shore a soft luminous wave joins in.
    const moonLake=is(x,y,':rio')||is(x,y,':lago')||is(x,y,':lagoa');
    const moonCoast=live&&s.fullMoon&&s.dark&&sea&&!shore&&hash(x,y,33)<.14&&([[1,0],[-1,0],[0,1],[0,-1]] as const).some(([a,b])=>is(x+a,y+b,':areia')||is(x+2*a,y+2*b,':areia'));
    if(s.fullMoon&&s.dark&&(moonCoast||moonLake&&hash(x,y,31)<.4)){
      const ph=clock*.55+hash(x,y,37)*6.3,sway=Math.sin(ph)*.18;
      const cx=(x+.5+sway)*t,cy=(y+.5+Math.sin(ph*.7)*.1)*t;
      pen.glow(cx,cy,t*(.5+.14*Math.sin(ph)),'#bcd6ff',moonCoast?.1+.05*Math.sin(ph*1.3):.15+.07*Math.sin(ph*1.3));
      const gl=(clock*1.1+hash(x,y,41))%1;
      if(gl<.5)pen.glow(cx+t*(hash(x,y,43)-.5)*.5,cy-t*.1,t*(.14+.1*gl),'#eaf3ff',(1-gl*2)*.5);
      if(moonCoast)pen.ring(cx,cy,t*(.34+.09*Math.sin(ph)),t*(.11+.04*Math.sin(ph*.8)),'#cfe2ff',t*.035,.15+.08*Math.sin(ph*1.1));
    }
    // Bioluminescent shallows: living cyan light only in sea water near the
    // shore, breathing in patches, with a small luminous ring now and then.
    const bio=s.sea?.bioluminescence??0;
    if(bio>.01&&sea&&hash(x,y,97)<.55){
      let nearShore=false;
      for(let dy=-2;dy<=2&&!nearShore;dy++)for(let dx=-2;dx<=2;dx++)
        if(is(x+dx,y+dy,':areia')){nearShore=true;break;}
      if(nearShore){
        const ph=clock*.9+hash(x,y,101)*6.28,breath=.45+.55*Math.max(0,Math.sin(ph));
        const cx=(x+.5+Math.sin(ph*.7)*.16)*t,cy=(y+.5+Math.cos(ph*.55)*.12)*t;
        pen.glow(cx,cy,t*(.42+.16*Math.sin(ph*1.2)),hash(x,y,103)<.3?'#3dffc8':'#22d3ee',bio*(.1+.3*breath));
        if(hash(x,y,107)<.3){
          const life=(clock/2.8+hash(x,y,109))%1;
          pen.ring(cx,cy,t*(.08+life*.3),t*(.04+life*.14),'#67e8f9',t*.022,bio*(1-life)*.55);
        }
      }
    }
    // Rain rings the water; on a quiet day a fish stirs it now and then.
    const often=raining?.3:.012;
    if(s.rainRings!==false&&!shore&&hash(x,y,11)<often){
      const span=raining?.9:4,turn=clock/span+hash(x,y,13),round=Math.floor(turn),life=(turn-round)*(raining?1:2.2);
      if(life<1){
        const cx=(x+.2+hash(round,x,y)*.6)*t,cy=(y+.2+hash(y,round,x)*.6)*t,r=t*(.06+life*(raining?.22:.42));
        pen.ring(cx,cy,r,r*.45,'#cfeaff',t*.025,(1-life)*(s.dark?.35:.75));
      }
    }
    // A shower of stars: a few fall into the water and leave a coloured ripple and glow.
    if(meteors&&!raining&&!shore&&hash(x,y,17)<.05){
      const span=1.7,turn=clock/span+hash(x,y,19),round=Math.floor(turn),life=turn-round;
      if(life<1){
        const c=METEOR_COLORS[Math.floor(hash(round,x,y)*METEOR_COLORS.length)%METEOR_COLORS.length].color;
        const cx=(x+.2+hash(round,x,y)*.6)*t,cy=(y+.2+hash(y,round,x)*.6)*t,r=t*(.06+life*.26);
        pen.ring(cx,cy,r,r*.45,c,t*.028,(1-life)*.9);
        pen.glow(cx,cy,t*(.18+life*.22),c,(1-life)*.4);
      }
    }
  }
  /* Very soft reflections of the tall things at the shore: smudges of their own colour on the water
     right in front of them, swaying a little. Never mirror images, never over land. */
  for(const r of live?reflects:[]){
    if(r.x<view.x-3||r.y<view.y-3||r.x>view.x+view.w+3||r.y>view.y+view.h+3)continue;
    const ph=clock*.5+r.x*1.7+r.y*.9;
    for(let k=0;k<3;k++){
      const cy=r.y+(.55+k*.62)*.9,cx=r.x+Math.sin(ph*.8+k)*.12;
      if(!wet(Math.round(cx),Math.round(cy)))break;
      pen.oval(cx*t,cy*t,t*Math.min(1.5,r.w*.42)*(1-k*.18),t*(.22-k*.05),0,r.colour,(s.dark?.5:.3)*(1-k*.3)*(.75+.25*Math.sin(ph+k)));
    }
  }
}

