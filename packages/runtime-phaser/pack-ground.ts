/** Draws the painted materials and curved paths of a map. Plain Canvas 2D, so
 * the Studio and the player share exactly the same result. */
import {materialTile,neighbourMask,underlay} from '../core/tileset-pack.ts';
import type {Project,Scene} from '../core/model.ts';
import {outlines,nestingOrder,freeEnds,curveSamples} from '../core/organic-border.ts';
/** One full tile of a material as a repeatable canvas, kept per source image. */
const swatches=new WeakMap<object,Map<string,HTMLCanvasElement>>();
function swatch(img:CanvasImageSource,columns:number,size:number,index:number,t:number){
  let byKey=swatches.get(img as object);if(!byKey)swatches.set(img as object,byKey=new Map());
  let tile=byKey.get(index+':'+t);
  if(!tile){tile=document.createElement('canvas');tile.width=tile.height=t;const c=tile.getContext('2d')!;c.imageSmoothingEnabled=false;
    c.drawImage(img,(index%columns)*size,Math.floor(index/columns)*size,size,size,0,0,t,t);byKey.set(index+':'+t,tile);}
  return tile;
}
type Loops=ReturnType<typeof outlines>;
/** Traces closed outlines as smooth curves through the middle of each segment. */
function traceLoops(g:CanvasRenderingContext2D,loops:Loops,t:number){
  g.beginPath();
  for(const loop of loops){
    const mid=(i:number)=>{const a=loop[i%loop.length],b=loop[(i+1)%loop.length];return [(a[0]+b[0])/2*t,(a[1]+b[1])/2*t] as const;};
    g.moveTo(...mid(0));
    for(let i=1;i<=loop.length;i++){const c=loop[i%loop.length];g.quadraticCurveTo(c[0]*t,c[1]*t,...mid(i));}
    g.closePath();
  }
}
/** The curved paths of each map, composed once until they change. */
const pathLayers=new Map<string,{key:string;layer:HTMLCanvasElement}>();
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
      g.save();
      traceLoops(g,outlines(s.width,s.height,(x,y)=>shape.has(grid[y*s.width+x]),border.smooth),t);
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
  const shaped=new Set<string>();
  over.map((ref,i)=>({ref,i,found:ref?matOf(ref):undefined})).filter(c=>c.found)
    .sort((a,b)=>a.found!.material.priority-b.found!.material.priority)
    .forEach(({ref,i})=>{
      const border=s.borders?.[ref];
      if(!border){const x=i%s.width,y=Math.floor(i/s.width);paintMaterial(ref,neighbourMask(over,s.width,s.height,x,y),x*t,y*t);return;}
      // Organic: the whole material is one curved shape, drawn the first time it shows up.
      if(shaped.has(ref))return;shaped.add(ref);
      const fill=patternOf(ref);if(!fill)return;
      g.save();traceLoops(g,outlines(s.width,s.height,(x,y)=>over[y*s.width+x]===ref,border.smooth,3),t);
      g.lineJoin='round';g.strokeStyle='#00000022';g.lineWidth=t*.08;g.stroke();g.fillStyle=fill;g.fill();g.restore();
    });
  // Spline paths share one layer: they join where they meet and fade where they end.
  const paths=(hidden.includes('caminhos')?[]:s.paths??[]).flatMap(path=>{
    const found=matOf(path.material),image=found?.pack.images.find(im=>im.id===found.material.image),img=image&&imageOf(image.src);
    return found&&image&&img?[{path,found,image,img}]:[];
  });
  if(!paths.length)return;
  const w=s.width*t,h=s.height*t,scale=Math.min(1,4096/w,4096/h);
  const onPaint=(material:string,p:{x:number;y:number})=>{const i=Math.floor(p.y)*s.width+Math.floor(p.x);return s.overlays?.[i]===material||grid[i]===material;};
  const key=JSON.stringify([w,h,paths.map(p=>p.path),paths.map(p=>[p.image.src.length,materialTile(p.found.material,255,now)]),paths.map(p=>[p.path.points[0],p.path.points[p.path.points.length-1]].map(e=>onPaint(p.path.material,e)))]);
  let cached=pathLayers.get(s.id);
  if(cached?.key!==key){
    const canvas=()=>{const c=document.createElement('canvas');c.width=Math.ceil(w*scale);c.height=Math.ceil(h*scale);
      const x=c.getContext('2d')!;x.setTransform(scale,0,0,scale,0,0);x.imageSmoothingEnabled=false;x.lineJoin='round';return {c,x};};
    const trace=(c:CanvasRenderingContext2D,points:{x:number;y:number}[])=>{
      const pts=points.map(p=>({x:p.x*t,y:p.y*t}));c.beginPath();c.moveTo(pts[0].x,pts[0].y);
      for(let i=0;i<pts.length-1;i++){
        const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(pts.length-1,i+2)];
        c.bezierCurveTo(p1.x+(p2.x-p0.x)/6,p1.y+(p2.y-p0.y)/6,p2.x-(p3.x-p1.x)/6,p2.y-(p3.y-p1.y)/6,p2.x,p2.y);
      }
    };
    const free=new Set(freeEnds(paths.map(p=>p.path)).filter(end=>
      !paths.some(p=>(p.path.points[0]===end||p.path.points[p.path.points.length-1]===end)&&onPaint(p.path.material,end))));
    const joints=(path:(typeof paths)[number]['path'])=>[path.points[0],path.points[path.points.length-1]].filter(e=>!free.has(e));
    const dot=(c:CanvasRenderingContext2D,p:{x:number;y:number},r:number)=>{c.beginPath();c.arc(p.x*t,p.y*t,r,0,Math.PI*2);c.fill();};
    // Every rim first, every fill after: no path is ever drawn over another one's rim.
    const rim=canvas(),layer=canvas();
    for(const {path} of paths){rim.x.strokeStyle='#000';rim.x.lineWidth=path.width*t+6;trace(rim.x,path.points);rim.x.stroke();for(const e of joints(path))dot(rim.x,e,path.width*t/2+3);}
    layer.x.globalAlpha=.13;layer.x.drawImage(rim.c,0,0,w,h);layer.x.globalAlpha=1;
    for(const {path,found,image,img} of paths){
      const fill=layer.x.createPattern(swatch(img,image.columns,found.pack.tileSize,materialTile(found.material,255,now),t),'repeat');if(!fill)continue;
      layer.x.strokeStyle=fill;layer.x.lineWidth=path.width*t;trace(layer.x,path.points);layer.x.stroke();
      layer.x.fillStyle=fill;for(const e of joints(path))dot(layer.x,e,path.width*t/2);
    }
    layer.x.globalCompositeOperation='destination-out';
    // A short fade along the path's own direction: the tip softens, the sides stay sharp.
    for(const {path} of paths){
      const samples=curveSamples(path.points);
      for(const [end,near] of [[path.points[0],samples[1]],[path.points[path.points.length-1],samples[samples.length-2]]] as const){
        if(!free.has(end))continue;
        const length=t*.7,half=path.width*t/2+4;
        layer.x.save();layer.x.translate(end.x*t,end.y*t);layer.x.rotate(Math.atan2(end.y-near[1],end.x-near[0]));
        const fade=layer.x.createLinearGradient(0,0,-length,0);fade.addColorStop(0,'#000');fade.addColorStop(1,'#0000');
        layer.x.fillStyle=fade;layer.x.fillRect(-length,-half,length+8,half*2);layer.x.restore();
      }
    }
    pathLayers.set(s.id,cached={key,layer:layer.c});
  }
  g.drawImage(cached.layer,0,0,w,h);
}
