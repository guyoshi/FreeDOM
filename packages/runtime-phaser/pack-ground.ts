/** Draws the painted materials and curved paths of a map. Plain Canvas 2D, so
 * the Studio and the player share exactly the same result. */
import {materialTile,neighbourMask,underlay} from '../core/tileset-pack.ts';
import type {Project,Scene} from '../core/model.ts';
import {outlines,nestingOrder,freeEnds,curveSamples,terrainBlendAlpha,TERRAIN_BLEND_REACH} from '../core/organic-border.ts';
import {waterGlint,waterCaustic} from '../core/noise.ts';
import {causticsStrength,seaRulesOf,seaLookNow} from '../core/sea.ts';
import {isSandRef,waterDistances,wetSandAlpha,wetSandStrength,tideNow,tidePeriodMs} from '../core/wet-sand.ts';
import {groundLookNow} from '../core/ground.ts';
/** One full tile of a material as a repeatable canvas, kept per source image. */
const swatches=new Map<object,Map<string,HTMLCanvasElement>>();
function swatch(img:CanvasImageSource,columns:number,size:number,index:number,t:number,span=1){
  let byKey=swatches.get(img as object);if(!byKey)swatches.set(img as object,byKey=new Map());
  const key=index+':'+t+':'+span;let tile=byKey.get(key);
  if(!tile){tile=document.createElement('canvas');tile.width=tile.height=t*span;const c=tile.getContext('2d')!;c.imageSmoothingEnabled=false;
    c.drawImage(img,(index%columns)*size,Math.floor(index/columns)*size,size*span,size*span,0,0,t*span,t*span);byKey.set(key,tile);}
  return tile;
}
type Loops=ReturnType<typeof outlines>;
/** Traces closed outlines as smooth curves through the middle of each segment. */
function traceLoops(g:CanvasRenderingContext2D,loops:Loops,t:number){
  g.beginPath();
  for(const loop of loops){
    const mid=(i:number)=>{const a=loop[i%loop.length],b=loop[(i+1)%loop.length];return [(a[0]+b[0])/2*t,(a[1]+b[1])/2*t] as const;};
    g.moveTo(...mid(0));
    for(let i=1;i<=loop.length;i++){const c=loop[i%loop.length];
      if(c[2]){g.lineTo(c[0]*t,c[1]*t);g.lineTo(...mid(i));}else g.quadraticCurveTo(c[0]*t,c[1]*t,...mid(i));}
    g.closePath();
  }
}
/** Strokes the current outline wider and wider, each stroke only adding what the
 *  previous wider ones have not covered yet, so the accumulated weight at distance
 *  d from the outline lands on `target(d)`. The caller sets style and composite:
 *  painting a texture outwards, or erasing inwards with destination-out. */
function rimStrokes(g:CanvasRenderingContext2D,reach:number,steps:number,target:(d:number)=>number){
  g.lineJoin='round';
  let covered=0;
  for(let k=steps;k>=1;k--){
    const d=reach*k/steps,want=Math.max(0,Math.min(1,target(d)));
    const alpha=Math.max(0,Math.min(1,(want-covered)/(1-covered)));
    if(alpha>.002){g.globalAlpha=alpha;g.lineWidth=d*2;g.stroke();}
    covered=Math.max(covered,want);
  }
  g.globalAlpha=1;
}
/** Soft rim of a curved shape: its own texture fading out past the outline.
 *  The short rim (0.66 cell) is for the shore and for overlays like paths, where
 *  the edge has to stay readable; inner terrains use the long centred blend.
 *  Swamp soils ask for a wider blend (material.blend, Fase E): callers scale
 *  reach and steps, same shape of curve. */
function feather(g:CanvasRenderingContext2D,fill:CanvasPattern,t:number,reachCells=.66,target?:(d:number)=>number,steps=9){
  g.strokeStyle=fill;
  rimStrokes(g,reachCells*t,steps,target??(d=>.95*Math.pow(1-d/(reachCells*t),1.5)));
}
/** Even number in 0..1 from a cell and a salt: keeps stones and cracks the same on every repaint. */
const cellHash=(x:number,y:number,n:number)=>{const v=Math.sin(x*127.1+y*311.7+n*74.7)*43758.5453;return v-Math.floor(v);};
/** The curved paths of each map, composed once until they change. */
const pathLayers=new Map<string,{key:string;layer:HTMLCanvasElement}>();
/** Canvases reused every frame for the water layers. */
const scratch:HTMLCanvasElement[]=[];
/* `k` é o LOD do pedaço: o scratch nasce no tamanho em que vai aparecer,
   e quem pinta continua falando em pixels do mapa (a transformada traduz). */
