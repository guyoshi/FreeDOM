/** Small animals seen around the map. They are scenery: no collision, no save data.
 *  Every one has a fixed home worked out from the map, and where it is follows only the clock,
 *  so looking away and back never makes one appear out of nowhere. Only homes near the view are worked out. */
import {z} from 'zod';

const ref=z.string().regex(/^[\w-]+:([\w-]+|\*)$/);
const frames=z.array(z.number().int().min(0).max(63)).min(1).max(32);
export const creatureSchema=z.strictObject({
  id:z.string().min(1),
  behavior:z.enum(['hive','flit','hover','crawl','hop','bask','walk','gull','bird','swim']),
  /** Pack prop (pack:prop) holding a horizontal strip of square frames facing right. Without it nothing is drawn. */
  sheet:ref.optional(),
  move:frames.default([0]),rest:frames.default([0]),fps:z.number().min(1).max(30).default(8),
  /** Width on screen, in cells. */ size:z.number().min(.1).max(4).default(.5),
  /** Where homes are: scenery, or a kind of ground. */
  near:z.array(ref).max(64).optional(),ground:z.enum(['shallow','fresh','bank','shore','sand','wet']).optional(),
  /** Share of the possible homes that are taken. */ density:z.number().min(0).max(1),
  perHome:z.number().int().min(1).max(12).default(1),
  /** Scenery that bees also visit. */ visits:z.array(ref).max(64).optional(),
  /** Individual colour schemes the sheet is repainted with, pixel by pixel.
   *  Butterflies get a varied palette by default, and about half the birds
   *  too (the rest keep the sheet's own colours). Configured schemes win. */
  colors:z.array(z.strictObject({
    wing:z.string().regex(/^#[0-9a-fA-F]{6}$/),
    accent:z.string().regex(/^#[0-9a-fA-F]{6}$/),
    pattern:z.enum(['plain','spots','bands','edge','gradient','eyes']).default('plain'),
  })).min(1).max(16).optional(),
  /** Older spelling: plain wing colours, repainted the same way. */
  tints:z.array(z.string().regex(/^#[0-9a-fA-F]{6}$/)).min(1).max(16).optional(),
  when:z.enum(['day','night','any']).default('any'),
  /** Stays out in the rain. */ rain:z.boolean().default(false),
});
export type Creature=z.infer<typeof creatureSchema>;

export type CreatureMap={width:number;height:number;materials?:readonly (string|null|undefined)[];overlays?:readonly (string|null|undefined)[];packProps?:readonly {pack:string;prop:string;x:number;y:number}[]};
export type Critter={kind:string;key:string;/** Centre of its feet, in cells. */x:number;y:number;/** Height above that point. */lift:number;
  frame:number;flip:boolean;alpha:number;size:number;
  /** This individual's colour scheme: its sheet is repainted with it. */colors?:CritterColors;
  /** How far it has sunk into the ground, 0 out to 1 buried (a crab digging in). */sink?:number;
  /** Digging/emerging strength, 0 to 1: the screen throws sand grains while it is up. */digging?:number;
  /** Seconds since it settled on its perch (a bird at rest); absent while flying. */
  landed?:number;
  /** The tree cell it is perched on, when it sits on a branch: the view makes that branch tremble. */
  branch?:{x:number;y:number}};
export type CritterColors={wing:string;accent:string;pattern:'plain'|'spots'|'bands'|'edge'|'gradient'|'eyes'};
/** Strong, saturated schemes, repainted into the wings themselves: a morpho
 *  blue, a monarch orange, magenta, violet, emerald, sun yellow and friends,
 *  each with its own pattern, so no two kinds read as the same butterfly. */
export const BUTTERFLY_COLORS:readonly CritterColors[]=[
  {wing:'#1e6ff2',accent:'#7ee7ff',pattern:'edge'},
  {wing:'#ff7a1a',accent:'#2b1a12',pattern:'spots'},
  {wing:'#e91e8c',accent:'#ffd1ec',pattern:'spots'},
  {wing:'#7c3aed',accent:'#f0abfc',pattern:'gradient'},
  {wing:'#0dbd6e',accent:'#eaffb0',pattern:'bands'},
  {wing:'#ffc400',accent:'#ff5a1f',pattern:'edge'},
  {wing:'#e8262d',accent:'#ffe9a8',pattern:'eyes'},
  {wing:'#00b8c4',accent:'#083b8f',pattern:'gradient'},
  {wing:'#ff4d6d',accent:'#7a1030',pattern:'bands'},
  {wing:'#4f46e5',accent:'#a5f3fc',pattern:'eyes'},
  {wing:'#84cc16',accent:'#166534',pattern:'spots'},
  {wing:'#f5f0e6',accent:'#e91e8c',pattern:'edge'},
] as const;
/** Strong bird schemes, repainted into the feathers themselves: `wing` is the
 *  body, `accent` the breast and markings — a blue bird with an orange
 *  breast, a red one, a yellow one, turquoise, violet, pink, orange… */
export const BIRD_COLORS:readonly CritterColors[]=[
  {wing:'#1e6ff2',accent:'#ff7a1a',pattern:'plain'},
  {wing:'#e8262d',accent:'#ffe9a8',pattern:'bands'},
  {wing:'#ffc400',accent:'#0b7a43',pattern:'edge'},
  {wing:'#0dbd6e',accent:'#ffc400',pattern:'spots'},
  {wing:'#00b8c4',accent:'#083b8f',pattern:'gradient'},
  {wing:'#7c3aed',accent:'#ff8fd0',pattern:'bands'},
  {wing:'#ff4d8d',accent:'#7a1030',pattern:'spots'},
  {wing:'#ff7a1a',accent:'#c21807',pattern:'bands'},
  {wing:'#4f46e5',accent:'#7ee7ff',pattern:'eyes'},
  {wing:'#059669',accent:'#ff9f1c',pattern:'plain'},
  {wing:'#e91e8c',accent:'#fff3f8',pattern:'edge'},
  {wing:'#0ea5a4',accent:'#facc15',pattern:'gradient'},
] as const;
/** Share of unconfigured birds that get a strong scheme; the rest stay as drawn. */
export const BIRD_COLOR_SHARE=.5;
export const creatureColors=(k:Creature):readonly CritterColors[]|undefined=>
  k.colors??(k.tints?k.tints.map(wing=>({wing,accent:'#ffffff',pattern:'plain' as const}))
    :k.behavior==='flit'?BUTTERFLY_COLORS:k.behavior==='bird'?BIRD_COLORS:undefined);
/** Whether this individual is repainted: configured schemes always apply;
 *  the default bird palette only takes about half the birds. */
const repainted=(k:Creature,roll:number)=>
  k.behavior!=='bird'||!!k.colors||!!k.tints||roll<BIRD_COLOR_SHARE;
const rgbOf=(c:string)=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)] as const;
/** Repaints one frame with a colour scheme, in code: the wing pixels take the
 *  scheme's colours at full strength, the art's own light and shade stays as
 *  shading over them, and the dark outline and body stay dark. The pattern is
 *  drawn mirrored around the body's centre, so it lands on both wings. */
export function recolorCritterPixels(pixels:Uint8ClampedArray,width:number,height:number,scheme:CritterColors):Uint8ClampedArray{
  const out=new Uint8ClampedArray(pixels),wing=rgbOf(scheme.wing),accent=rgbOf(scheme.accent);
  const cx=(width-1)/2,cy=(height-1)/2;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4;if(pixels[i+3]===0)continue;
    const lum=(.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2])/255;
    // Outline and body: near-black in the art, kept dark whatever the scheme.
    if(lum<.16)continue;
    const dx=Math.abs(x-cx)/Math.max(1,cx),dy=(y-cy)/Math.max(1,cy);
    let accentAt=0;
    if(scheme.pattern==='edge')accentAt=dx>.72||Math.hypot(dx,dy)>1.02?.92:0;
    else if(scheme.pattern==='bands')accentAt=((dx*2.6+Math.abs(dy)*.7)%1)<.34?.9:0;
    else if(scheme.pattern==='gradient')accentAt=Math.max(0,Math.min(1,(dx-.15)/.85));
    else if(scheme.pattern==='spots'){
      for(const [sx,sy,r] of [[.45,-.45,.3],[.78,.05,.24],[.42,.5,.26]] as const)
        if(Math.hypot(dx-sx,dy-sy)<r)accentAt=.92;
    }else if(scheme.pattern==='eyes'){
      const ring=Math.hypot(dx-.58,dy+.18);
      accentAt=ring<.17?.95:ring<.3?.9:0;
      if(ring<.17){out[i]=24;out[i+1]=18;out[i+2]=32;continue;}
    }
    const shade=.45+lum*1.05;
    for(let c=0;c<3;c++){
      const base=wing[c]*(1-accentAt)+accent[c]*accentAt;
      out[i+c]=Math.min(255,base*shade);
    }
  }
  return out;
}
/** Repaints one bird frame with a colour scheme, in code, like the
 *  butterflies: the body takes the scheme's colour at full strength, the
 *  breast (front and low, the sheet faces right) and the pattern's markings
 *  take the accent, the art's own light and shade stays as shading over
 *  them, and the dark outline and eye stay dark. Regions follow the drawn
 *  bird's own bounding box, so any frame size works. */
