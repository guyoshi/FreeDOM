/** Shared 2D drawing for the world editor and the game test: layers, stamps, characters, light. */
import {parseRef} from '../core/tileset.ts';
import {collisionOf} from '../core/collision.ts';
import type {Project,Point,Scene} from '../core/model.ts';
import {clipFor} from '../core/characters.ts';
import type {Character} from '../core/characters.ts';
import type {Tileset} from '../core/tileset.ts';
import {materialTile,propFrame,neighbourMask,underlay} from '../core/tileset-pack.ts';
const tileColors:Record<string,string>={water:'#4fb0e0',sand:'#ecd59a',grass:'#8fd16f',path:'#d9b46b',tree:'#3f9a55',stone:'#9a97ad'};
const objectColors=['#ff8a7a','#ffc94d','#b9a2ff','#7ee0ff','#c98f55','#f48fd0'];
export const tileColor=(tile:string)=>tileColors[tile]??'#77748c';
const images=new Map<string,HTMLImageElement>();
let redraw=()=>{};
export const onImageLoad=(fn:()=>void)=>{redraw=fn;};
export function imageOf(set:{image:string}){
  let img=images.get(set.image);
  if(!img){img=new Image();img.onload=()=>redraw();img.src=set.image;images.set(set.image,img);}
  return img;
}
export function drawTile(g:CanvasRenderingContext2D,set:Tileset,index:number,x:number,y:number,size:number){
  const img=imageOf(set);if(!img.complete||!img.naturalWidth)return;
  const s=set.tileSize;g.drawImage(img,(index%set.columns)*s,Math.floor(index/set.columns)*s,s,s,x,y,size,size);
}
/** First idle frame of a model, with its feet at (x, y). False while the image is still loading. */
export function drawCharacter(g:CanvasRenderingContext2D,model:Character,x:number,y:number):boolean{
  const sprite=model.sprite,found=sprite&&clipFor(sprite,'idle','down');if(!sprite||!found)return false;
  const img=imageOf(sprite),f=sprite.frames[found.clip.frames[0]];if(!img.complete||!img.naturalWidth)return false;
  const w=f.w*model.scale,h=f.h*model.scale;
  g.drawImage(img,f.x,f.y,f.w,f.h,x-w*sprite.anchor.x,y-h*sprite.anchor.y,w,h);return true;
}
export type Actor={id:string;name:string;x:number;y:number;progress?:number;label?:string};
export type DrawOptions={actors?:Actor[];collision?:boolean;occluders?:boolean;regions?:boolean;links?:boolean;selected?:string;cooling?:Record<string,number>;grid?:boolean;lights?:boolean;ambient?:string};
export function drawScene(canvas:HTMLCanvasElement,project:Project,scene:Scene,options:DrawOptions={}){
  const s=scene,t=s.tileSize;
  const scale=Math.min(1,2048/(s.width*t),2048/(s.height*t)),w=Math.max(1,Math.ceil(s.width*t*scale)),height=Math.max(1,Math.ceil(s.height*t*scale));
  if(canvas.width!==w)canvas.width=w;if(canvas.height!==height)canvas.height=height;
  const g=canvas.getContext('2d')!;g.setTransform(w/(s.width*t),0,0,height/(s.height*t),0,0);g.imageSmoothingEnabled=false;g.textAlign='center';g.textBaseline='middle';g.lineWidth=1;
  const sets=new Map((project.tilesets??[]).map(x=>[x.id,x]));
  const over:(()=>void)[]=[];
  const layer=(refs:string[]|undefined,forceOver:boolean)=>refs?.forEach((ref,i)=>{
    if(!ref)return;
    const x=(i%s.width)*t,y=Math.floor(i/s.width)*t,r=parseRef(ref),set=r&&sets.get(r.tileset);
    const paint=()=>{if(set&&r)drawTile(g,set,r.index,x,y,t);else{g.fillStyle=tileColor(ref);g.fillRect(x,y,t,t);}};
    if(forceOver||(set&&r&&set.tiles[String(r.index)]?.over))over.push(paint);else paint();
  });
  g.clearRect(0,0,s.width*t,s.height*t);
  layer(s.tiles,false);
  // Pack materials: priority order, variant from the eight neighbours, animated by time.
  const packs=new Map((project.packs??[]).map(p=>[p.id,p]));
  const matOf=(ref:string)=>{const [pid,mid]=ref.split(':');const pack=packs.get(pid);const material=pack?.materials.find(m=>m.id===mid);return pack&&material?{pack,material}:undefined;};
  const cells=(s.materials??[]).map((ref,i)=>({ref,i,found:ref?matOf(ref):undefined})).filter(c=>c.found)
    .sort((a,b)=>a.found!.material.priority-b.found!.material.priority);
  // Transparent edges reveal the neighbour that touches each corner.
  const grid=s.materials??[];
  const ground=(ref:string)=>{const found=matOf(ref);return found?.material.on?found.pack.id+':'+found.material.on:ref;};
  // Water keeps its shore; solid ground continues under anything drawn over it.
  const joins=(other:string,own:string)=>{const a=matOf(own)?.material,b=matOf(other)?.material;return !!a&&!!b&&!a.on&&!a.blocked&&!b.blocked&&b.priority>a.priority;};
  const paintMaterial=(ref:string,mask:number,px:number,py:number)=>{
    const found=matOf(ref),image=found?.pack.images.find(im=>im.id===found.material.image);
    if(found&&image)drawTile(g,{image:image.src,columns:image.columns,tileSize:found.pack.tileSize} as Tileset,materialTile(found.material,mask,performance.now()),px,py,t);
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
  // Spline paths: texture clipped by a smooth curve over the terrain.
  for(const path of s.paths??[]){
    const found=matOf(path.material);if(!found)continue;
    const image=found.pack.images.find(im=>im.id===found.material.image);if(!image)continue;
    const img=imageOf({image:image.src});if(!img.complete||!img.naturalWidth)continue;
    const ts=found.pack.tileSize,idx=materialTile(found.material,255,performance.now());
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
  {
    const order=s.layerOrder??['terreno','detalhes','objetos','acima'];
    for(const id of order){
      if((s.hiddenLayers??[]).includes(id))continue;
      if(id==='detalhes')layer(s.details,false);
      else if(id==='acima')layer(s.above,true);
      else {const custom=(s.customLayers??[]).find(l=>l.id===id);if(custom)layer(custom.tiles,order.indexOf(id)>order.indexOf('objetos'));}
    }
  }
  if(options.grid){g.strokeStyle='#211d3a2e';for(let x=0;x<=s.width;x++){g.beginPath();g.moveTo(x*t,0);g.lineTo(x*t,s.height*t);g.stroke();}for(let y=0;y<=s.height;y++){g.beginPath();g.moveTo(0,y*t);g.lineTo(s.width*t,y*t);g.stroke();}}
  const label=(text:string,cx:number,cy:number)=>{g.font=`700 ${Math.max(9,t*.28)}px Nunito,system-ui`;g.lineWidth=3;g.strokeStyle='#211d3a';g.fillStyle='#fff';g.strokeText(text,cx,cy);g.fillText(text,cx,cy);g.lineWidth=1;};
  const actors:Actor[]=options.actors??s.entities;
  // Everything standing on the ground is drawn back to front by the y of its feet.
  const standing:{y:number;draw():void}[]=[];
  const types=[...new Set((s.objects??[]).map(o=>o.type))].sort();
  for(const o of s.objects??[])standing.push({y:(o.y+.8)*t,draw(){
    g.globalAlpha=options.cooling?.[o.id]?.5:1;
    g.fillStyle=objectColors[types.indexOf(o.type)%objectColors.length];g.strokeStyle='#211d3a';g.lineWidth=2;
    g.beginPath();g.roundRect(o.x*t+t*.18,o.y*t+t*.18,t*.64,t*.64,6);g.fill();g.stroke();g.lineWidth=1;g.globalAlpha=1;
  }});
  for(const p of s.props??[]){
    const set=sets.get(p.tileset);if(!set)continue;
    const line=(p.y+p.base)*t;
    standing.push({y:line,draw(){
      // Fade a stamp while a character is hidden behind it.
      const hiding=actors.some(a=>a.x+.5>p.x&&a.x+.5<p.x+p.w&&(a.y+.8)*t<line&&a.y+.5>p.y);
      g.globalAlpha=hiding?.55:1;
      for(let dy=0;dy<p.h;dy++)for(let dx=0;dx<p.w;dx++)drawTile(g,set,p.index+dy*set.columns+dx,(p.x+dx)*t,(p.y+dy)*t,t);
      g.globalAlpha=1;
    }});
  }
  for(const p of s.packProps??[]){
    const pack=packs.get(p.pack),def=pack?.props.find(d=>d.id===p.prop),image=pack?.images.find(im=>im.id===def?.image);
    if(!pack||!def||!image)continue;
    const line=(p.y+1)*t,drawProp=()=>{
      const img=imageOf({image:image.src});if(!img.complete||!img.naturalWidth)return;
      const frame=propFrame(def,performance.now()),ts=pack.tileSize;
      g.drawImage(img,(def.x+frame*def.w)*ts,def.y*ts,def.w*ts,def.h*ts,(p.x-Math.floor(def.w/2))*t,(p.y-def.h+1)*t,def.w*t,def.h*t);
    };
    if(def.over)over.push(drawProp);else standing.push({y:line,draw:drawProp});
  }
  for(const e of actors)standing.push({y:(e.y+.8)*t,draw(){
    const cx=(e.x+.5)*t,cy=(e.y+.45)*t;
    g.fillStyle='#211d3a55';g.beginPath();g.ellipse(cx,(e.y+.82)*t,t*.28,t*.1,0,0,Math.PI*2);g.fill();
    // Walking characters carry no model id, so it is looked up on the maps.
    const modelId=[s,project.scene,...project.maps??[]].flatMap(m=>m.entities).find(x=>x.id===e.id)?.model;
    const model=project.characters?.find(c=>c.id===modelId);
    if(model&&drawCharacter(g,model,cx,(e.y+.84)*t)){
      if(e.id===options.selected){g.strokeStyle='#ffc94d';g.lineWidth=3;g.beginPath();g.ellipse(cx,(e.y+.82)*t,t*.4,t*.16,0,0,Math.PI*2);g.stroke();g.lineWidth=1;}
      return;
    }
    g.beginPath();g.arc(cx,cy,t*.3,0,Math.PI*2);g.fillStyle='#ffd9b0';g.fill();
    g.lineWidth=e.id===options.selected?4:2;g.strokeStyle=e.id===options.selected?'#ffc94d':'#211d3a';g.stroke();g.lineWidth=1;
  }});
  standing.sort((a,b)=>a.y-b.y).forEach(x=>x.draw());
  over.forEach(f=>f());
  const ambient=options.ambient??(options.lights?s.light?.ambient:undefined);
  if(ambient&&ambient.toLowerCase()!=='#ffffff'){
    const shade=lightMap(s,ambient);
    g.globalCompositeOperation='multiply';g.drawImage(shade,0,0,s.width*t,s.height*t);g.globalCompositeOperation='source-over';
  }
  for(const e of actors){
    label(e.name,(e.x+.5)*t,(e.y+1.05)*t);
    if(e.label){label(e.label,(e.x+.5)*t,(e.y-.3)*t);if(e.progress){g.fillStyle='#211d3a';g.fillRect((e.x+.1)*t,(e.y-.1)*t,t*.8,5);g.fillStyle='#4fd67a';g.fillRect((e.x+.1)*t,(e.y-.1)*t,t*.8*e.progress,5);}}
  }
  if(options.collision){
    const c=collisionOf(project,s);g.fillStyle='#e0304f88';
    for(let y=0;y<s.height;y++)for(let x=0;x<s.width;x++){
      const m=c.mask(x,y),edge=c.edges(x,y);
      for(let b=0;m&&b<16;b++)if(m&(1<<b))g.fillRect(x*t+(b%4)*t/4,y*t+Math.floor(b/4)*t/4,t/4,t/4);
      if(edge){g.fillStyle='#e0304f';if(edge&1)g.fillRect(x*t,y*t,t,4);if(edge&2)g.fillRect((x+1)*t-4,y*t,4,t);if(edge&4)g.fillRect(x*t,(y+1)*t-4,t,4);if(edge&8)g.fillRect(x*t,y*t,4,t);g.fillStyle='#e0304f88';}
    }
  }
  if(options.occluders){g.fillStyle='#7748b766';for(const p of s.occluders??s.tiles.flatMap((tile,i)=>tile==='tree'?[{x:i%s.width,y:Math.floor(i/s.width)}]:[]))g.fillRect(p.x*t,p.y*t,t,t);}
  if(options.regions)for(const r of s.regions??[]){
    g.fillStyle='#ffc94d33';g.fillRect(r.x*t,r.y*t,r.width*t,r.height*t);
    g.strokeStyle='#ffc94d';g.lineWidth=3;g.setLineDash([8,6]);g.strokeRect(r.x*t+1,r.y*t+1,r.width*t-2,r.height*t-2);g.setLineDash([]);
    label(r.id,(r.x+r.width/2)*t,(r.y+.25)*t);
  }
  if(options.links)for(const l of s.links??[]){
    g.strokeStyle='#7ee0ff';g.lineWidth=3;g.strokeRect(l.x*t+3,l.y*t+3,t-6,t-6);label('→ '+l.toScene,(l.x+.5)*t,(l.y+.5)*t);
  }
  g.lineWidth=1;
}
/** Ambient colour plus point lights, multiplied over the scene by both renderers. */
export function lightMap(s:Scene,ambient:string){
  const t=s.tileSize,shade=document.createElement('canvas');const scale=Math.min(1,2048/(s.width*t),2048/(s.height*t));shade.width=Math.ceil(s.width*t*scale);shade.height=Math.ceil(s.height*t*scale);
  const c=shade.getContext('2d')!;c.setTransform(shade.width/(s.width*t),0,0,shade.height/(s.height*t),0,0);c.fillStyle=ambient;c.fillRect(0,0,s.width*t,s.height*t);c.globalCompositeOperation='lighter';
  for(const l of s.light?.points??[]){
    const x=(l.x+.5)*t,y=(l.y+.5)*t,glow=c.createRadialGradient(x,y,0,x,y,l.radius*t);
    glow.addColorStop(0,l.color);glow.addColorStop(1,'#000000');c.fillStyle=glow;c.fillRect(x-l.radius*t,y-l.radius*t,l.radius*2*t,l.radius*2*t);
  }
  return shade;
}
export function cellAt(canvas:HTMLCanvasElement,event:{clientX:number;clientY:number},scene:Scene):Point&{sx:number;sy:number}{
  const box=canvas.getBoundingClientRect();
  const clamp=(v:number,max:number)=>Math.max(0,Math.min(max-1e-6,v));
  const fx=clamp((event.clientX-box.left)/box.width*scene.width,scene.width),fy=clamp((event.clientY-box.top)/box.height*scene.height,scene.height);
  return {x:Math.floor(fx),y:Math.floor(fy),sx:Math.floor((fx%1)*4),sy:Math.floor((fy%1)*4)};
}
