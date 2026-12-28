/** Draws the painted materials and curved paths of a map. Plain Canvas 2D, so
 * the Studio and the player share exactly the same result. */
import {materialTile,neighbourMask,underlay} from '../core/tileset-pack.ts';
import type {Project,Scene} from '../core/model.ts';
import {outlines,nestingOrder} from '../core/organic-border.ts';
/** One full tile of a material as a repeatable canvas, kept per source image. */
const swatches=new WeakMap<object,Map<string,HTMLCanvasElement>>();
function swatch(img:CanvasImageSource,columns:number,size:number,index:number,t:number){
  let byKey=swatches.get(img as object);if(!byKey)swatches.set(img as object,byKey=new Map());
  let tile=byKey.get(index+':'+t);
  if(!tile){tile=document.createElement('canvas');tile.width=tile.height=t;const c=tile.getContext('2d')!;c.imageSmoothingEnabled=false;
    c.drawImage(img,(index%columns)*size,Math.floor(index/columns)*size,size,size,0,0,t,t);byKey.set(index+':'+t,tile);}
  return tile;
}
export function drawGround(g:CanvasRenderingContext2D,project:Project,s:Scene,imageOf:(src:string)=>CanvasImageSource|undefined,now:number,hidden:readonly string[]=[]){
  const t=s.tileSize;
  const drawTile=(src:string,columns:number,size:number,index:number,x:number,y:number)=>{
    const img=imageOf(src);if(img)g.drawImage(img,(index%columns)*size,Math.floor(index/columns)*size,size,size,x,y,t,t);
  };
  // Pack materials: priority order, variant from the eight neighbours, animated by time.
  const packs=new Map((project.packs??[]).map(p=>[p.id,p]));
  const matOf=(ref:string)=>{const [pid,mid]=ref.split(':');const pack=packs.get(pid);const material=pack?.materials.find(m=>m.id===mid);return pack&&material?{pack,material}:undefined;};
  const cells=(s.materials??[]).map((ref,i)=>({ref,i,found:ref?matOf(ref):undefined})).filter(c=>c.found&&!hidden.includes('terreno'))
    .sort((a,b)=>a.found!.material.priority-b.found!.material.priority);
  // Transparent edges reveal the neighbour that touches each corner.
  const grid=s.materials??[];
  const ground=(ref:string)=>{const found=matOf(ref);return found?.material.on?found.pack.id+':'+found.material.on:ref;};
  // Water keeps its shore; solid ground continues under anything drawn over it.
  const joins=(other:string,own:string)=>{const a=matOf(own)?.material,b=matOf(other)?.material;return !!a&&!!b&&!a.on&&!a.blocked&&!b.blocked&&b.priority>a.priority;};
  const paintMaterial=(ref:string,mask:number,px:number,py:number)=>{
    const found=matOf(ref),image=found?.pack.images.find(im=>im.id===found.material.image);
    if(found&&image)drawTile(image.src,image.columns,found.pack.tileSize,materialTile(found.material,mask,now),px,py);
  };
  // Curved borders: land is painted outer to inner, organic ones as one smooth shape.
  const borders=Object.fromEntries(Object.entries(s.borders??{}).filter(([ref])=>cells.some(c=>c.ref===ref)));
  const organic=Object.keys(borders).length>0;
  const isWater=(ref:string)=>!!matOf(ref)?.material.blocked;
  const patternOf=(ref:string)=>{
    const found=matOf(ref),image=found?.pack.images.find(im=>im.id===found.material.image),img=image&&imageOf(image.src);
    if(!found||!image||!img)return;
    return g.createPattern(swatch(img,image.columns,found.pack.tileSize,materialTile(found.material,255,now),t),'repeat')??undefined;
  };
  const square=(ref:string,i:number)=>{
    const x=i%s.width,y=Math.floor(i/s.width);
    underlay(grid,s.width,s.height,x,y,other=>borders[other]?'':ground(other)).forEach((under,q)=>{
      if(!under)return;
      g.save();g.beginPath();g.rect(x*t+(q===1||q===2?t/2:0),y*t+(q>1?t/2:0),t/2,t/2);g.clip();
      paintMaterial(under,255,x*t,y*t);g.restore();
    });
    paintMaterial(ref,neighbourMask(grid,s.width,s.height,x,y,joins),x*t,y*t);
  };
  if(organic){
    const land=[...new Set(cells.map(c=>c.ref).filter(ref=>!isWater(ref)))];
    const order=nestingOrder(grid,s.width,s.height,land,isWater);
    const curvedCoast=!!borders[order[0]];
    // Water first, also under the land next to it, where a curve may pull back.
    const water=cells.find(c=>isWater(c.ref))?.ref;
    cells.forEach(({ref,i})=>{
      const x=i%s.width,y=Math.floor(i/s.width);
      if(isWater(ref)){if(curvedCoast)paintMaterial(ref,255,x*t,y*t);else square(ref,i);return;}
      if(water&&curvedCoast&&[-1,0,1].some(dy=>[-1,0,1].some(dx=>x+dx>=0&&y+dy>=0&&x+dx<s.width&&y+dy<s.height&&isWater(grid[(y+dy)*s.width+x+dx]))))paintMaterial(water,255,x*t,y*t);
    });
    order.forEach((ref,level)=>{
      const border=borders[ref];
      if(!border){for(const c of cells)if(c.ref===ref)square(ref,c.i);return;}
      // The shape also covers whatever lies further in.
      const shape=new Set(order.slice(level)),fill=patternOf(ref);if(!fill)return;
      g.save();g.beginPath();
      for(const loop of outlines(s.width,s.height,(x,y)=>shape.has(grid[y*s.width+x]),border.smooth)){
        const mid=(i:number)=>{const a=loop[i%loop.length],b=loop[(i+1)%loop.length];return [(a[0]+b[0])/2*t,(a[1]+b[1])/2*t] as const;};
        g.moveTo(...mid(0));
        for(let i=1;i<=loop.length;i++){const c=loop[i%loop.length];g.quadraticCurveTo(c[0]*t,c[1]*t,...mid(i));}
        g.closePath();
      }
      g.lineJoin='round';
      if(level===0&&water&&border.foam){g.strokeStyle='#ffffff59';g.lineWidth=t*.32;g.stroke();g.strokeStyle='#ffffff';g.lineWidth=t*.13;g.stroke();}
      else{g.strokeStyle='#00000022';g.lineWidth=t*.08;g.stroke();}
      g.fillStyle=fill;g.fill();g.restore();
    });
  }
  for(const {ref,i} of organic?[]:cells){
    const x=i%s.width,y=Math.floor(i/s.width);
    underlay(grid,s.width,s.height,x,y,ground).forEach((under,q)=>{
      if(!under)return;
      g.save();g.beginPath();g.rect(x*t+(q===1||q===2?t/2:0),y*t+(q>1?t/2:0),t/2,t/2);g.clip();
      paintMaterial(under,255,x*t,y*t);g.restore();
    });
    paintMaterial(ref,neighbourMask(grid,s.width,s.height,x,y,joins),x*t,y*t);
  }
  // Second layer (paths, tall grass): own transparent edges over whatever is below.
  const over=hidden.includes('caminhos')?[]:s.overlays??[];
  over.map((ref,i)=>({ref,i,found:ref?matOf(ref):undefined})).filter(c=>c.found)
    .sort((a,b)=>a.found!.material.priority-b.found!.material.priority)
    .forEach(({ref,i})=>{const x=i%s.width,y=Math.floor(i/s.width);paintMaterial(ref,neighbourMask(over,s.width,s.height,x,y),x*t,y*t);});
  // Spline paths: texture clipped by a smooth curve over the terrain.
  for(const path of hidden.includes('caminhos')?[]:s.paths??[]){
    const found=matOf(path.material);if(!found)continue;
    const image=found.pack.images.find(im=>im.id===found.material.image);if(!image)continue;
    const img=imageOf(image.src);if(!img)continue;
    const ts=found.pack.tileSize,idx=materialTile(found.material,255,now);
    const tile=document.createElement('canvas');tile.width=tile.height=ts;
    tile.getContext('2d')!.drawImage(img,(idx%image.columns)*ts,Math.floor(idx/image.columns)*ts,ts,ts,0,0,ts,ts);
    const pattern=g.createPattern(tile,'repeat');if(!pattern)continue;
    const pts=path.points.map(p=>({x:p.x*t,y:p.y*t}));
    const trace=()=>{g.beginPath();g.moveTo(pts[0].x,pts[0].y);
      for(let i=0;i<pts.length-1;i++){
        const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(pts.length-1,i+2)];
        g.bezierCurveTo(p1.x+(p2.x-p0.x)/6,p1.y+(p2.y-p0.y)/6,p2.x-(p3.x-p1.x)/6,p2.y-(p3.y-p1.y)/6,p2.x,p2.y);
      }};
    g.save(); // the wide stroke must not leak into what is drawn next (the editor grid)
    g.lineCap='round';g.lineJoin='round';
    g.strokeStyle='#00000022';g.lineWidth=path.width*t+6;trace();g.stroke();
    g.strokeStyle=pattern;g.lineWidth=path.width*t;trace();g.stroke();
    g.restore();
  }
}