export function recolorBirdPixels(pixels:Uint8ClampedArray,width:number,height:number,scheme:CritterColors):Uint8ClampedArray{
  const out=new Uint8ClampedArray(pixels),body=rgbOf(scheme.wing),accent=rgbOf(scheme.accent);
  let minX=width,minY=height,maxX=-1,maxY=-1;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)
    if(pixels[(y*width+x)*4+3]){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
  if(maxX<0)return out;
  const w=Math.max(1,maxX-minX),h=Math.max(1,maxY-minY),soft=(v:number)=>Math.max(0,Math.min(1,v));
  for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
    const i=(y*width+x)*4;if(pixels[i+3]===0)continue;
    const lum=(.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2])/255;
    // Outline and eye: near-black in the art, kept dark whatever the scheme.
    if(lum<.16)continue;
    const u=(x-minX)/w,v=(y-minY)/h;
    // The breast: front (right, the sheet faces right) and low, soft-edged.
    let accentAt=soft((u-.52)/.2)*soft((v-.42)/.2)*.95;
    if(scheme.pattern==='bands'){
      // Two wing bars across the back.
      if(u<.68&&v>.18&&v<.72&&((u*2.4+v*.9)%1)<.3)accentAt=Math.max(accentAt,.9);
    }else if(scheme.pattern==='spots'){
      for(const [sx,sy,r] of [[.3,.35,.16],[.52,.55,.14],[.22,.62,.13],[.62,.3,.12]] as const)
        if(Math.hypot(u-sx,v-sy)<r)accentAt=Math.max(accentAt,.92);
    }else if(scheme.pattern==='edge'){
      // A cap on the head and a tip on the tail.
      if(u>.66&&v<.4)accentAt=Math.max(accentAt,.92);
      if(u<.16)accentAt=Math.max(accentAt,.85);
    }else if(scheme.pattern==='gradient'){
      accentAt=Math.max(accentAt,soft((v-.25)/.75)*.8);
    }else if(scheme.pattern==='eyes'){
      // An eye-ring marking around where the eye sits.
      const ring=Math.hypot(u-.78,v-.3);
      if(ring>.1&&ring<.2)accentAt=Math.max(accentAt,.95);
    }
    const shade=.45+lum*1.05;
    for(let c=0;c<3;c++){
      const base=body[c]*(1-accentAt)+accent[c]*accentAt;
      out[i+c]=Math.min(255,base*shade);
    }
  }
  return out;
}
export type WildState={map:CreatureMap;view:{x:number;y:number;w:number;h:number};time:number;dark:boolean;raining:boolean;
  actors?:readonly {x:number;y:number;hidden?:boolean}[]};

