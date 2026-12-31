/** Big maps: the ground is painted in square pieces, only the ones on screen, and kept until
 * what is in them changes. Drawing cost and memory follow the screen, not the map. */
import {drawGround,seaDepth,groundAuxBytes,forgetGroundAux} from './pack-ground.ts';
import {seaLookNow} from '../core/sea.ts';
import {groundLookNow} from '../core/ground.ts';
import {lodForScale,groundPaintScale,pieceBytes,GROUND_BUDGET,trimPlan,warmOrder,type LodLevel} from '../core/ground-lod.ts';
import {perf} from '../core/perf.ts';
import {nestingOrder} from '../core/organic-border.ts';
import {isSandRef,tideStepNow,tidePeriodMs,wetSandStrength} from '../core/wet-sand.ts';
import type {Project,Scene} from '../core/model.ts';
export type View={x:number;y:number;w:number;h:number;scale:number};
const CHUNK=16,MARGIN=5,
  /** Fatia de tempo para pintar LOD distante / aquecer: o resto entra nos
   *  quadros seguintes, com a vista distante (1px/célula) por baixo. */
  SLICE_MS=6;
/** Pictures are kept by what is in them, so equal pieces (open sea, plain grass) share one.
 * Least recently used first. A piece holds the land, painted once, and — when it has water —
 * the water under it, painted again on each beat of the water. The water never makes the land
 * be painted again. */
type Masks={depth?:HTMLCanvasElement;river?:HTMLCanvasElement};
type Piece={land:HTMLCanvasElement;water?:HTMLCanvasElement;serial:number;waterSerial:number;/** Which water picture it shows now: frames and glints. */ waterState:string;masks:Masks;bytes:number;used:number;level:LodLevel;/** Painted pixels per map pixel: LOD far away, screen scale up close. */ scale:number;/** The place on the map it draws: only one level of a place can be on screen. */ place:string};
const cache=new Map<string,Piece>();
/** Which picture each position of each map last showed. */
const places=new Map<string,string>();
let held=0,serial=0,draws=0,currentMap='',currentLod:LodLevel|undefined,pending=false;
let lastShown=new Set<string>();
/** Vista distante ainda pintando pedaços: quem pula quadro igual redesenha. */
export const groundPendingBusy=()=>pending;
/** Troca de mapa limpa o auxiliar do anterior: places, scratch, camadas de
 *  caminho, swatches, cores e vista distante. Os pedaços ficam sujeitos ao
 *  teto (voltar ao mapa não repinta tudo se ainda couber). */
function noteMap(id:string){
  if(currentMap===id)return;
  if(currentMap){
    forgetGroundAux(currentMap);
    for(const key of [...places.keys()])if(key.startsWith(currentMap+'@'))places.delete(key);
    colours.clear();
    for(const key of [...far.keys()])if(key!==id)far.delete(key);
    lastShown=new Set();currentLod=undefined;
  }
  currentMap=id;
}
const auxBytes=()=>groundAuxBytes()
  +[...far.values()].reduce((n,e)=>n+e.layer.width*e.layer.height*4*2,0)
  +[...colours].reduce((n,[key,value])=>n+(key.length+value.length)*2,0);
const totalHeld=()=>held+auxBytes();
function reportPerf(){
  const byLevel=[0,0,0,0];
  for(const entry of cache.values())byLevel[entry.level]+=entry.bytes;
  perf.groundKept=cache.size;perf.groundAuxBytes=auxBytes();perf.groundBytes=totalHeld();
  perf.groundLod=currentLod??0;perf.groundFar=pending?1:0;
  perf.groundBytesLod0=byLevel[0];perf.groundBytesLod1=byLevel[1];
  perf.groundBytesLod2=byLevel[2];perf.groundBytesLod3=byLevel[3];
  if(perf.groundBytes>perf.groundPeakBytes)perf.groundPeakBytes=perf.groundBytes;
}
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
/** Immutable terrain arrays are shared across simulation frames. Compute the
 * cropped geometry, material references and content hashes only once per
 * position; wetness, tide, animation and image readiness remain live. */
