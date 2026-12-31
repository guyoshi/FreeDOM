/** Big maps: the ground is painted in square pieces, only the ones on screen, and kept until
 * what is in them changes. Drawing cost and memory follow the screen, not the map. */
import {drawGround,seaDepth} from './pack-ground.ts';
import {perf} from '../core/perf.ts';
import {nestingOrder} from '../core/organic-border.ts';
import {isSandRef,tideStep,tidePeriodMs,wetSandStrength} from '../core/wet-sand.ts';
import type {Project,Scene} from '../core/model.ts';
export type View={x:number;y:number;w:number;h:number;scale:number};
const CHUNK=16,MARGIN=5,BUDGET=56*1024*1024,
  /** Draws a picture is safe after its last use: about a second of drawing, so a slow machine
   * does not throw away what it is showing. The water no longer makes a new picture on each
   * beat (it is painted inside the same piece), so this can be short: what is on screen is
   * touched on every draw. */
  RECENT=24;
/** Pictures are kept by what is in them, so equal pieces (open sea, plain grass) share one.
 * Least recently used first. A piece holds the land, painted once, and — when it has water —
 * the water under it, painted again on each beat of the water. The water never makes the land
 * be painted again. */
type Masks={depth?:HTMLCanvasElement;river?:HTMLCanvasElement};
type Piece={land:HTMLCanvasElement;water?:HTMLCanvasElement;serial:number;waterSerial:number;/** Which water picture it shows now: frames and glints. */ waterState:string;masks:Masks;bytes:number;used:number};
const cache=new Map<string,Piece>();
/** Which picture each position of each map last showed. */
const places=new Map<string,string>();
let held=0,serial=0,draws=0;
const facts=new WeakMap<object,{organic:boolean;order:string[];animated:Map<string,number>;blocked:Set<string>}>();
const stepped=new WeakMap<object,Project>();
/** All water moves to one beat (the slowest): two speeds in one piece would need a picture for
 * every pair of their frames. */
