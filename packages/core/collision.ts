/** The single collision authority: blocked cells, 4x4 tile masks, side passage and stamps. */
import {key} from './model.ts';
import {usesArtCollision} from './tags.ts';
import {parseRef} from './tileset.ts';
import {footprintCells} from './tileset-pack.ts';
import type {PropDef} from './tileset-pack.ts';
import {footBox,gridFoot} from './movement.ts';
import type {Project,Scene,Point} from './model.ts';
import type {TileProps} from './tileset.ts';
export const FULL=0xffff;
/** Tide (0 low to 1 high) from which a passage marked `tide: 'low'` is under water and closed. */
export const TIDE_CLOSED=.7;
export type Collision={mask(x:number,y:number):number;edges(x:number,y:number):number;slow(x:number,y:number):boolean;
  /** Feet in the shallow sea; boards one can walk on over the water. */ wading(x:number,y:number):boolean;deck(x:number,y:number):boolean;
  passable(p:Point):boolean;canStep(from:Point,to:Point):boolean;canCross(from:Point,to:Point):boolean;boxFree(x0:number,y0:number,x1:number,y1:number):boolean};
export function collisionOf(project:Project,scene:Scene=project.scene,solid:readonly Point[]=[],options:{tide?:number}={}):Collision{
  const {width,height}=scene,size=width*height;
  const masks=new Uint16Array(size),edges=new Uint8Array(size),slow=new Uint8Array(size);
  const sets=new Map((project.tilesets??[]).map(t=>[t.id,t]));
  const props=(tileset:string,index:number):TileProps=>sets.get(tileset)?.tiles[String(index)]??{};
  const add=(i:number,p:TileProps)=>{masks[i]|=p.mask??0;edges[i]|=p.edges??0;if(p.tag==='slow')slow[i]=1;};
  /* Por célula, o mesmo desenho de chão aparece milhares de vezes: ler e procurar uma vez só,
     pelo texto do pedaço, evita repetir a leitura em cada uma das ~37 mil casas do mapa. */
  const tileProps=new Map<string,TileProps>();
  for(const layer of [scene.tiles,scene.details,scene.above])layer?.forEach((ref,i)=>{
    if(!ref)return;
    let p=tileProps.get(ref);
    if(p===undefined){const r=parseRef(ref);p=r?props(r.tileset,r.index):{};tileProps.set(ref,p);}
    if(p.mask||p.edges||p.tag==='slow')add(i,p);
  });
  // Pack content: blocking materials (water) and the footprint of solid objects.
  const packs=new Map((project.packs??[]).map(p=>[p.id,p]));
  /* Material by its whole name, and prop by pack:prop: searching the list on every cell cost
     most of the time spent building the collision of the map. */
  const matter=new Map<string,{blocked?:boolean;fresh?:boolean;slow?:boolean;tide?:string}>();
  const shapes=new Map<string,PropDef>();
  for(const pack of project.packs??[]){
    for(const m of pack.materials??[])matter.set(pack.id+':'+m.id,m);
    for(const d of pack.props??[])shapes.set(pack.id+':'+d.id,d);
  }
  // What is laid on top decides: a path over water is a crossing.
  for(let i=0;i<size;i++){
    const ref=scene.overlays?.[i]||scene.materials?.[i];if(!ref)continue;
    const m=matter.get(ref);if(m?.blocked)masks[i]=FULL;
    // A tidal passage (mangrove ford) closes when the sea comes in, and opens again at low tide.
    if(m?.tide==='low'&&(options.tide??0)>=TIDE_CLOSED)masks[i]=FULL;
    // Bare ground such as mud holds the feet; whatever is laid over it is firm.
    if(m?.slow&&!scene.overlays?.[i])slow[i]=1;
  }
  // The first strip of sea along the beach: feet may go in (slowly); nothing is ever built or left there.
  const boards=new Uint8Array(size),wade=new Uint8Array(size),sea=(i:number)=>{if(scene.overlays?.[i])return false;const m=matter.get(scene.materials?.[i]??'');return !!m?.blocked&&!m.fresh;};
  const dry=(i:number)=>{const ref=scene.overlays?.[i]||scene.materials?.[i];if(!ref)return false;return !matter.get(ref)?.blocked;};
  for(let i=0;i<size;i++)if(sea(i)){
    const x=i%width,y=Math.floor(i/width);
    if([[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>x+dx>=0&&y+dy>=0&&x+dx<width&&y+dy<height&&dry((y+dy)*width+x+dx))){wade[i]=1;slow[i]=1;}
  }
  // A hole (no ground of any kind) is never walkable; a path laid over it works as a bridge.
  // A map with no ground at all is still a blank draft and stays open.
  const floor=(i:number)=>!!(scene.tiles[i]||scene.materials?.[i]||scene.overlays?.[i]);
  if([scene.tiles,scene.materials,scene.overlays].some(l=>l?.some(Boolean)))for(let i=0;i<size;i++)if(!floor(i))masks[i]=FULL;
  // Object collision: defined on the prop, inherited by the map. Base = lower half only, so you walk behind it.
  const BASE=0xff00;
  for(const p of scene.packProps??[]){
    const def=shapes.get(p.pack+':'+p.prop);if(!def)continue;
    const mode=def.collision??(def.ground||def.solid===false?'none':'base');
    if(def.walk){const left=p.x-Math.floor(def.footprint.w/2),top=p.y-def.h+1;
      for(let y=top+def.walk.y;y<top+def.walk.y+def.walk.h;y++)for(let x=left+def.walk.x;x<left+def.walk.x+def.walk.w;x++)if(x>=0&&y>=0&&x<width&&y<height)boards[y*width+x]=1;}
    if(mode==='none')continue;
    const shape=def.mask??(mode==='full'||mode==='pass'?FULL:BASE);
    for(const c of footprintCells(def,p.x,p.y))if(c.x>=0&&c.y>=0&&c.x<width&&c.y<height){
      const i=c.y*width+c.x;
      wade[i]=0;
      // pass (vitória-régia, ponte) clears what is under it; the rest adds.
      masks[i]=mode==='pass'?masks[i]&~shape:masks[i]|shape;
    }
  }
  for(const p of scene.props??[]){
    const columns=sets.get(p.tileset)?.columns??1;
    for(let dy=0;dy<p.h;dy++)for(let dx=0;dx<p.w;dx++){
      const x=p.x+dx,y=p.y+dy;
      if(x<width&&y<height)add(y*width+x,props(p.tileset,p.index+dy*columns+dx));
    }
  }
  // A closed cell stays closed even where boards pass over it.
  for(const b of scene.blocked)boards[b.y*width+b.x]=0;
  for(const b of [...scene.blocked,...solid.filter(o=>!usesArtCollision(scene,o))]){masks[b.y*width+b.x]=FULL;wade[b.y*width+b.x]=0;}
  // Map exception wins over everything inherited: paint or erase collision per cell.
  for(const o of scene.masks??[]){masks[o.y*width+o.x]=o.mask;wade[o.y*width+o.x]=0;}
  const inside=(x:number,y:number)=>x>=0&&y>=0&&x<width&&y<height;
  const mask=(x:number,y:number)=>inside(x,y)?masks[y*width+x]:FULL;
  const edge=(x:number,y:number)=>inside(x,y)?edges[y*width+x]:0;
  // Crossing the cell boundary for free motion: precise feet are checked separately.
  const canCross=(a:Point,b:Point)=>{
    const dx=b.x-a.x,dy=b.y-a.y;
    if(Math.abs(dx)+Math.abs(dy)!==1||!inside(b.x,b.y))return false;
    const out=dy===-1?1:dx===1?2:dy===1?4:8,back=out===1?4:out===4?1:out===2?8:2;
    return !(edge(a.x,a.y)&out||edge(b.x,b.y)&back);
  };
  /** Free movement: every quarter touched by the box (in cell units) must be open. */
  const boxFree=(x0:number,y0:number,x1:number,y1:number)=>{
    for(let sy=Math.floor(y0*4);sy<=Math.floor(y1*4-1e-9);sy++)for(let sx=Math.floor(x0*4);sx<=Math.floor(x1*4-1e-9);sx++){
      const x=Math.floor(sx/4),y=Math.floor(sy/4);
      if(sx<0||sy<0||!(inside(x,y)&&(wade[y*width+x]||boards[y*width+x]))&&mask(x,y)&(1<<((sy-y*4)*4+(sx-x*4))))return false;
    }
    return true;
  };
  // Grid movements use the same feet as free movement; cover the entire straight step,
  // not just any open quarter on either side of the border.
  const passable=(p:Point)=>inside(p.x,p.y)&&boxFree(...footBox(gridFoot(p)));
  const canStep=(a:Point,b:Point)=>{
    if(!canCross(a,b)||!passable(b))return false;
    const u=footBox(gridFoot(a)),v=footBox(gridFoot(b));
    // An actor authored inside an obstacle may leave it, but never enter a blocked destination.
    if(!passable(a))return true;
    return boxFree(Math.min(u[0],v[0]),Math.min(u[1],v[1]),Math.max(u[2],v[2]),Math.max(u[3],v[3]));
  };
  return {mask,edges:edge,canCross,slow:(x,y)=>inside(x,y)&&!!slow[y*width+x]&&!boards[y*width+x],wading:(x,y)=>inside(x,y)&&!!wade[y*width+x]&&!boards[y*width+x],deck:(x,y)=>inside(x,y)&&!!boards[y*width+x],passable,canStep,boxFree};
}
export const blockedKeys=(c:Collision,width:number,height:number)=>{
  const set=new Set<string>();
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(!c.passable({x,y}))set.add(key({x,y}));
  return set;
};