function calculateCrop(s:Scene,depth:Uint8Array,blocked:Set<string>,cx:number,cy:number){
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

  const refs=[...new Set([...materials??[],...overlays??[]])].sort();
  const wet=(materials??[]).some(ref=>blocked.has(ref));
  let tideNear=false;
  if(materials){
    const x0=cx*CHUNK-left,y0=cy*CHUNK-top;
    outer:for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++){
      if(!isSandRef(materials[y*width+x]))continue;
      for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){
        const nx=x+dx,ny=y+dy;
        if(nx>=0&&ny>=0&&nx<width&&ny<height&&blocked.has(materials[ny*width+nx])){tideNear=true;break outer;}
      }
    }
  }
  const fingerprint=[cropHash(deep),cropHash(materials),cropHash(overlays),
    curves.length?JSON.stringify(curves):'',paths.length?JSON.stringify(paths):''].join(';');
  return {left,top,width,height,materials,overlays,deep,curves,paths,w,h,refs,wet,tideNear,fingerprint};
}
type Crop=ReturnType<typeof calculateCrop>;
const cropSets=new WeakMap<object,{overlays:Scene['overlays'];curves:Scene['curves'];paths:Scene['paths'];depth:Uint8Array;blocked:Set<string>;width:number;height:number;pieces:Map<string,Crop>}>();
function cropFor(s:Scene,depth:Uint8Array,blocked:Set<string>,cx:number,cy:number){
  const grid=s.materials??s;let set=cropSets.get(grid);
  if(!set||set.overlays!==s.overlays||set.curves!==s.curves||set.paths!==s.paths||set.depth!==depth||set.blocked!==blocked||set.width!==s.width||set.height!==s.height){
    set={overlays:s.overlays,curves:s.curves,paths:s.paths,depth,blocked,width:s.width,height:s.height,pieces:new Map()};cropSets.set(grid,set);
  }
  const key=cx+','+cy;let crop=set.pieces.get(key);
  if(!crop){
    crop=calculateCrop(s,depth,blocked,cx,cy);
    // Keep metadata bounded even on maps far larger than the normal camera ring.
    if(set.pieces.size>=256)set.pieces.delete(set.pieces.keys().next().value!);
    set.pieces.set(key,crop);
  }
  return crop;
}