function oneBeat(project:Project){
  let out=stepped.get(project);if(out)return out;
  const speeds=(project.packs??[]).flatMap(p=>p.materials.filter(m=>m.frames>1&&m.fps>0).map(m=>m.fps)),beat=Math.min(...speeds);
  out=speeds.some(fps=>fps!==beat)?{...project,packs:project.packs!.map(p=>({...p,materials:p.materials.map(m=>m.frames>1&&m.fps>0?{...m,fps:beat}:m)}))}:project;
  stepped.set(project,out);return out;
}
const depths=new WeakMap<object,Uint8Array>();
function depthOf(project:Project,s:Scene){
  const grid=s.materials??[];let found=depths.get(grid);
  if(!found){
    const blocked=new Set((project.packs??[]).flatMap(p=>p.materials.filter(m=>m.blocked).map(m=>p.id+':'+m.id)));
    depths.set(grid,found=seaDepth(grid,s.width,s.height,ref=>blocked.has(ref)));
  }
  return found;
}
function about(project:Project,s:Scene){
  const grid=s.materials??[];let found=facts.get(grid);
  if(found)return found;
  const materials=new Map((project.packs??[]).flatMap(p=>p.materials.map(m=>[p.id+':'+m.id,m] as const)));
  const water=(ref:string)=>!!materials.get(ref)?.blocked;
  const refs=[...new Set(grid.filter(Boolean))];
  const land=refs.filter(ref=>!water(ref));
  found={blocked:new Set([...materials].filter(([,m])=>m.blocked).map(([ref])=>ref)),
    organic:!!s.curves?.some(c=>c.layer===undefined)||refs.some(water),order:nestingOrder(grid,s.width,s.height,land,water),
    animated:new Map([...materials].filter(([,m])=>m.frames>1&&m.fps>0).map(([ref,m])=>[ref,Math.floor(performance.now()/1000*m.fps)%m.frames]))};
  facts.set(grid,found);return found;
}
type Source=(src:string)=>CanvasImageSource|undefined;
/** Two independent 32-bit hashes over a crop of refs/depths, as a cache slot. */
function cropHash(list:readonly (string|number)[]|undefined){
  if(!list)return '';
  let a=2166136261,b=5381;
  for(const v of list){const text=String(v);
    for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);a=Math.imul(a^c,16777619);b=(Math.imul(b,33)^c)|0;}
    a=Math.imul(a^text.length,16777619);b=(Math.imul(b,33)^text.length)|0;}
  return (a>>>0).toString(36)+'.'+(b>>>0).toString(36)+'.'+list.length;
}
const bounds=new WeakMap<object,{minX:number;maxX:number;minY:number;maxY:number}>();
function pathBounds(p:{points:readonly {x:number;y:number}[]}){
  let b=bounds.get(p);
  if(!b){const xs=p.points.map(q=>q.x),ys=p.points.map(q=>q.y);
    bounds.set(p,b={minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys)});}
  return b;
}
/** Paints one square piece if what is in it changed; says whether it had to. */
function pieces(source:Project,s:Scene,imageOf:Source,now:number,hidden:readonly string[]){
  const project=oneBeat(source);
  const t=s.tileSize,whole=about(project,s);
  const loaded=(project.packs??[]).reduce((n,p)=>n+p.images.filter(i=>imageOf(i.src)).length,0);
  const depth=depthOf(project,s);
  const frames=new Map((project.packs??[]).flatMap(p=>p.materials.filter(m=>m.frames>1&&m.fps>0).map(m=>[p.id+':'+m.id,Math.floor(now/1000*m.fps)%m.frames] as const)));
  return (cx:number,cy:number)=>{
    const left=Math.max(0,cx*CHUNK-MARGIN),top=Math.max(0,cy*CHUNK-MARGIN),right=Math.min(s.width,(cx+1)*CHUNK+MARGIN),bottom=Math.min(s.height,(cy+1)*CHUNK+MARGIN);
    const width=right-left,height=bottom-top;
    const crop=(layer:string[]|undefined)=>{if(!layer)return undefined;const out:string[]=[];for(let y=top;y<bottom;y++)for(let x=left;x<right;x++)out.push(layer[y*s.width+x]??'');return out;};
    const materials=crop(s.materials),overlays=crop(s.overlays);
    const deep:number[]=[];for(let y=top;y<bottom;y++)for(let x=left;x<right;x++)deep.push(depth[y*s.width+x]);
    const inside=(p:{x:number;y:number})=>p.x>=left&&p.y>=top&&p.x<right&&p.y<bottom;
    const curves=(s.curves??[]).filter(inside).map(c=>({...c,x:c.x-left,y:c.y-top}));
    // Only the paths that come near this piece; the others would cost a picture for nothing.
    const paths=(s.paths??[]).filter(p=>{
      const reach=p.width+2,b=pathBounds(p);
      return b.maxX>=left-reach&&b.minX<=right+reach&&b.maxY>=top-reach&&b.minY<=bottom+reach;
    }).map(p=>({...p,points:p.points.map(q=>({...q,x:q.x-left,y:q.y-top}))}));
    const w=Math.min(CHUNK,s.width-cx*CHUNK),h=Math.min(CHUNK,s.height-cy*CHUNK);
    /* Which materials move by themselves. The moving water is painted again on each beat;
       any other animated material belongs to the land and repaints the piece as a whole. */
    const animated=[...new Set([...materials??[],...overlays??[]])].filter(ref=>frames.has(ref));
    const frameOf=(ref:string)=>ref+'='+frames.get(ref);
    const landMoves=animated.filter(ref=>!whole.blocked.has(ref)).map(frameOf).join();
    const waterMoves=animated.filter(ref=>whole.blocked.has(ref)).map(frameOf).join();
    const wet=(materials??[]).some(ref=>whole.blocked.has(ref));
    /* Maré visual em degraus lentos: só o pedaço com areia perto de água
       repinta quando o degrau vira; o resto do mapa nem sabe que há maré. */
    const art=project.settings?.shoreArt;
    let tide=-1;
    if(wetSandStrength(art)>0&&materials&&!hidden.includes('terreno')){
      const x0=cx*CHUNK-left,y0=cy*CHUNK-top;
      outer:for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++){
        if(!isSandRef(materials[y*width+x]))continue;
        for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){
          const nx=x+dx,ny=y+dy;
          if(nx>=0&&ny>=0&&nx<width&&ny<height&&whole.blocked.has(materials[ny*width+nx])){tide=tideStep(now,tidePeriodMs(art));break outer;}
        }
      }
    }
    // Water glints drift on their own beat; only the water is painted again for it.
    const glint=wet?Math.floor(now/800)%8:0;
    const waterState=waterMoves+'|'+glint;
    /* A short double hash of the crop, not the crop itself: joining ~2,000 refs into
       a slot string for every piece on every frame was pure allocation. The water beat is
       not in the slot: it changes only the water layer of the same piece. */
    const slot=[s.id,w,h,left-cx*CHUNK,top-cy*CHUNK,width,height,landMoves,tide,loaded,hidden.join(),
      cropHash(deep),cropHash(materials),cropHash(overlays),
      curves.length?JSON.stringify(curves):'',paths.length?JSON.stringify(paths):''].join(';');
    let entry=cache.get(slot);const painted=!entry;
    // One id for every piece: the path composer keeps a single working picture, not one per place.
    const piece={...s,id:s.id+'#piece',width,height,materials,overlays,curves,paths};
    const blank=()=>{
      const canvas=document.createElement('canvas');canvas.width=w*t;canvas.height=h*t;
      const c=canvas.getContext('2d')!;c.imageSmoothingEnabled=false;c.translate((left-cx*CHUNK)*t,(top-cy*CHUNK)*t);
      return {canvas,c};
    };
    const facts=(part:'land'|'water',masks:Masks)=>({...whole,depth:deep,left,top,part,masks});
    if(!entry){
      const masks:Masks={};
      const land=blank();
      drawGround(land.c,project,piece,imageOf,now,hidden,facts('land',masks));
      const water=wet?blank():undefined;
      if(water)drawGround(water.c,project,piece,imageOf,now,hidden,facts('water',masks));
      const bytes=land.canvas.width*land.canvas.height*4+(water?water.canvas.width*water.canvas.height*4:0);
      entry={land:land.canvas,water:water?.canvas,serial:++serial,waterSerial:++serial,waterState,masks,bytes,used:0};
      held+=entry.bytes;perf.groundPainted++;
    }else if(entry.water&&entry.waterState!==waterState){
      // The water moved (or its glints did): paint only the water under the same land.
      entry.waterState=waterState;entry.waterSerial=++serial;
      const c=entry.water.getContext('2d')!;
      c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,entry.water.width,entry.water.height);
      c.imageSmoothingEnabled=false;c.translate((left-cx*CHUNK)*t,(top-cy*CHUNK)*t);
      drawGround(c,project,piece,imageOf,now,hidden,facts('water',entry.masks));
      perf.groundWaterPainted++;
    }
    entry.used=draws;
    // Most recently used last, so the oldest pieces leave first.
    cache.delete(slot);cache.set(slot,entry);places.set(s.id+'@'+cx+','+cy,slot);
    return {layer:entry.land,water:entry.water,serial:entry.serial,waterSerial:entry.waterSerial,painted};
  };
}
/** Lets the oldest pictures go while over budget. A piece used by the draw happening now is on
 *  screen and never leaves; the others get a moment of grace, unless memory has climbed to twice
 *  the budget (a map change, an opening): then even the recent ones go. */