type Spot={x:number;y:number};
/** How far from home an animal can be seen. */
const REACH=8,BUCKET=8;
export const hash=(a:number,b:number,c=0)=>{const n=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return n-Math.floor(n);};
const salt=(id:string)=>[...id].reduce((n,c)=>(n*31+c.charCodeAt(0))%997,7);
const smooth=(n:number)=>{const s=Math.max(0,Math.min(1,n));return s*s*(3-2*s);};
const mix=(a:Spot,b:Spot,s:number)=>({x:a.x+(b.x-a.x)*s,y:a.y+(b.y-a.y)*s});
const matches=(refs:readonly string[],p:{pack:string;prop:string})=>refs.includes(p.pack+':'+p.prop)||refs.includes(p.pack+':*');

/** What an animal does when someone walks up: how close is too close, how far it goes and how high. Missing: it does not care. */
const SHY:Partial<Record<Creature['behavior'],{near:number;far:number;up:number}>>={
  bird:{near:1.8,far:1.5,up:3},flit:{near:1.3,far:1.6,up:1.4},hive:{near:1.3,far:1.5,up:1.2},hover:{near:1.3,far:1.8,up:.8},
  bask:{near:1.8,far:2.8,up:0},hop:{near:1.5,far:1.8,up:.5},walk:{near:1.5,far:2,up:0},gull:{near:2.2,far:3,up:2.5},
};
/** Share of the birds that do not mind people. */
const BOLD=.5;
/** Seconds that a startled animal stays away. */
const AWAY=6,BURST=4;