/** Paints one square piece if what is in it changed; says whether it had to. */
function pieces(source:Project,s:Scene,imageOf:Source,now:number,hidden:readonly string[],level:LodLevel,paintScale:number){
  const project=oneBeat(source);
  const t=s.tileSize,whole=about(project,s);
  /* The picture each material draws. A piece only has to be painted again when one of the
     pictures IT uses arrives, not when any picture of the project arrives. */
  const sources=new Map((project.packs??[]).flatMap(p=>p.materials.map(m=>[p.id+':'+m.id,p.images.find(i=>i.id===m.image)?.src] as const)));
  const depth=depthOf(project,s);
  const frames=new Map((project.packs??[]).flatMap(p=>p.materials.filter(m=>m.frames>1&&m.fps>0).map(m=>[p.id+':'+m.id,Math.floor(now/1000*m.fps)%m.frames] as const)));
  const worldPaint=new Set((project.packs??[]).flatMap(p=>p.materials.filter(m=>m.pebbles||m.cracks||m.spread).map(m=>p.id+':'+m.id)));
  const k=paintScale;
  return (cx:number,cy:number,allowPaint=()=>true)=>{
    const {left,top,width,height,materials,overlays,deep,curves,paths,w,h,refs,wet,tideNear,fingerprint}=cropFor(s,depth,whole.blocked,cx,cy);
    const place=s.id+'@'+cx+','+cy;
    /* Which materials move by themselves. The moving water is painted again on each beat;
       any other animated material belongs to the land and repaints the piece as a whole. */
    const animated=refs.filter(ref=>frames.has(ref));
    const frameOf=(ref:string)=>ref+'='+frames.get(ref);
    const landMoves=animated.filter(ref=>!whole.blocked.has(ref)).map(frameOf).join();
    const waterMoves=animated.filter(ref=>whole.blocked.has(ref)).map(frameOf).join();
    // The static coastal test lives in the crop; the tide step is still current.
    const art=project.settings?.shoreArt;
    const tide=tideNear&&wetSandStrength(art)>0&&!hidden.includes('terreno')?tideStepNow(now,tidePeriodMs(art)):-1;
    // Water glints drift on their own beat; only the water is painted again for it.
    // A change of the sea's look (an exceptionally clear day, docs/WEATHER.md) also repaints only the water.
    const glint=wet?Math.floor(now/800)%8:0,crystal=wet?Math.round(seaLookNow().crystal*20):0;
    /* Damp ground and heat cracks (Fase E): already rounded into steps by setGroundLook, so a
       piece repaints only a few times while the ground dries. */
    const groundLook=(()=>{const look=groundLookNow();return Math.round(look.wet*4)+'.'+Math.round(look.cracks*3);})();
    const waterState=waterMoves+'|'+glint+'|'+crystal;
    /* A short double hash of the crop, not the crop itself: joining ~2,000 refs into
       a slot string for every piece on every frame was pure allocation. The water beat is
       not in the slot: it changes only the water layer of the same piece. */
    const ready=refs.map(ref=>{const src=sources.get(ref);return src&&imageOf(src)?'1':'0';}).join('');
    // Swatch phase, water glints and ground dressing depend on world coordinates.
    // Only position-independent pictures (e.g. plain grass) may share a cache slot.
    const position=wet||refs.some(ref=>worldPaint.has(ref))?place:'';
    const slot=[s.id,position,level,k,w,h,left-cx*CHUNK,top-cy*CHUNK,width,height,landMoves,tide,groundLook,ready,hidden.join(),
      fingerprint].join(';');
    let entry=cache.get(slot);const painted=!entry;
    if(!entry&&!allowPaint())return undefined;
    // One id for every piece: the path composer keeps a single working picture, not one per place.
    const piece={...s,id:s.id+'#piece',width,height,materials,overlays,curves,paths};
    /* Pedaço nativo (1×) de perto em pixel art; LOD na vista distante.
       Outros projetos podem pintar acima da resolução nativa. */
    const blank=()=>{
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.ceil(w*t*k));canvas.height=Math.max(1,Math.ceil(h*t*k));
      const c=canvas.getContext('2d')!;c.imageSmoothingEnabled=false;
      c.scale(k,k);c.translate((left-cx*CHUNK)*t,(top-cy*CHUNK)*t);
      return {canvas,c};
    };
    const facts=(part:'land'|'water',masks:Masks)=>({...whole,depth:deep,left,top,part,masks,scale:k});
    if(!entry){
      const masks:Masks={};
      const land=blank();
      drawGround(land.c,project,piece,imageOf,now,hidden,facts('land',masks));
      const water=wet?blank():undefined;
      if(water)drawGround(water.c,project,piece,imageOf,now,hidden,facts('water',masks));
      const maskPixels=Object.values(masks).reduce((n,m)=>n+(m?m.width*m.height:0),0);
      const bytes=pieceBytes(w,h,t,level,!!water,maskPixels,k);
      entry={land:land.canvas,water:water?.canvas,serial:++serial,waterSerial:++serial,waterState,masks,bytes,used:0,level,scale:k,place};
      held+=entry.bytes;perf.groundPainted++;
    }else if(entry.water&&entry.waterState!==waterState){
      // The water moved (or its glints did): paint only the water under the same land.
      entry.waterState=waterState;entry.waterSerial=++serial;
      const c=entry.water.getContext('2d')!;
      c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,entry.water.width,entry.water.height);
      c.imageSmoothingEnabled=false;c.scale(k,k);c.translate((left-cx*CHUNK)*t,(top-cy*CHUNK)*t);
      drawGround(c,project,piece,imageOf,now,hidden,facts('water',entry.masks));
      perf.groundWaterPainted++;
    }
    entry.used=draws;
    // Most recently used last, so the oldest pieces leave first.
    cache.delete(slot);cache.set(slot,entry);places.set(place,slot);
    return {layer:entry.land,water:entry.water,serial:entry.serial,waterSerial:entry.waterSerial,painted,slot,place,w:w*t,h:h*t,level};
  };
}
/** Um lugar da tela tem um nivel de LOD só: quando o zoom muda de nivel, a imagem antiga do
 *  mesmo lugar sai na hora, em vez de ficar guardada até o teto do cache apertar. */