function trim(room=0){
  for(const [slot,entry] of cache){
    if(held+room<=BUDGET)return;
    if(entry.used===draws)continue;
    if(draws-entry.used<RECENT&&held+room<=BUDGET*2)continue;
    cache.delete(slot);held-=entry.bytes;entry.land.width=entry.land.height=0;if(entry.water)entry.water.width=entry.water.height=0;
  }
}
function* covering(s:Scene,view:{x:number;y:number;w:number;h:number}){
  for(let cy=Math.max(0,Math.floor(view.y/CHUNK));cy*CHUNK<Math.min(s.height,view.y+view.h);cy++)
  for(let cx=Math.max(0,Math.floor(view.x/CHUNK));cx*CHUNK<Math.min(s.width,view.x+view.w);cx++)yield [cx,cy] as const;
}
/** The ground in view: a signature that changes only when it looks different, and how to paint it.
 *  Each piece comes in two pictures, the water and the land over it; drawing them in that order
 *  is the same picture as before, one piece at a time. */
export function groundView(project:Project,s:Scene,imageOf:Source,now:number,hidden:readonly string[],view:View){
  draws++;
  const piece=pieces(project,s,imageOf,now,hidden),shown:{layer:HTMLCanvasElement;water?:HTMLCanvasElement;serial:number;waterSerial:number;x:number;y:number}[]=[];
  for(const [cx,cy] of covering(s,view))shown.push({...piece(cx,cy),x:cx*CHUNK*s.tileSize,y:cy*CHUNK*s.tileSize});
  trim();
  perf.groundKept=cache.size;perf.groundBytes=held;if(held>perf.groundPeakBytes)perf.groundPeakBytes=held;
  return {pieces:shown,sign:shown.map(p=>p.serial+'.'+p.waterSerial+'@'+p.x+','+p.y).join(),
    paint:(g:CanvasRenderingContext2D)=>{for(const p of shown){if(p.water)g.drawImage(p.water,p.x,p.y);g.drawImage(p.layer,p.x,p.y);}}};
}
/** Paints, ahead of time, at most one piece just outside the view that was never painted, so
 * panning does not stop to paint. Cheap when there is nothing to do. */
