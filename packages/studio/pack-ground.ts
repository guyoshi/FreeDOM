/** Draws the painted materials and curved paths of a map. Plain Canvas 2D, so
 * the Studio and the player share exactly the same result. */
import {materialTile,neighbourMask,underlay} from '../core/tileset-pack.ts';
import type {Project,Scene} from '../core/model.ts';
export function drawGround(g:CanvasRenderingContext2D,project:Project,s:Scene,imageOf:(src:string)=>CanvasImageSource|undefined,now:number,hidden:readonly string[]=[]){
  const t=s.tileSize;
  const drawTile=(src:string,columns:number,size:number,index:number,x:number,y:number,mirror=true)=>{
    const img=imageOf(src);if(!img)return;
    // Mirror alternate tiles so the texture pattern never seams or repeats in a grid.
    const fx=false,fy=false;
    if(!fx&&!fy){g.drawImage(img,(index%columns)*size,Math.floor(index/columns)*size,size,size,x,y,t,t);return;}
    g.save();g.translate(x+(fx?t:0),y+(fy?t:0));g.scale(fx?-1:1,fy?-1:1);
    g.drawImage(img,(index%columns)*size,Math.floor(index/columns)*size,size,size,0,0,t,t);g.restore();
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
    if(found&&image)drawTile(image.src,image.columns,found.pack.tileSize,materialTile(found.material,mask,now),px,py,mask===255);
  };
  for(const {ref,i} of cells){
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
    g.lineCap='round';g.lineJoin='round';
    g.strokeStyle='#00000022';g.lineWidth=path.width*t+6;trace();g.stroke();
    g.strokeStyle=pattern;g.lineWidth=path.width*t;trace();g.stroke();
  }
}