function dropOldLevels(shown:readonly {slot:string;place:string}[]){
  const onScreen=new Map<string,string>();
  for(const piece of shown)onScreen.set(piece.place,piece.slot);
  for(const [slot,entry] of cache){
    if(lastShown.has(slot))continue; // a shared picture may still be visible at another place
    const keep=onScreen.get(entry.place);
    if(keep===undefined||keep===slot)continue;
    cache.delete(slot);held-=entry.bytes;perf.groundEvicted++;
    entry.land.width=entry.land.height=0;
    if(entry.water)entry.water.width=entry.water.height=0;
    for(const mask of Object.values(entry.masks))if(mask){mask.width=0;mask.height=0;}
  }
}
/** Teto duro: sai o menos usado até caber, pulando só a tela atual
 *  (protegida). Não para no primeiro pedaço recente — era isso que deixava
 *  o pico de 513 MB na tela de título passar do orçamento antigo. */
function trim(protectedSlots:ReadonlySet<string>=lastShown,room=0){
  const entries=[...cache].map(([key,entry])=>({key,bytes:entry.bytes,protected:protectedSlots.has(key)}));
  for(const slot of trimPlan(entries,totalHeld(),GROUND_BUDGET,room)){
    const entry=cache.get(slot);if(!entry)continue;
    cache.delete(slot);held-=entry.bytes;perf.groundEvicted++;
    entry.land.width=entry.land.height=0;
    if(entry.water)entry.water.width=entry.water.height=0;
    for(const mask of Object.values(entry.masks))if(mask){mask.width=0;mask.height=0;}
  }
}
function* covering(s:Scene,view:{x:number;y:number;w:number;h:number}){
  for(let cy=Math.max(0,Math.floor(view.y/CHUNK));cy*CHUNK<Math.min(s.height,view.y+view.h);cy++)
  for(let cx=Math.max(0,Math.floor(view.x/CHUNK));cx*CHUNK<Math.min(s.width,view.x+view.w);cx++)yield [cx,cy] as const;
}
/** The ground in view: a signature that changes only when it looks different, and how to paint it.
 *  Each piece comes in two pictures, the water and the land over it; drawing them in that order
 *  is the same picture as before, one piece at a time. A escala da vista escolhe o LOD
 *  (com histerese); vista distante pinta em fatias de tempo e, enquanto o LOD não chega,
 *  `far` avisa para mostrar a vista distante de 1px/célula por baixo. */
export function groundView(project:Project,s:Scene,imageOf:Source,now:number,hidden:readonly string[],view:View){
  draws++;noteMap(s.id);
  const level=lodForScale(view.scale,currentLod);currentLod=level;
  const paintScale=groundPaintScale(view.scale,level,project.settings?.pixelArt!==false);
  const piece=pieces(project,s,imageOf,now,hidden,level,paintScale);
  const shown:{layer:HTMLCanvasElement;water?:HTMLCanvasElement;serial:number;waterSerial:number;x:number;y:number;w:number;h:number;slot:string;place:string}[]=[];
  const started=performance.now();let paintedNew=0,wanted=0;
  for(const [cx,cy] of covering(s,view)){
    wanted++;
    const allow=()=>level<2||paintedNew===0||performance.now()-started<SLICE_MS;
    const got=piece(cx,cy,allow);if(!got)continue;
    if(got.painted)paintedNew++;
    shown.push({...got,x:cx*CHUNK*s.tileSize,y:cy*CHUNK*s.tileSize});
  }
  pending=shown.length<wanted;
  lastShown=new Set(shown.map(p=>p.slot));
  dropOldLevels(shown);
  trim(lastShown);reportPerf();
  return {pieces:shown,level,scale:paintScale,far:pending,
    sign:level+':'+shown.map(p=>p.serial+'.'+p.waterSerial+'@'+p.x+','+p.y).join()+(pending?'|far':''),
    paint:(g:CanvasRenderingContext2D)=>{
      const smoothing=g.imageSmoothingEnabled;g.imageSmoothingEnabled=level>0||(project.settings?.pixelArt===false&&paintScale>view.scale);
      for(const p of shown){if(p.water)g.drawImage(p.water,p.x,p.y,p.w,p.h);g.drawImage(p.layer,p.x,p.y,p.w,p.h);}
      g.imageSmoothingEnabled=smoothing;
    }};
}
/** Aquece o anel em volta da vista (recorte do título / primeira vista no
 *  loading, nunca a ilha inteira em resolução cheia): primeiro para onde a
 *  câmera vai (`dir`), em fatias de tempo, só com folga no teto. Devolve
 *  se pintou alguma coisa. */