export function warmGround(project:Project,s:Scene,imageOf:Source,now:number,hidden:readonly string[],view:View){
  const piece=pieces(project,s,imageOf,now,hidden);
  for(const [cx,cy] of covering(s,{x:view.x-CHUNK/2,y:view.y-CHUNK/2,w:view.w+CHUNK,h:view.h+CHUNK})){
    const slot=places.get(s.id+'@'+cx+','+cy);if(slot&&cache.has(slot))continue;
    // Room for the piece: the land and, when it has water, the water under it.
    const room=(CHUNK*s.tileSize)**2*4*2;trim(room);if(held+room>BUDGET)return false;
    if(piece(cx,cy).painted)return true;
  }
  return false;
}
const colours=new Map<string,string>();
const far=new WeakMap<object,{key:unknown;layer:HTMLCanvasElement}>();
/** From far away the ground is one dot of colour per cell: enough to lay a map out. */
export function drawGroundFar(g:CanvasRenderingContext2D,project:Project,s:Scene,imageOf:Source,hidden:readonly string[]){
  const grid=s.materials??[],loaded=(project.packs??[]).reduce((n,p)=>n+p.images.filter(i=>imageOf(i.src)).length,0);
  const colour=(ref:string)=>{
    const id=project.id+'|'+ref;let found=colours.get(id);if(found)return found;
    const c=document.createElement('canvas');c.width=c.height=s.tileSize;const x=c.getContext('2d',{willReadFrequently:true})!;
    drawGround(x,project,{...s,id:'far:'+ref,width:1,height:1,materials:[ref],overlays:undefined,curves:[],paths:[]},imageOf,0,[],{organic:false,order:[ref]});
    const data=x.getImageData(0,0,c.width,c.height).data;let r=0,gr=0,b=0,n=0;
    for(let i=0;i<data.length;i+=4)if(data[i+3]>200){r+=data[i];gr+=data[i+1];b+=data[i+2];n++;}
    if(!n)return '';
    found='rgb('+Math.round(r/n)+','+Math.round(gr/n)+','+Math.round(b/n)+')';colours.set(id,found);return found;
  };
  const key=loaded+'|'+hidden.join()+'|'+grid.join()+'|'+(s.overlays??[]).join();let entry=far.get(s.overlays??grid);
  if(!entry||entry.key!==key){
    const layer=document.createElement('canvas');layer.width=s.width;layer.height=s.height;const c=layer.getContext('2d')!;
    for(let i=0;i<s.width*s.height;i++){const ref=s.overlays?.[i]||grid[i];if(!ref)continue;const paint=colour(ref);if(!paint)continue;c.fillStyle=paint;c.fillRect(i%s.width,Math.floor(i/s.width),1,1);}
    entry={key,layer};far.set(s.overlays??grid,entry);
  }
  g.drawImage(entry.layer,0,0,s.width*s.tileSize,s.height*s.tileSize);
}