function scratchCanvas(index:number,width:number,height:number,k=1){
  const c=scratch[index]??=document.createElement('canvas');
  const w=Math.max(1,Math.ceil(width*k)),h=Math.max(1,Math.ceil(height*k));
  if(c.width!==w)c.width=w;if(c.height!==h)c.height=h;
  const x=c.getContext('2d')!;x.setTransform(k,0,0,k,0,0);x.globalCompositeOperation='source-over';x.clearRect(0,0,width,height);x.imageSmoothingEnabled=false;
  return {c,x};
}
/** Bytes auxiliares do chão fora dos pedaços: scratch, camadas de caminho,
 *  swatches e grão. CPU apenas — nenhum deles vira textura própria na tela;
 *  quem sobe para a GPU é o pedaço já pintado. Entra no orçamento unificado
 *  de ground-cache.ts, que antes não contava nada disto. */
export function groundAuxBytes(){
  let bytes=grain?grain.width*grain.height*4:0;
  for(const c of scratch)if(c)bytes+=c.width*c.height*4;
  for(const {layer} of pathLayers.values())bytes+=layer.width*layer.height*4;
  for(const byKey of swatches.values())for(const tile of byKey.values())bytes+=tile.width*tile.height*4;
  return bytes;
}
/** Troca de mapa: o auxiliar do mapa anterior não fica guardado. Scratch
 *  encolhe, camada de caminho do mapa sai, swatches refazem (baratos). */
