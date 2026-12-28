/** Big maps: the ground is painted in square pieces, only the ones on screen, and kept until
 * what is in them changes. Drawing cost and memory follow the screen, not the map. */
import {drawGround} from './pack-ground.ts';
import {nestingOrder} from '../core/organic-border.ts';
import type {Project,Scene} from '../core/model.ts';
export type View={x:number;y:number;w:number;h:number;scale:number};
const CHUNK=16,MARGIN=5,KEEP=80;
const cache=new Map<string,{key:string;layer:HTMLCanvasElement}>();
const facts=new WeakMap<object,{organic:boolean;order:string[];animated:Map<string,number>}>();
function about(project:Project,s:Scene){
  const grid=s.materials??[];let found=facts.get(grid);
  if(found)return found;
  const materials=new Map((project.packs??[]).flatMap(p=>p.materials.map(m=>[p.id+':'+m.id,m] as const)));
  const water=(ref:string)=>!!materials.get(ref)?.blocked;
  const refs=[...new Set(grid.filter(Boolean))];
  const land=refs.filter(ref=>!water(ref));
  found={organic:!!s.curves?.some(c=>c.layer===undefined)||refs.some(water),order:nestingOrder(grid,s.width,s.height,land,water),
    animated:new Map([...materials].filter(([,m])=>m.frames>1&&m.fps>0).map(([ref,m])=>[ref,Math.floor(performance.now()/1000*m.fps)%m.frames]))};
  facts.set(grid,found);return found;
}
type Source=(src:string)=>CanvasImageSource|undefined;
/** Paints one square piece if what is in it changed; says whether it had to. */
function pieces(project:Project,s:Scene,imageOf:Source,now:number,hidden:readonly string[]){
  const t=s.tileSize,whole=about(project,s);
  const loaded=(project.packs??[]).reduce((n,p)=>n+p.images.filter(i=>imageOf(i.src)).length,0);
  const frames=new Map((project.packs??[]).flatMap(p=>p.materials.filter(m=>m.frames>1&&m.fps>0).map(m=>[p.id+':'+m.id,Math.floor(now/1000*m.fps)%m.frames] as const)));
  return (cx:number,cy:number)=>{
    const left=Math.max(0,cx*CHUNK-MARGIN),top=Math.max(0,cy*CHUNK-MARGIN),right=Math.min(s.width,(cx+1)*CHUNK+MARGIN),bottom=Math.min(s.height,(cy+1)*CHUNK+MARGIN);
    const width=right-left,height=bottom-top;
    const crop=(layer:string[]|undefined)=>{if(!layer)return undefined;const out:string[]=[];for(let y=top;y<bottom;y++)for(let x=left;x<right;x++)out.push(layer[y*s.width+x]??'');return out;};
    const materials=crop(s.materials),overlays=crop(s.overlays);
    const inside=(p:{x:number;y:number})=>p.x>=left&&p.y>=top&&p.x<right&&p.y<bottom;
    const curves=(s.curves??[]).filter(inside).map(c=>({...c,x:c.x-left,y:c.y-top}));
    const paths=(s.paths??[]).map(p=>({...p,points:p.points.map(q=>({...q,x:q.x-left,y:q.y-top}))}));
    const moving=[...new Set([...materials??[],...overlays??[]])].filter(ref=>frames.has(ref)).map(ref=>ref+'='+frames.get(ref)).join();
    const id=s.id+'@'+cx+','+cy,slot=id+'|'+moving;
    const key=[loaded,hidden.join(),materials?.join(),overlays?.join(),JSON.stringify(curves),JSON.stringify(paths)].join(';');
    let entry=cache.get(slot);const painted=entry?.key!==key;
    if(!entry||entry.key!==key){
      const layer=entry?.layer??document.createElement('canvas');
      const w=Math.min(CHUNK,s.width-cx*CHUNK),h=Math.min(CHUNK,s.height-cy*CHUNK);
      layer.width=w*t;layer.height=h*t;
      const c=layer.getContext('2d')!;c.imageSmoothingEnabled=false;c.translate((left-cx*CHUNK)*t,(top-cy*CHUNK)*t);
      drawGround(c,project,{...s,id,width,height,materials,overlays,curves,paths},imageOf,now,hidden,whole);
      entry={key,layer};
    }
    // Most recently used last, so the oldest pieces leave first.
    cache.delete(slot);cache.set(slot,entry);
    return {layer:entry.layer,painted};
  };
}
const trim=()=>{for(const old of cache.keys()){if(cache.size<=KEEP)break;cache.delete(old);}};
function* covering(s:Scene,view:{x:number;y:number;w:number;h:number}){
  for(let cy=Math.max(0,Math.floor(view.y/CHUNK));cy*CHUNK<Math.min(s.height,view.y+view.h);cy++)
  for(let cx=Math.max(0,Math.floor(view.x/CHUNK));cx*CHUNK<Math.min(s.width,view.x+view.w);cx++)yield [cx,cy] as const;
}
export function drawGroundView(g:CanvasRenderingContext2D,project:Project,s:Scene,imageOf:Source,now:number,hidden:readonly string[],view:View){
  const piece=pieces(project,s,imageOf,now,hidden);
  for(const [cx,cy] of covering(s,view))g.drawImage(piece(cx,cy).layer,cx*CHUNK*s.tileSize,cy*CHUNK*s.tileSize);
  trim();
}
/** Paints, ahead of time, at most one piece just outside the view that was never painted, so
 * panning does not stop to paint. Cheap when there is nothing to do. */
export function warmGround(project:Project,s:Scene,imageOf:Source,now:number,hidden:readonly string[],view:View){
  if(cache.size>=KEEP)for(const old of cache.keys()){cache.delete(old);if(cache.size<KEEP-4)break;}
  for(const [cx,cy] of covering(s,{x:view.x-CHUNK/2,y:view.y-CHUNK/2,w:view.w+CHUNK,h:view.h+CHUNK})){
    const id=s.id+'@'+cx+','+cy+'|';
    if([...cache.keys()].some(slot=>slot.startsWith(id)))continue;
    pieces(project,s,imageOf,now,hidden)(cx,cy);return true;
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