export function warmGround(project:Project,s:Scene,imageOf:Source,now:number,hidden:readonly string[],view:View,dir={x:0,y:0},sliceMs=SLICE_MS){
  noteMap(s.id);
  const level=lodForScale(view.scale,currentLod);currentLod=level;
  const paintScale=groundPaintScale(view.scale,level,project.settings?.pixelArt!==false);
  const piece=pieces(project,s,imageOf,now,hidden,level,paintScale);
  const ring=[...covering(s,{x:view.x-CHUNK/2,y:view.y-CHUNK/2,w:view.w+CHUNK,h:view.h+CHUNK})]
    .map(([cx,cy])=>({cx,cy}));
  const room=pieceBytes(CHUNK,CHUNK,s.tileSize,level,true,2*(CHUNK+2*MARGIN)**2,paintScale);
  const started=performance.now();let paintedAny=false;
  for(const {cx,cy} of warmOrder(ring,view,CHUNK,dir)){
    const slot=places.get(s.id+'@'+cx+','+cy);
    const cached=slot?cache.get(slot):undefined;
    if(cached?.level===level&&cached.scale===paintScale)continue;
    // Speculative warming must never evict existing chunks to make room.
    // Otherwise an over-budget ring repaints itself indefinitely at rest.
    // The visible view still evicts old chunks when a real camera move needs them.
    if(totalHeld()+room>GROUND_BUDGET)break;
    if(piece(cx,cy)?.painted)paintedAny=true;
    if(performance.now()-started>=sliceMs)break;
  }
  reportPerf();
  return paintedAny;
}
const colours=new Map<string,string>();
const far=new Map<string,{key:string;layer:HTMLCanvasElement;version:number}>();let farSerial=0;
/** A vista distante guardada: 1 pixel de cor por célula do mapa. */
export function groundFarLayer(project:Project,s:Scene,imageOf:Source,hidden:readonly string[]){
  noteMap(s.id);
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
  const key=loaded+'|'+hidden.join()+'|'+grid.join()+'|'+(s.overlays??[]).join();
  let entry=far.get(s.id);
  if(!entry||entry.key!==key){
    const layer=document.createElement('canvas');layer.width=s.width;layer.height=s.height;const c=layer.getContext('2d')!;
    for(let i=0;i<s.width*s.height;i++){const ref=s.overlays?.[i]||grid[i];if(!ref)continue;const paint=colour(ref);if(!paint)continue;c.fillStyle=paint;c.fillRect(i%s.width,Math.floor(i/s.width),1,1);}
    entry={key,layer,version:++farSerial};far.set(s.id,entry);
  }
  reportPerf();
  return entry;
}
/** From far away the ground is one dot of colour per cell: enough to lay a map out. */
export function drawGroundFar(g:CanvasRenderingContext2D,project:Project,s:Scene,imageOf:Source,hidden:readonly string[]){
  const {layer}=groundFarLayer(project,s,imageOf,hidden);
  const smoothing=g.imageSmoothingEnabled;g.imageSmoothingEnabled=true;
  g.drawImage(layer,0,0,s.width*s.tileSize,s.height*s.tileSize);
  g.imageSmoothingEnabled=smoothing;
}