export function createWildlife(){
  const scared=new Map<string,{at:number;x:number;y:number}>();
  let bursts:{at:number;x:number;y:number;id:string;seed:number}[]=[];
  const indexes=new Map<string,{props:CreatureMap['packProps'];length:number;cells:Map<string,Spot[]>}>();
  /** Scenery of some kinds, bucketed so only the neighbourhood is searched. */
  const around=(map:CreatureMap,name:string,refs:readonly string[],x0:number,y0:number,x1:number,y1:number)=>{
    let index=indexes.get(name);
    if(!index||index.props!==map.packProps||index.length!==(map.packProps?.length??0)){
      const cells=new Map<string,Spot[]>();
      for(const p of map.packProps??[])if(matches(refs,p)){const k=Math.floor(p.x/BUCKET)+','+Math.floor(p.y/BUCKET);let list=cells.get(k);if(!list)cells.set(k,list=[]);list.push({x:p.x,y:p.y});}
      indexes.set(name,index={props:map.packProps,length:map.packProps?.length??0,cells});
    }
    const out:Spot[]=[];
    for(let j=Math.floor(y0/BUCKET);j<=Math.floor(y1/BUCKET);j++)for(let i=Math.floor(x0/BUCKET);i<=Math.floor(x1/BUCKET);i++)
      for(const s of index.cells.get(i+','+j)??[])if(s.x>=x0&&s.x<=x1&&s.y>=y0&&s.y<=y1)out.push(s);
    return out;
  };
  const is=(map:CreatureMap,x:number,y:number,name:string)=>x>=0&&y>=0&&x<map.width&&y<map.height&&!!map.materials?.[y*map.width+x]?.endsWith(':'+name);
  const water=(map:CreatureMap,x:number,y:number)=>is(map,x,y,'agua')||is(map,x,y,'rio');
  const sides=[[1,0],[-1,0],[0,1],[0,-1]] as const;
  const fits=(map:CreatureMap,ground:NonNullable<Creature['ground']>,x:number,y:number)=>{
    if(map.overlays?.[y*map.width+x])return false;
    // Swamp mud, or any land a few steps from a river or lake: the trees there count too.
    if(ground==='wet'){
      if(water(map,x,y))return false;
      if(is(map,x,y,'lama'))return true;
      for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++)if(is(map,x+i,y+j,'rio'))return true;
      return false;
    }
    if(ground==='sand')return is(map,x,y,'areia');
    if(ground==='shallow')return water(map,x,y)&&sides.some(([a,b])=>x+a>=0&&y+b>=0&&x+a<map.width&&y+b<map.height&&!water(map,x+a,y+b));
    if(ground==='fresh')return is(map,x,y,'rio');
    if(ground==='shore')return is(map,x,y,'areia')&&sides.some(([a,b])=>is(map,x+a,y+b,'agua'));
    return !water(map,x,y)&&sides.some(([a,b])=>is(map,x+a,y+b,'rio'));
  };
  const frame=(k:Creature,moving:boolean,time:number,h:number)=>{const list=moving?k.move:k.rest;return list[Math.floor(time*(moving?k.fps:k.fps/4)+h*list.length)%list.length];};

  /** Where one animal is now. */
  function place(k:Creature,home:Spot,n:number,s:WildState):Critter{
    const h=hash(home.x,home.y,salt(k.id)+n*13),centre={x:home.x+.5,y:home.y+.5},t=s.time,key=`${k.id}:${home.x},${home.y}:${n}`;
    const palette=creatureColors(k);
    // The same bird keeps the same colours (or the same plain feathers):
    // both rolls come only from its home.
    const painted=palette&&repainted(k,hash(home.x+n*7,home.y+n*3,salt(k.id)+907));
    const base={kind:k.id,key,lift:0,alpha:1,size:k.size,flip:false,
      ...(painted?{colors:palette[Math.floor(hash(home.x+n*3,home.y-n,salt(k.id)+811)*palette.length)%palette.length]}:{})};
    /** A step-by-step wander: go from the last stop to the next, then stay there. */
    const wander=(period:number,travel:number|((i:number)=>number),stop:(i:number)=>Spot,height:number)=>{
      const turn=t/period+h,i=Math.floor(turn),life=turn-i,from=stop(i-1),to=stop(i),span=typeof travel==='function'?travel(i):travel,
        moving=life<span&&(from.x!==to.x||from.y!==to.y),s2=smooth(life/span);
      const at=mix(from,to,s2);
      return {at,moving,lift:moving?Math.sin(s2*Math.PI)*height:0,flip:to.x<from.x};
    };
    const nearby=(radius:number)=>(i:number)=>({x:centre.x+(hash(i,h*97,1)-.5)*radius*2,y:centre.y+(hash(i,h*97,2)-.5)*radius*2});
    if(k.behavior==='hive'){
      // Each bee keeps its own orbit (speed, direction, radius) and its own
      // timetable: some cycles it only circles the hive, some it visits one
      // flower, some two, and the lengths of every leg differ per bee/cycle.
      const dir=h<.5?-1:1,speed=1.5+h*.9,rx=.45+h*.55,ry=.3+hash(home.x,home.y,n+41)*.22;
      const orbit=(at:number)=>{const a=h*20+n*2.4+dir*at*speed;
        return {x:centre.x+Math.cos(a)*rx+Math.sin(a*2.3)*.1,y:centre.y-.3+Math.sin(a)*ry+Math.cos(a*3.1)*.08,
          flip:-Math.sin(a)*dir<0};};
      const period=9+h*4,turn=t/period+h,i=Math.floor(turn),life=turn-i,cycleStart=(i-h)*period;
      const flowers=around(s.map,k.id+'/visits',k.visits??[],home.x-6,home.y-6,home.x+6,home.y+6).sort((a,b)=>a.y-b.y||a.x-b.x);
      const roll=hash(i,h*131,7),visits=!flowers.length||roll<.25?0:roll<.72||flowers.length<2?1:2;
      if(!visits){const at=orbit(t);return {...base,x:at.x,y:at.y,lift:.45,flip:at.flip,frame:frame(k,true,t,h)};}
      const first=Math.floor(hash(i,h*97,3)*flowers.length);
      const picked=[flowers[first]!];
      if(visits>1)picked.push(flowers[(first+1+Math.floor(hash(i,h*97,4)*(flowers.length-1)))%flowers.length]!);
      const stops=picked.map(f=>({x:f.x+.5,y:f.y+.4}));
      const depart=.16+hash(i,h*131,8)*.22,end=.96;
      const weights=[.7+hash(i,h*131,9)*.7,.9+hash(i,h*131,10)*1.3,
        ...(visits>1?[.6+hash(i,h*131,11)*.6,.7+hash(i,h*131,12)*1.1]:[]),.7+hash(i,h*131,13)*.7];
      const total=weights.reduce((a,b)=>a+b,0),marks=[depart];
      for(const w of weights)marks.push(marks[marks.length-1]!+(end-depart)*w/total);
      const leg=(from:Spot,to:Spot,a:number,b:number,fromLift=.45,toLift=.1)=>{
        const q=smooth((life-a)/(b-a)),at=mix(from,to,q);
        return {...base,...at,lift:fromLift+(toLift-fromLift)*q+Math.sin(q*Math.PI)*.25,flip:to.x<from.x,frame:frame(k,true,t,h)};};
      if(life<depart){const at=orbit(t);return {...base,x:at.x,y:at.y,lift:.45,flip:at.flip,frame:frame(k,true,t,h)};}
      if(life<marks[1]!)return leg(orbit(cycleStart+depart*period),stops[0]!,marks[0]!,marks[1]!);
      if(life<marks[2]!)return {...base,...stops[0]!,lift:.1,flip:hash(i,h*97,5)<.5,frame:frame(k,false,t,h)};
      if(visits>1){
        if(life<marks[3]!)return leg(stops[0]!,stops[1]!,marks[2]!,marks[3]!,.1,.1);
        if(life<marks[4]!)return {...base,...stops[1]!,lift:.1,flip:hash(i,h*97,6)<.5,frame:frame(k,false,t,h)};
        if(life<marks[5]!)return leg(stops[1]!,orbit(cycleStart+end*period),marks[4]!,marks[5]!,.1,.45);
      }else if(life<marks[3]!)return leg(stops[0]!,orbit(cycleStart+end*period),marks[2]!,marks[3]!,.1,.45);
      const at=orbit(t);return {...base,x:at.x,y:at.y,lift:.45,flip:at.flip,frame:frame(k,true,t,h)};
    }
    if(k.behavior==='flit'){
      const spots=around(s.map,k.id,k.near??[],home.x-4,home.y-4,home.x+4,home.y+4).sort((a,b)=>a.y-b.y||a.x-b.x);
      const stop=(i:number)=>{const p=spots[Math.floor(hash(i,h*97)*spots.length)]??home;return {x:p.x+.5+(hash(i,n,h)-.5)*.4,y:p.y+.55};};
      // Its own pace: flight/rest lengths change per cycle, with occasional
      // long pauses on a flower and occasional restless short hops.
      const travel=(i:number)=>{const r=hash(i,h*173,21);return r<.2?.25+r*.75:r>.86?.8+(r-.86)*.85:.42+hash(i,h*173,22)*.38;};
      const w=wander(4+h*3,travel,stop,.7),sway=.08+h*.12;
      return {...base,...w.at,x:w.at.x+(w.moving?Math.sin(t*(5+h*5)+h*9)*sway*(w.lift/.7):0),lift:w.lift+.2,flip:w.flip,frame:frame(k,w.moving,t,h)};
    }
    if(k.behavior==='bird'){
      // Sits in a crown and, now and then, flies over to another tree nearby.
      const spots=around(s.map,k.id,k.near??[],home.x-6,home.y-6,home.x+6,home.y+6).sort((a,b)=>a.y-b.y||a.x-b.x);
      const perch=(i:number)=>{const p=spots[Math.floor(hash(i,h*97)*spots.length)]??home;
        return {x:p.x+.5+(hash(i,n,h)-.5)*.6,y:p.y+.9,up:1.4+hash(i,h*53)*.6,branch:{x:p.x,y:p.y}};};
      const period=10+h*9,turn=t/period+h,i=Math.floor(turn),from=perch(i-1),to=perch(i);
      const dist=Math.hypot(to.x-from.x,to.y-from.y),travel=Math.min(2.4,.8+dist*.2)/period,life=turn-i,moving=life<travel,p=smooth(life/travel);
      // At rest it hops in place now and then and turns a little: a bird does not stand still like a statue.
      const rest=Math.max(0,life-travel)*period,hop=moving?0:Math.pow(Math.max(0,Math.sin(rest*1.9+h*9)),8)*.1;
      const at=mix(from,to,p),lift=from.up+(to.up-from.up)*p+(moving?Math.sin(p*Math.PI)*.8:hop);
      return {...base,...at,lift,flip:to.x<from.x,frame:frame(k,moving||hop>.02,t,h),...(!moving?{landed:rest,branch:to.branch}:{})};
    }
    if(k.behavior==='hover'){
      const w=wander(2.2+h*2,.35,nearby(1.8),0);
      return {...base,...w.at,lift:.4+Math.sin(t*5+h*9)*.06,flip:w.flip,frame:frame(k,true,t,h)};
    }
    if(k.behavior==='crawl'){
      // A crab of its own mind: it surfaces on one patch of sand, walks a
      // little, digs itself in with sand flying, stays buried a while and
      // surfaces somewhere else nearby. Every leg has its own length.
      const cells:Spot[]=[];
      for(let y=home.y-3;y<=home.y+3;y++)for(let x=home.x-3;x<=home.x+3;x++)
        if(!k.ground||fits(s.map,k.ground,x,y))cells.push({x,y});
      const stop=(i:number)=>{const c=cells[Math.floor(hash(i,h*97,31)*cells.length)]??home;
        return {x:c.x+.5+(hash(i,h*97,32)-.5)*.5,y:c.y+.72+(hash(i,h*97,33)-.5)*.24};};
      const period=14+h*10,turn=t/period+h,i=Math.floor(turn),life=turn-i;
      const a=stop(i),angle=hash(i,h*149,34)*Math.PI*2,reach=.35+hash(i,h*149,35)*.55;
      let b={x:a.x+Math.cos(angle)*reach,y:a.y+Math.sin(angle)*reach*.6};
      if(k.ground&&!fits(s.map,k.ground,Math.floor(b.x),Math.floor(b.y)))b={x:a.x+Math.cos(angle)*.2,y:a.y+Math.sin(angle)*.12};
      const emerge=.05+hash(i,h*149,36)*.04,walkAt=.16+hash(i,h*149,37)*.2,walkFor=.16+hash(i,h*149,38)*.2;
      const digAt=Math.min(.84,walkAt+walkFor+.08+hash(i,h*149,39)*.14),digFor=.07+hash(i,h*149,40)*.05;
      const grains=(q:number)=>.35+.65*Math.sin(Math.max(0,Math.min(1,q))*Math.PI);
      if(life<emerge){const q=smooth(life/emerge);
        return {...base,...a,alpha:q,sink:1-q,digging:grains(life/emerge),flip:b.x<a.x,frame:frame(k,true,t,h)};}
      if(life<walkAt)return {...base,...a,flip:b.x<a.x,frame:frame(k,false,t,h)};
      if(life<walkAt+walkFor){const q=smooth((life-walkAt)/walkFor),at=mix(a,b,q);
        return {...base,...at,y:at.y+Math.sin(q*Math.PI*6+h*9)*.015*Math.sin(q*Math.PI),flip:b.x<a.x,frame:frame(k,true,t,h)};}
      if(life<digAt)return {...base,...b,flip:b.x<a.x,frame:frame(k,false,t,h)};
      if(life<digAt+digFor){const q=smooth((life-digAt)/digFor);
        return {...base,...b,alpha:1-q,sink:q,digging:grains((life-digAt)/digFor),flip:b.x<a.x,frame:frame(k,true,t,h)};}
      return {...base,...b,alpha:0,sink:1,digging:0,flip:b.x<a.x,frame:frame(k,false,t,h)};
    }
    if(k.behavior==='swim'){
      // Its sheet is centred, the others stand on their feet.
      const a=t*(.25+h*.25)+h*30+n*2;
      return {...base,x:centre.x+Math.cos(a)*.35,y:centre.y+Math.sin(a*1.4)*.25+k.size*.32,alpha:.65,flip:Math.sin(a)>0,frame:frame(k,true,t,h)};
    }
    if(k.behavior==='gull'){
      // No shared circle: each gull rests its own length of time, then flies
      // its own curved route to another landing place, sometimes out over
      // the water, at its own height, and settles there instead of coming back.
      const land:Spot[]=[],sea:Spot[]=[];
      for(let y=home.y-5;y<=home.y+5;y++)for(let x=home.x-5;x<=home.x+5;x++){
        if(k.ground?fits(s.map,k.ground,x,y):Math.hypot(x-home.x,y-home.y)<=4)land.push({x,y});
        if(water(s.map,x,y))sea.push({x,y});
      }
      const rawStop=(i:number)=>{const c=land[Math.floor(hash(i,h*97,51)*land.length)]??home;
        return {x:c.x+.5+(hash(i,h*97,52)-.5)*.5,y:c.y+.72+(hash(i,h*97,53)-.5)*.24};};
      const stop=(i:number)=>{const at=rawStop(i),before=rawStop(i-1);
        return Math.hypot(at.x-before.x,at.y-before.y)<.8&&land.length>1?rawStop(i+7):at;};
      const period=16+h*18,turn=t/period+h,i=Math.floor(turn),life=turn-i;
      const from=stop(i-1),to=stop(i);
      const rest=.25+hash(i,h*181,54)*.35,flight=.2+hash(i,h*181,55)*.18;
      // While it rests on the sand a gull pecks now and then (a small bow), instead of standing frozen.
      if(life<rest){const since=life*period,peck=Math.pow(Math.max(0,Math.sin(since*2.1+h*13)),10);
        return {...base,...from,lift:peck*.08,flip:hash(i,h*181,56)<.5,frame:frame(k,false,t,h),landed:since};}
      if(life>=rest+flight)return {...base,...to,flip:hash(i+1,h*181,56)<.5,frame:frame(k,false,t,h)};
      const overWater=sea.length&&hash(i,h*181,57)<.45;
      const way=overWater?sea[Math.floor(hash(i,h*181,58)*sea.length)]!:undefined;
      const mid={x:(from.x+to.x)/2,y:(from.y+to.y)/2},dx=to.x-from.x,dy=to.y-from.y,len=Math.hypot(dx,dy)||1;
      const bend=(hash(i,h*181,59)<.5?-1:1)*(.5+hash(i,h*181,60)*1.6);
      const control=way?{x:way.x+.5,y:way.y+.5}:{x:mid.x-dy/len*bend,y:mid.y+dx/len*bend*.6};
      const curve=(q:number)=>{const u=1-q;return {x:u*u*from.x+2*u*q*control.x+q*q*to.x,y:u*u*from.y+2*u*q*control.y+q*q*to.y};};
      const q=smooth((life-rest)/flight),at=curve(q),next=curve(Math.min(1,q+.02));
      return {...base,...at,lift:Math.sin(q*Math.PI)*(1.1+hash(i,h*181,61)*1.3),
        flip:next.x<at.x,frame:frame(k,true,t,h)};
    }
    const spec=k.behavior==='hop'?{period:6+h*5,travel:.1,radius:1.2,height:.5}
      :k.behavior==='bask'?{period:9+h*8,travel:.09,radius:1.5,height:0}
      :k.behavior==='walk'?{period:3+h*3,travel:.6,radius:1.4,height:0}
      :{period:3+h*4,travel:.25,radius:1.6,height:.5};
    const w=wander(spec.period,spec.travel,nearby(spec.radius),spec.height);
    return {...base,...w.at,lift:w.lift,flip:w.flip,frame:frame(k,w.moving,t,h)};
  }

  /** Runs from whoever comes close, then finds its way back to where it would have been. */
  function flee(k:Creature,c:Critter,s:WildState):Critter{
    const shy=SHY[k.behavior];if(!shy)return c;
    // Some birds are used to people and stay where they are.
    if(k.behavior==='bird'&&hash(salt(c.key),5)<BOLD)return c;
    let from=scared.get(c.key),since=from?s.time-from.at:Infinity;
    if(since<0||since>AWAY){
      const who=s.actors?.find(a=>!a.hidden&&Math.hypot(a.x+.5-c.x,a.y+.8-c.y)<shy.near);
      if(!who){if(from)scared.delete(c.key);return c;}
      const dx=c.x-who.x-.5,dy=c.y-who.y-.8,length=Math.hypot(dx,dy)||1;
      scared.set(c.key,from={at:s.time,x:dx/length,y:length>.01?dy/length:1});since=0;
    }
    const gone=since<.8?smooth(since/.8):since<3.5?1:1-smooth((since-3.5)/(AWAY-3.5)),dx=from!.x*shy.far;
    return {...c,x:c.x+dx*gone,y:c.y+from!.y*shy.far*gone,lift:c.lift+shy.up*gone,alpha:c.alpha*(shy.up>2?1-gone*.85:1),
      flip:since<3.5?dx<0:dx>0,frame:since<.8||since>3.5||shy.up>0?frame(k,true,s.time,0):c.frame};
  }

  return {
    /** Something was felled or broken there: animals of these kinds come out and get away. */
    startle(x:number,y:number,ids:readonly string[],time:number){
      for(const [n,id] of ids.entries())bursts.push({at:time,x:x+.5,y:y+.7,id,seed:hash(x+n,y,time)});
      bursts=bursts.slice(-24);
    },
    /** Every animal whose home is near the view. */
    list(kinds:readonly Creature[],s:WildState):Critter[]{
      const out:Critter[]=[],{map,view}=s;
      const x0=Math.max(0,Math.floor(view.x)-REACH),y0=Math.max(0,Math.floor(view.y)-REACH),x1=Math.min(map.width-1,Math.ceil(view.x+view.w)+REACH),y1=Math.min(map.height-1,Math.ceil(view.y+view.h)+REACH);
      for(const k of kinds){
        if((k.when==='day'&&s.dark)||(k.when==='night'&&!s.dark)||(s.raining&&!k.rain))continue;
        const seed=salt(k.id);
        const add=(home:Spot)=>{if(hash(home.x,home.y,seed)<k.density)for(let n=0;n<(k.perHome??1);n++)out.push(flee(k,place(k,home,n,s),s));};
        if(k.near)for(const home of around(map,k.id,k.near,x0,y0,x1,y1))add(home);
        else if(k.ground)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(hash(x,y,seed)<k.density&&fits(map,k.ground,x,y))add({x,y});
      }
      bursts=bursts.filter(b=>s.time-b.at>=0&&s.time-b.at<BURST);
      for(const [n,b] of bursts.entries()){
        const k=kinds.find(x=>x.id===b.id);if(!k||(s.raining&&!k.rain))continue;
        // A tree felled far from water has no frog in it.
        if(k.ground==='wet'&&!fits(map,'wet',Math.floor(b.x),Math.floor(b.y)))continue;
        const age=s.time-b.at,up=SHY[k.behavior]?.up??0,turn=b.seed*Math.PI*2,dx=Math.cos(turn)*(up>.5?1.4:1),dy=Math.sin(turn)*.6;
        const palette=creatureColors(k);
        out.push({kind:k.id,key:'burst:'+n,x:b.x+dx*age,y:b.y+dy*age,lift:up>.5?.3+age*.8:k.behavior==='hop'?Math.abs(Math.sin(age*5))*.4:0,
          frame:frame(k,true,s.time,b.seed),flip:dx<0,alpha:Math.min(1,(BURST-age)/1.2),size:k.size,
          ...(palette&&repainted(k,(b.seed*7)%1)?{colors:palette[Math.floor(b.seed*palette.length)%palette.length]}:{})});
      }
      return out.sort((a,b)=>a.y-b.y);
    },
  };
}