export function forgetGroundAux(mapId?:string){
  for(const c of scratch)if(c){c.width=0;c.height=0;}
  for(const key of [...pathLayers.keys()])if(!mapId||key===mapId||key.startsWith(mapId+'#'))pathLayers.delete(key);
  swatches.clear();
}
const isSand=isSandRef;
let grain:HTMLCanvasElement|undefined;
/** Speckles of uneven strength, always the same ones. */
function sandGrain(){
  if(grain)return grain;
  grain=document.createElement('canvas');grain.width=grain.height=96;
  const x=grain.getContext('2d')!;let seed=7;const next=()=>(seed=(seed*48271)%2147483647)/2147483647;
  for(let py=0;py<96;py+=3)for(let px=0;px<96;px+=3){x.fillStyle='rgba(0,0,0,'+(.2+.65*next()).toFixed(2)+')';x.fillRect(px,py,3,3);}
  return grain;
}
/** Thins what was drawn on `c` where the ground is sand, easing in over about a cell. */
function mixIntoSand(c:CanvasRenderingContext2D,ground:readonly string[],width:number,height:number,t:number,k=1){
  const mask=scratchCanvas(4,width,height),pixels=mask.x.createImageData(width,height);
  ground.forEach((ref,i)=>{if(isSand(ref))pixels.data[i*4+3]=255;});mask.x.putImageData(pixels,0,0);
  const fade=scratchCanvas(5,width*t,height*t,k),x=fade.x;
  x.imageSmoothingEnabled=true;x.drawImage(mask.c,0,0,width*t,height*t);
  x.globalCompositeOperation='source-in';x.fillStyle=x.createPattern(sandGrain(),'repeat')!;x.fillRect(0,0,width*t,height*t);
  c.save();c.globalCompositeOperation='destination-out';c.drawImage(fade.c,0,0,width*t,height*t);c.restore();
}
/** For every cell, how many steps it is from dry ground (0 on land), up to DEEP. */
export const DEEP=9;
export function seaDepth(grid:ArrayLike<string>,width:number,height:number,water:(ref:string)=>boolean):Uint8Array{
  const out=new Uint8Array(width*height).fill(DEEP),queue:number[]=[];
  for(let i=0;i<out.length;i++)if(grid[i]&&!water(grid[i])){out[i]=0;queue.push(i);}
  for(let n=0;n<queue.length;n++){
    const i=queue[n],x=i%width,y=(i-x)/width,next=out[i]+1;if(next>=DEEP)continue;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      const nx=x+dx,ny=y+dy,j=ny*width+nx;
      if(nx>=0&&ny>=0&&nx<width&&ny<height&&out[j]>next){out[j]=next;queue.push(j);}
    }
  }
  return out;
}
/** Red, green, blue and strength over the sea, by distance from the beach: light and clear, then darker. */
const SHADES=[[150,228,214,150],[150,228,214,150],[116,210,212,112],[86,185,208,66],[60,150,195,24],[30,100,160,0],[18,70,130,30],[14,56,112,62],[12,48,100,88],[10,42,92,104]] as const;
export function drawGround(g:CanvasRenderingContext2D,project:Project,s:Scene,imageOf:(src:string)=>CanvasImageSource|undefined,now:number,hidden:readonly string[]=[],/** Facts about the whole map, when only a piece of it is being drawn. */ whole?:{organic:boolean;order:string[];depth?:ArrayLike<number>;/** Where the piece begins on the map. */ left?:number;top?:number;/** A piece painted in two layers instead of one: only the moving water, or only what does not move (the land on top of it). */ part?:'land'|'water';/** Masks kept by a piece that paints its water again and again: they never change. */ masks?:{depth?:HTMLCanvasElement;river?:HTMLCanvasElement};/** LOD do pedaço: 1, 1/2, 1/4 ou 1/8. O contexto já vem escalado; scratch e caminho nascem nesse tamanho. */ scale?:number}){
  const t=s.tileSize,k=whole?.scale??1;
  /** `land` leaves the water out and `water` leaves the land out: the two together are the
   *  same picture as one, but only the water has to be painted again when it moves. */
  const part=whole?.part;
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
  // Cells painted with the curve brush; everything else stays on the grid.
  const curveMap=(layer:'overlay'|undefined)=>{
    const map=new Map((s.curves??[]).filter(q=>q.layer===layer).map(q=>[q.x+','+q.y,q.smooth]));
    return {size:map.size,at:(x:number,y:number)=>map.get(x+','+y)??0};
  };
  const curved=curveMap(undefined);
  const waterOf=(ref:string)=>{const m=matOf(ref)?.material;return !m?.blocked?undefined:m.fresh?'river' as const:'sea' as const;};
  const isWater=(ref:string)=>!!waterOf(ref);
  // Maps with water or curves are drawn as shapes; the rest keeps the pack's autotile.
  const organic=whole?whole.organic:curved.size>0||cells.some(c=>isWater(c.ref));
  const patternOf=(ref:string,into=g)=>{
    const found=matOf(ref),image=found?.pack.images.find(im=>im.id===found.material.image),img=image&&imageOf(image.src);
    if(!found||!image||!img)return;
    const spread=found.material.spread;
    if(!spread)return into.createPattern(swatch(img,image.columns,found.pack.tileSize,materialTile(found.material,255,now),t),'repeat')??undefined;
    // Pieces of a big map start anywhere: the texture keeps counting from the corner of the whole map.
    const pattern=into.createPattern(swatch(img,image.columns,found.pack.tileSize,spread.index,t,spread.size),'repeat')??undefined;
    pattern?.setTransform(new DOMMatrix().translate(-((whole?.left??0)%spread.size)*t,-((whole?.top??0)%spread.size)*t));
    return pattern;
  };
  if(organic){
    const W=s.width,H=s.height,w=W*t,h=H*t;
    const sea=cells.find(c=>waterOf(c.ref)==='sea')?.ref,river=cells.find(c=>waterOf(c.ref)==='river')?.ref;
    const land=[...new Set(cells.map(c=>c.ref).filter(ref=>!isWater(ref)))];
    const order=whole?.order??nestingOrder(grid,W,H,land,isWater);
    const kindAt=(x:number,y:number)=>x>=0&&y>=0&&x<W&&y<H?waterOf(grid[y*W+x]):undefined;
    const nearest=(x:number,y:number,kind:'sea'|'river',radius:number)=>{
      let best=Infinity;
      for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++)if(kindAt(x+dx,y+dy)===kind)best=Math.min(best,Math.hypot(dx,dy));
      return best;
    };
    /** A mask of the crop (one pixel per cell), kept by the piece when it keeps one: the water
     *  is painted again on every beat, and these masks never change. */
    const masks=(name:'depth'|'river',build:(c:CanvasRenderingContext2D)=>void)=>{
      const kept=whole?.masks;
      if(!kept){const shared=scratchCanvas(name==='depth'?6:0,W,H);build(shared.x);return shared.c;}
      let made=kept[name];
      if(!made){made=document.createElement('canvas');made.width=W;made.height=H;build(made.getContext('2d')!);kept[name]=made;}
      return made;
    };
    // Water first, also under the land next to it, where a curve may pull back.
    const base=sea??river;
    if(part!=='land')cells.forEach(({ref,i})=>{
      const x=i%W,y=Math.floor(i/W);
      if(isWater(ref))paintMaterial(sea??ref,255,x*t,y*t);
      else if(base&&[-1,0,1].some(dy=>[-1,0,1].some(dx=>kindAt(x+dx,y+dy))))paintMaterial(base,255,x*t,y*t);
    });
    // The sea is clear by the beach and gets darker further out. It is water: it goes with the
    // water layer, under everything that stands.
    const seaR=seaRulesOf(project),caust=causticsStrength(seaR),crystal=seaLookNow().crystal;
    const depthSea=sea?(whole?.depth??seaDepth(grid,W,H,isWater)):undefined;
    if(part!=='land'&&sea&&depthSea){
      const depth=depthSea;
      const mask=masks('depth',c=>{const pixels=c.createImageData(W,H);
        for(let i=0;i<W*H;i++)pixels.data.set(SHADES[depth[i]??DEEP],i*4);c.putImageData(pixels,0,0);});
      const layer=scratchCanvas(7,w,h,k),x=layer.x;
      x.imageSmoothingEnabled=true;x.drawImage(mask,0,0,w,h);
      // Only over the sea's own cells and the shore under the curves, never past the painted map.
      // Exceptionally clear sea (docs/WEATHER.md): the blue veil thins, so the shallow bottom shows more.
      if(crystal>0){g.save();g.globalAlpha=1-.3*crystal;g.drawImage(layer.c,0,0,w,h);g.restore();}else g.drawImage(layer.c,0,0,w,h);
      /* Soft caustics on the shallows only (depth 0-2), sparse and low: small broken patches that drift
         with the water beat. Deeper water keeps its plain blue; land is painted above and hides them. */
      if(caust>0){
        const phase=Math.floor(now/800)%8,ox=whole?.left??0,oy=whole?.top??0;
        g.save();g.fillStyle='#f2feff';
        for(const cell of cells){
          const kind=waterOf(cell.ref);if(!kind)continue;
          const x=cell.i%W,y=Math.floor(cell.i/W);
          const shallow=kind==='sea'?(3-(depth[y*W+x]??9))/3:1;
          if(shallow<=0)continue;
          const c=waterCaustic(x+ox,y+oy,phase);if(!c)continue;
          g.globalAlpha=(.05+.09*crystal)*c*shallow*caust;
          const rx=t*(.13+.1*c),ry=t*(.07+.06*c),cx=(x+.5+Math.sin(c*6+phase)*.12)*t,cy=(y+.5+Math.cos(c*5+phase*.7)*.1)*t;
          g.beginPath();g.ellipse(cx,cy,rx,ry,c*1.5,0,Math.PI*2);g.fill();
        }
        g.restore();
      }
    }
    // River: its own water, fading into the sea over a few cells.
    if(part!=='land'&&sea&&river){
      const mask=masks('river',c=>{
        const pixels=c.createImageData(W,H);
        const strength=(x:number,y:number)=>{
          const kind=kindAt(x,y);
          if(kind==='river')return Math.min(1,.4+.2*nearest(x,y,'sea',3));
          if(kind==='sea'){const d=nearest(x,y,'river',2);return d<=1?.4:d<2.3?.12:0;}
          return nearest(x,y,'river',1)<2?1:0;
        };
        for(let y=0;y<H;y++)for(let x=0;x<W;x++)pixels.data[(y*W+x)*4+3]=Math.round(strength(x,y)*255);
        c.putImageData(pixels,0,0);
      });
      const layer=scratchCanvas(1,w,h,k),fill=patternOf(river,layer.x);
      if(fill){
        layer.x.fillStyle=fill;layer.x.fillRect(0,0,w,h);
        layer.x.globalCompositeOperation='destination-in';layer.x.imageSmoothingEnabled=true;layer.x.drawImage(mask,0,0,w,h);
        g.drawImage(layer.c,0,0,w,h);
      }
    }
    /* Weak noise glints on the water only: sparse light dashes that drift
       with the water beat. Land shapes are painted over this, so nothing
       glints on dry ground. World coordinates keep pieces seamless. */
    if(part!=='land'){
      const phase=Math.floor(now/800)%8,ox=whole?.left??0,oy=whole?.top??0;
      g.save();g.fillStyle='#ffffff';
      for(const cell of cells){
        if(!isWater(cell.ref))continue;
        const x=cell.i%W,y=Math.floor(cell.i/W),glint=waterGlint(x+ox,y+oy,phase);
        if(!glint)continue;
        g.globalAlpha=(.16+.12*crystal)*glint;
        const dash=t*(.3+.35*glint+.15*crystal);
        g.fillRect((x+.5)*t-dash/2,(y+.42+.16*glint)*t,dash,Math.max(2,t*.05));
      }
      g.restore();
    }
    /** Sea foam along the coast, kept away from river water. */
    const foam=(loops:Loops)=>{
      const layer=scratchCanvas(2,w,h,k),x=layer.x;x.lineJoin='round';
      traceLoops(x,loops,t);
      x.strokeStyle='#ffffff59';x.lineWidth=t*.32;x.stroke();x.strokeStyle='#ffffff';x.lineWidth=t*.13;x.stroke();
      x.globalCompositeOperation='destination-out';
      for(const cell of cells)if(waterOf(cell.ref)==='river'){
        const cx=(cell.i%W+.5)*t,cy=(Math.floor(cell.i/W)+.5)*t,fade=x.createRadialGradient(cx,cy,t*.9,cx,cy,t*1.7);
        fade.addColorStop(0,'#000');fade.addColorStop(1,'#0000');x.fillStyle=fade;x.fillRect(cx-t*1.7,cy-t*1.7,t*3.4,t*3.4);
      }
      g.drawImage(layer.c,0,0,w,h);
    };
    if(part!=='water')order.forEach((ref,level)=>{
      // The shape also covers whatever lies further in.
      const shape=new Set(order.slice(level)),fill=patternOf(ref);if(!fill)return;
      const loops=outlines(W,H,(x,y)=>shape.has(grid[y*W+x]),curved.at);
      const soft=matOf(ref)?.material.soft!==false,blend=matOf(ref)?.material.blend??1;
      /* Inner terrain melts into its neighbour over TERRAIN_BLEND_REACH cells on
         EACH side of the outline, centred on the line: the fill is erased back
         from the edge on a scratch layer, then the same texture is feathered
         outwards. The two profiles are chosen so their sum is exactly
         terrainBlendAlpha everywhere — half and half on the border itself, no
         hard full-colour wall just inside it (the old one-sided rim is what made
         the seam between the two grasses read as a line). The outermost shape
         keeps the short rim: it borders the water, where foam marks the shore. */
      if(level>0&&soft){
        const layer=scratchCanvas(11,w,h,k),x=layer.x,own=patternOf(ref,x);if(!own)return;
        x.save();traceLoops(x,loops,t);x.fillStyle=own;x.fill();
        x.globalCompositeOperation='destination-out';x.strokeStyle='#000';
        rimStrokes(x,TERRAIN_BLEND_REACH*blend*t,Math.max(30,Math.round(30*blend)),d=>{const a=terrainBlendAlpha(-d/(t*blend));return a/(1-a);});
        x.restore();
        g.drawImage(layer.c,0,0,w,h);
        g.save();traceLoops(g,loops,t);
        feather(g,fill,t,TERRAIN_BLEND_REACH*blend,d=>terrainBlendAlpha(-d/(t*blend)),Math.max(30,Math.round(30*blend)));
        g.restore();
        return;
      }
      g.save();traceLoops(g,loops,t);if(soft)feather(g,fill,t,.66*blend,undefined,Math.max(9,Math.round(9*blend)));
      if(level===0&&sea&&(!project.settings?.shoreArt||project.settings.shoreArt.foam)){foam(loops);traceLoops(g,loops,t);}
      g.fillStyle=fill;g.fill();g.restore();
    });
    /* Areia molhada: véu marrom translúcido só sobre a areia perto da água,
       forte colado na espuma e desvanecendo em 1–2 células, sem apagar a
       textura. A maré visual (ciclo lento configurável em shoreArt) alarga e
       escurece a faixa na baixa e a encolhe e clareia na alta; margem de rio
       molha mais fraco. Só desenho: nenhuma regra lê isto. */
    const art=project.settings?.shoreArt,strength=wetSandStrength(art);
    if(part!=='water'&&strength>0&&!hidden.includes('terreno')&&(sea||river)&&grid.some(isSand)){
      const dist=waterDistances(grid,W,H,waterOf),tide=tideNow(now,tidePeriodMs(art));
      const mask=scratchCanvas(8,W,H),pixels=mask.x.createImageData(W,H);
      const cover=scratchCanvas(10,W,H),coverPixels=cover.x.createImageData(W,H);
      let any=false;
      for(let i=0;i<W*H;i++){
        const sand=isSand(grid[i]);
        if(sand)coverPixels.data[i*4+3]=255;
        const alpha=wetSandAlpha({sand,sea:dist.sea[i],river:dist.river[i],tide,strength});
        if(alpha>.004){any=true;pixels.data.set([105,76,45,Math.round(alpha*255)],i*4);}
      }
      if(any){
        mask.x.putImageData(pixels,0,0);cover.x.putImageData(coverPixels,0,0);
        const layer=scratchCanvas(9,w,h,k),x=layer.x;
        x.imageSmoothingEnabled=true;x.drawImage(mask.c,0,0,w,h);
        /* Recorta na areia: a suavização da máscara não vaza para a água nem
           para a grama, só amacia a borda dentro da própria areia. */
        x.globalCompositeOperation='destination-in';x.drawImage(cover.c,0,0,w,h);
        g.drawImage(layer.c,0,0,w,h);
      }
    }
    /* Fase E — o chão vivo: terra molhada depois da chuva, pedrinhas e rachaduras de seca.
       Só desenho, e só onde o material pede (wet, pebbles, cracks) e o estado partilhado diz
       que há água ou seca; sem isso o resultado é exatamente o de antes. */
    if(!hidden.includes('terreno')){
      const look=groundLookNow();
      // Chuva: véu escuro e macio sobre o solo e a grama, mais forte onde o material pede, sumindo ao secar.
      if(look.wet>0){
        const mask=scratchCanvas(11,W,H),pixels=mask.x.createImageData(W,H);
        const cover=scratchCanvas(13,W,H),coverPixels=cover.x.createImageData(W,H);
        let any=false;
        for(let i=0;i<W*H;i++){
          const ref=grid[i];if(!ref||isWater(ref))continue;
          const mat=matOf(ref)?.material;if(!mat?.wet)continue;
          coverPixels.data[i*4+3]=255;
          const x=i%W,y=Math.floor(i/W);
          const alpha=Math.min(1,look.wet*mat.wet*(.78+.22*Math.sin(x*1.7+y*2.3+.6)));
          if(alpha>.02){any=true;pixels.data.set([26,33,36,Math.round(alpha*255)],i*4);}
        }
        if(any){
          mask.x.putImageData(pixels,0,0);cover.x.putImageData(coverPixels,0,0);
          const layer=scratchCanvas(12,w,h,k),x=layer.x;
          x.imageSmoothingEnabled=true;x.drawImage(mask.c,0,0,w,h);
          x.globalCompositeOperation='destination-in';x.drawImage(cover.c,0,0,w,h);
          g.drawImage(layer.c,0,0,w,h);
        }
      }
      // Pedrinhas: até três por célula, com sombrinha e brilho, sempre no mesmo lugar do mapa.
      if(cells.some(c=>!isWater(c.ref)&&matOf(c.ref)?.material.pebbles)){
        for(const cell of cells){
          if(isWater(cell.ref))continue;
          const chance=matOf(cell.ref)?.material.pebbles;if(!chance)continue;
          const x=cell.i%W,y=Math.floor(cell.i/W);
          for(let n=0;n<3;n++){
            if(cellHash(x,y,n*3+1)>chance)continue;
            const px=(x+.2+cellHash(x,y,n*3+2)*.6)*t,py=(y+.24+cellHash(x,y,n*3+3)*.52)*t;
            const r=t*(.035+.045*cellHash(x,y,n*3+4));
            g.save();
            g.fillStyle='rgba(18,22,20,.32)';g.beginPath();g.ellipse(px+r*.35,py+r*.55,r*1.2,r*.55,0,0,Math.PI*2);g.fill();
            g.fillStyle=cellHash(x,y,n*3+5)<.5?'#bdb6a5':'#a99f8b';g.beginPath();g.ellipse(px,py,r,r*.78,0,0,Math.PI*2);g.fill();
            g.fillStyle='rgba(255,255,255,.3)';g.beginPath();g.ellipse(px-r*.26,py-r*.3,r*.42,r*.28,0,0,Math.PI*2);g.fill();
            g.restore();
          }
        }
      }
      // Rachaduras de calor: traços curtos e quebrados na terra seca, conforme a força da seca.
      if(look.cracks>0&&cells.some(c=>!isWater(c.ref)&&matOf(c.ref)?.material.cracks)){
        g.save();g.lineCap='round';g.strokeStyle='#2b2218';
        for(const cell of cells){
          if(isWater(cell.ref))continue;
          const chance=matOf(cell.ref)?.material.cracks;if(!chance)continue;
          const x=cell.i%W,y=Math.floor(cell.i/W);
          if(cellHash(x,y,21)>chance*look.cracks)continue;
          const ang=cellHash(x,y,24)*Math.PI,len=t*(.24+.22*cellHash(x,y,25));
          const ox=(x+.3+cellHash(x,y,22)*.4)*t,oy=(y+.3+cellHash(x,y,23)*.4)*t;
          g.globalAlpha=.55*look.cracks;g.lineWidth=Math.max(1,t*.045);
          g.beginPath();g.moveTo(ox-Math.cos(ang)*len*.5,oy-Math.sin(ang)*len*.5);
          g.lineTo(ox+(cellHash(x,y,26)-.5)*t*.14,oy+(cellHash(x,y,27)-.5)*t*.14);
          g.lineTo(ox+Math.cos(ang)*len*.5,oy+Math.sin(ang)*len*.5);
          g.stroke();
        }
        g.restore();
      }
    }
  }
  // The water was everything this layer had to show: the ground over it is another layer.
  if(part==='water')return;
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
  const shaped=new Set<string>(),curvedOver=curveMap('overlay');
  over.map((ref,i)=>({ref,i,found:ref?matOf(ref):undefined})).filter(c=>c.found&&!c.found.material.deck)
    .sort((a,b)=>a.found!.material.priority-b.found!.material.priority)
    .forEach(({ref,i})=>{
      if(!curvedOver.size){const x=i%s.width,y=Math.floor(i/s.width);paintMaterial(ref,neighbourMask(over,s.width,s.height,x,y),x*t,y*t);return;}
      // With curves the whole material is one shape, drawn the first time it shows up.
      if(shaped.has(ref))return;shaped.add(ref);
      const fill=patternOf(ref);if(!fill)return;
      const loops=outlines(s.width,s.height,(x,y)=>over[y*s.width+x]===ref,curvedOver.at,3);
      const paint=(c:CanvasRenderingContext2D,f:CanvasPattern)=>{c.save();traceLoops(c,loops,t);
        if(matOf(ref)?.material.soft!==false)feather(c,f,t);c.fillStyle=f;c.fill();c.restore();};
      if(!over.some((o,i)=>o===ref&&isSand(grid[i]))){paint(g,fill);return;}
      // On the beach the path mixes with the sand instead of covering it.
      const w=s.width*t,h=s.height*t,layer=scratchCanvas(3,w,h,k),own=patternOf(ref,layer.x);if(!own){paint(g,fill);return;}
      paint(layer.x,own);mixIntoSand(layer.x,grid,s.width,s.height,t,k);g.drawImage(layer.c,0,0,w,h);
    });
  // Bridges go over everything on the ground, painted paths and spline paths alike.
  const bridges=()=>{
    const W=s.width,H=s.height,deck=(x:number,y:number)=>x>=0&&y>=0&&x<W&&y<H&&!!over[y*W+x]&&!!matOf(over[y*W+x])?.material.deck;
    const land=(x:number,y:number)=>x>=0&&y>=0&&x<W&&y<H&&!deck(x,y)&&!waterOf(grid[y*W+x]);
    over.forEach((ref,i)=>{
      const x=i%W,y=Math.floor(i/W),found=ref?matOf(ref):undefined;if(!found?.material.deck)return;
      const image=found.pack.images.find(im=>im.id===found.material.image),img=image&&imageOf(image.src);if(!image||!img)return;
      const across=deck(x-1,y)||deck(x+1,y)?true:deck(x,y-1)||deck(x,y+1)?false:land(x-1,y)||land(x+1,y)||!(land(x,y-1)||land(x,y+1));
      // It overlaps the bank a little, so it meets the path.
      const lap=t*.25,before=(across?land(x-1,y):land(x,y-1))?lap:0,after=(across?land(x+1,y):land(x,y+1))?lap:0;
      const size=found.pack.tileSize,index=found.material.variants+(across?0:1);
      g.drawImage(img,(index%image.columns)*size,Math.floor(index/image.columns)*size,size,size,
        x*t-(across?before:0),y*t-(across?0:before),t+(across?before+after:0),t+(across?0:before+after));
    });
  };
  // Spline paths share one layer: they join where they meet and fade where they end.
  const paths=(hidden.includes('caminhos')?[]:s.paths??[]).flatMap(path=>{
    const found=matOf(path.material),image=found?.pack.images.find(im=>im.id===found.material.image),img=image&&imageOf(image.src);
    return found&&image&&img?[{path,found,image,img}]:[];
  });
  if(!paths.length){bridges();return;}
  const w=s.width*t,h=s.height*t,scale=Math.min(1,4096/w,4096/h)*k;
  const onPaint=(material:string,p:{x:number;y:number})=>{const i=Math.floor(p.y)*s.width+Math.floor(p.x);return s.overlays?.[i]===material||grid[i]===material;};
  const key=JSON.stringify([w,h,k,paths.map(p=>p.path),paths.map(p=>[p.image.src.length,materialTile(p.found.material,255,now)]),paths.map(p=>[p.path.points[0],p.path.points[p.path.points.length-1]].map(e=>onPaint(p.path.material,e)))]);
  let cached=pathLayers.get(s.id);
  if(cached?.key!==key){
    const canvas=()=>{const c=document.createElement('canvas');c.width=Math.ceil(w*scale);c.height=Math.ceil(h*scale);
      const x=c.getContext('2d')!;x.setTransform(scale,0,0,scale,0,0);x.imageSmoothingEnabled=false;return {c,x};};
    const free=new Set(freeEnds(paths.map(p=>p.path)).filter(end=>
      !paths.some(p=>(p.path.points[0]===end||p.path.points[p.path.points.length-1]===end)&&onPaint(p.path.material,end))));
    // Each path is one filled ribbon of overlapping dots: full width where it joins,
    // narrowing to a rounded tip where it ends on its own.
    const ribbons=paths.map(({path})=>{
      const pts=curveSamples(path.points,48),run=[0];
      for(let i=1;i<pts.length;i++)run.push(run[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
      const total=run[run.length-1],ends=[path.points[0],path.points[path.points.length-1]].map(e=>free.has(e)),taper=Math.min(1.8,total/2);
      const dots=pts.map(([x,y],i)=>{
        const near=Math.min(ends[0]?run[i]/taper:1,ends[1]?(total-run[i])/taper:1,1);
        return {x:x*t,y:y*t,r:path.width*t/2*(.3+.7*near*near*(3-2*near))};
      });
      return {pts,ends,dots};
    });
    const blot=(c:CanvasRenderingContext2D,dots:{x:number;y:number;r:number}[],grow:number)=>{
      c.beginPath();for(const d of dots){c.moveTo(d.x+d.r+grow,d.y);c.arc(d.x,d.y,d.r+grow,0,Math.PI*2);}c.fill();
    };
    // Every rim first, every fill after: no path is ever drawn over another one's rim.
    const rim=canvas(),layer=canvas();
    rim.x.fillStyle='#000';for(const r of ribbons)blot(rim.x,r.dots,3);
    layer.x.globalAlpha=.13;layer.x.drawImage(rim.c,0,0,w,h);layer.x.globalAlpha=1;
    paths.forEach(({found,image,img},i)=>{
      const fill=layer.x.createPattern(swatch(img,image.columns,found.pack.tileSize,materialTile(found.material,255,now),t),'repeat');if(!fill)return;
      const {pts,ends,dots}=ribbons[i];
      layer.x.fillStyle=fill;blot(layer.x,dots,0);
      // A few round pebbles carry the trail a little past the tip.
      for(const end of [0,1]){
        if(!ends[end])continue;
        const at=end?pts.length-1:0,back=end?at-8:at+8,dx=pts[at][0]-pts[back][0],dy=pts[at][1]-pts[back][1],n=Math.hypot(dx,dy)||1;
        const tip=dots[at];
        for(const [ahead,side,size] of [[.3,.09,.075],[.42,-.12,.055],[.62,.03,.045],[.14,-.19,.05]] as const){
          layer.x.beginPath();layer.x.arc(tip.x+(dx*ahead-dy*side)/n*t,tip.y+(dy*ahead+dx*side)/n*t,size*t,0,Math.PI*2);layer.x.fill();
        }
      }
    });
    // A gentle fade on the very tip only.
    layer.x.globalCompositeOperation='destination-out';
    for(const {pts,ends,dots} of ribbons)for(const end of [0,1]){
      if(!ends[end])continue;
      const at=end?pts.length-1:0,back=end?at-8:at+8,length=t*.8;
      layer.x.save();layer.x.translate(dots[at].x,dots[at].y);layer.x.rotate(Math.atan2(pts[at][1]-pts[back][1],pts[at][0]-pts[back][0]));
      const fade=layer.x.createLinearGradient(-length,0,dots[at].r,0);fade.addColorStop(0,'#0000');fade.addColorStop(1,'#0008');
      layer.x.fillStyle=fade;layer.x.fillRect(-length,-dots[at].r-4,length+dots[at].r+4,dots[at].r*2+8);layer.x.restore();
    }
    pathLayers.set(s.id,cached={key,layer:layer.c});
  }
  g.drawImage(cached.layer,0,0,w,h);
  bridges();
}
