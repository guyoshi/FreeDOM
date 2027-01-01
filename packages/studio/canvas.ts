/** Shared 2D drawing for the world editor and the game test: layers, stamps, characters, light. */
import {swing} from './tool-swing.ts';
import {houseParts} from '../runtime-phaser/house-art.ts';
import {HOUSE_GROUND,HOUSE_BODY} from '../core/houses.ts';
import {seaRulesOf} from '../core/sea.ts';
import {isTagged} from '../core/tags.ts';
import {parseRef} from '../core/tileset.ts';
import {collisionOf} from '../core/collision.ts';
import type {Project,Point,Scene} from '../core/model.ts';
import {clipFor} from '../core/characters.ts';
import type {Interaction} from '../core/rules.ts';
import type {Character,Motion} from '../core/characters.ts';
import type {Tileset} from '../core/tileset.ts';
import {propFrame,propDrawBounds} from '../core/tileset-pack.ts';
import {isWaterRef,waterline,tideNow,tidePeriodMs} from '../core/wet-sand.ts';
import {fogCanopySplit} from '../core/fog.ts';
import {branchTremor} from './branch-taps.ts';
import {drawGround} from '../runtime-phaser/pack-ground.ts';
import {groundView,drawGroundFar,groundFarLayer,warmGround,groundPendingBusy} from '../runtime-phaser/ground-cache.ts';
export {groundPendingBusy};
import type {View} from '../runtime-phaser/ground-cache.ts';
import {paintItem,forgetItems} from '../runtime-phaser/world-items.ts';
import type {Zone} from '../runtime-phaser/build-hud.ts';
import {sitePieces,sitePhase} from '../runtime-phaser/construction-layout.ts';
import {placementTexture,siteTexture} from '../runtime-phaser/construction-visual.ts';
import {perf} from '../core/perf.ts';
import {setMediaGame} from '../runtime-phaser/game-media.ts';
import {iconImage} from '../runtime-phaser/icon-resolver.ts';
import {useGameItems} from '../core/fish-sprite.ts';
import {lampFlicker,ambientDarkness,duskSilhouette,duskSpriteShade} from '../core/lighting.ts';
import {floatBob} from '../core/float-bob.ts';
import {OcclusionFade,isTreeProp,pointInBounds,occluderTarget} from '../core/occlusion-fade.ts';
import {propBand,type WorldDraw,type WorldItem,type Band} from '../runtime-phaser/world-items.ts';
/** O andar suave da transparência de carimbos e construções, entre desenhos. */
const occlusionFade=new OcclusionFade();
/** Alguma transparência ainda andando: quem pula desenho de cena igual redesenha até assentar. */
export const occlusionFadeBusy=(now:number)=>occlusionFade.busy(now);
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
type PackProp=NonNullable<Scene['packProps']>[number];
const propChunks=new WeakMap<PackProp[],Map<string,{p:PackProp;i:number}[]>>();
/** Props in the chunks the view touches (with the drawing margin), indexed once
 *  per static prop list: a title crop should not scan the whole island. */
function propsNear(list:PackProp[],view:View){
  let chunks=propChunks.get(list);
  if(!chunks){const made=new Map<string,{p:PackProp;i:number}[]>();
    list.forEach((p,i)=>{const key=Math.floor(p.x/16)+','+Math.floor(p.y/16);
      const bucket=made.get(key);if(bucket)bucket.push({p,i});else made.set(key,[{p,i}]);});
    propChunks.set(list,made);chunks=made;}
  const found:{p:PackProp;i:number}[]=[];
  for(let cy=Math.floor((view.y-6)/16);cy<=Math.floor((view.y+view.h+6)/16);cy++)
  for(let cx=Math.floor((view.x-6)/16);cx<=Math.floor((view.x+view.w+6)/16);cx++){
    const bucket=chunks.get(cx+','+cy);if(bucket)found.push(...bucket);}
  /* Original order, so overlapping props stack exactly as in the game. */
  return found.sort((a,b)=>a.i-b.i).map(f=>f.p);
}
export function drawTile(g:CanvasRenderingContext2D,set:Tileset,index:number,x:number,y:number,size:number){
  const img=imageOf(set);if(!img.complete||!img.naturalWidth)return;
  const s=set.tileSize;g.drawImage(img,(index%set.columns)*s,Math.floor(index/set.columns)*s,s,s,x,y,size,size);
}
/** First idle frame of a model, with its feet at (x, y). False while the image is still loading. */
export function drawCharacter(g:CanvasRenderingContext2D,model:Character,x:number,y:number,facing:'down'|'up'|'left'|'right'='down',moving=false):boolean{
  const sprite=model.sprite,found=sprite&&clipFor(sprite,moving?'walk':'idle',facing);if(!sprite||!found)return false;
  const frame=moving?found.clip.frames[Math.floor(performance.now()/1000*found.clip.fps)%found.clip.frames.length]:found.clip.frames[0];
  const img=imageOf(sprite),f=sprite.frames[frame];if(!img.complete||!img.naturalWidth)return false;
  const w=f.w*model.scale,h=f.h*model.scale;
  g.drawImage(img,f.x,f.y,f.w,f.h,x-w*sprite.anchor.x,y-h*sprite.anchor.y,w,h);return true;
}
import {propArt} from './camp-art.ts';
export type Actor={id:string;actionMotion?:Motion;/** Blinking: just received something. */ flash?:boolean;name:string;x:number;y:number;progress?:number;label?:string;hidden?:boolean;angle?:number;scale?:number;facing?:'down'|'up'|'left'|'right';moving?:boolean;/** Only this part is seen, in cells: someone inside a doorway. */ clip?:{x:number;y:number;w:number;h:number};/** Shown instead of the label's text. */ badge?:{icon:string;image?:string};eating?:{progress:number;icon?:string;image?:string;/** Picture of the plate under the food. */ plate?:string};workVisual?:Interaction['workVisual'];workTarget?:Point;
  /** A light held up beside the body at night; strength already carries the
   *  dusk fade, the gentle pulse and the rare fault blink. `halo:false` is
   *  the light quality: the pool of light stays, the warm breath goes. */
  heldLight?:{icon:string;image?:string;radius:number;color:string;strength?:number;halo?:boolean}};
export type PropFx={source:{pack:string;prop:string;x:number;y:number};direction:-1|1;started:number;
  /** A tent packing into its owner's bag (shrinking towards them) or pitching out of it (growing from them). Absent: scenery falling. */
  kind?:'pack'|'pitch';owner?:string;/** The standing tent being pitched, hidden while it grows. */ id?:string};
/** The patch of shade under a figure and the lit ground under the one being held, painted once. */
function flatArt(w:number,h:number,paint:(g:CanvasRenderingContext2D)=>void){
  let art:HTMLCanvasElement|undefined;
  return ()=>{if(!art){art=document.createElement('canvas');art.width=w;art.height=h;paint(art.getContext('2d')!);}return art;};
}
const shadowArt=flatArt(88,32,g=>{g.fillStyle='#211d3a55';g.beginPath();g.ellipse(44,16,44,16,0,0,Math.PI*2);g.fill();});
/** Short-lived pushes left in the grass by whoever walks through it: a small trail that fades in under a second.
 *  Bounded per map (the oldest leave first), never stored with the save, never a physics object per blade. */
const grassTrails=new WeakMap<object,{x:number;y:number;at:number}[]>(),grassLast=new WeakMap<object,Map<string,number>>();
/** Water veil + foam line drawn over the lower part of something sunk in the sea (the wreck). */
const waterlineArt=flatArt(48,64,g=>{g.fillStyle='rgba(34,90,136,.72)';g.fillRect(0,0,48,64);g.fillStyle='rgba(238,249,255,.85)';g.fillRect(0,0,48,4);g.fillStyle='rgba(238,249,255,.32)';g.fillRect(0,4,48,3);});
const heldArt=flatArt(196,92,g=>{g.beginPath();g.ellipse(98,46,88,36,0,0,Math.PI*2);g.fillStyle='rgba(255,224,110,.55)';g.fill();g.lineWidth=18;g.strokeStyle='#211d3a99';g.stroke();g.lineWidth=10;g.strokeStyle='#ffd23f';g.stroke();});
/** Flames over a fire; while someone cooks on it, a pot between the flames and the smoke. */
function drawFire(g:CanvasRenderingContext2D,t:number,p:{x:number;y:number},cook:Actor|undefined,image:(src:string)=>HTMLImageElement|undefined){
  const now=performance.now(),cx=(p.x+.5)*t,base=(p.y+.82)*t;
  g.save();
  const glow=g.createRadialGradient(cx,base-t*.2,0,cx,base-t*.2,t*.7);
  glow.addColorStop(0,`rgba(255,170,50,${.34+Math.sin(now/130)*.07})`);glow.addColorStop(1,'rgba(255,140,30,0)');
  g.fillStyle=glow;g.beginPath();g.arc(cx,base-t*.2,t*.7,0,Math.PI*2);g.fill();
  for(const [color,size] of [['#f0651f',1],['#ffa42b',.7],['#ffe27a',.42]] as const)for(const [i,dx] of [-.16,.02,.17].entries()){
    const flick=.75+Math.sin(now/(95+i*23)+i*2)*.25,h=t*.42*size*flick*(i===1?1.15:.85),w=t*.11*size,x=cx+dx*t*size,sway=Math.sin(now/160+i)*t*.04;
    g.fillStyle=color;g.beginPath();g.moveTo(x-w,base);g.quadraticCurveTo(x-w,base-h*.55,x+sway,base-h);g.quadraticCurveTo(x+w,base-h*.55,x+w,base);g.quadraticCurveTo(x,base+w*.8,x-w,base);g.fill();
  }
  const rim=base-t*.6;
  if(cook){
    g.fillStyle='#3b3a46';g.strokeStyle='#1d1b26';g.lineWidth=Math.max(1,t*.045);
    g.beginPath();g.moveTo(cx-t*.27,rim);g.bezierCurveTo(cx-t*.29,rim+t*.42,cx+t*.29,rim+t*.42,cx+t*.27,rim);g.closePath();g.fill();g.stroke();
    g.beginPath();g.ellipse(cx,rim,t*.28,t*.09,0,0,Math.PI*2);g.fillStyle='#56545f';g.fill();g.stroke();
    g.beginPath();g.ellipse(cx,rim,t*.21,t*.055,0,0,Math.PI*2);g.fillStyle='#c9732f';g.fill();
    const spoon=cook.workVisual?.image&&image(cook.workVisual.image),turn=(now%900)/900*Math.PI*2;
    if(spoon){const w=t*.2,h=w*spoon.height/spoon.width;g.drawImage(spoon,cx+Math.cos(turn)*t*.13-w/2,rim+Math.sin(turn)*t*.04-h*.8,w,h);}
  }
  for(let i=0;i<4;i++){
    const rise=(now/1700+i/4)%1,r=t*(.06+rise*.14);
    g.fillStyle=`rgba(235,235,240,${(1-rise)*(cook?.6:.45)})`;
    g.beginPath();g.arc(cx+Math.sin(rise*5+i*1.7)*t*.14,(cook?rim-t*.2:base-t*.5)-rise*t*.9,r,0,Math.PI*2);g.fill();
  }
  g.restore();
}
/** Small pictures the Phaser screen reuses, painted once. */
const stamps=new Map<string,HTMLCanvasElement>();
function stamp(key:string,w:number,h:number,draw:(g:CanvasRenderingContext2D)=>void){
  let c=stamps.get(key);if(c)return c;
  c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));draw(c.getContext('2d')!);stamps.set(key,c);return c;
}
/** The pot over a fire, seen from a bit above; `t` pixels per cell, the rim at (t*.32, t*.12). */
const potArt=(t:number)=>stamp('pot:'+t,t*.64,t*.5,g=>{
  const cx=t*.32,rim=t*.12;g.fillStyle='#3b3a46';g.strokeStyle='#1d1b26';g.lineWidth=Math.max(1,t*.045);
  g.beginPath();g.moveTo(cx-t*.27,rim);g.bezierCurveTo(cx-t*.29,rim+t*.42,cx+t*.29,rim+t*.42,cx+t*.27,rim);g.closePath();g.fill();g.stroke();
  g.beginPath();g.ellipse(cx,rim,t*.28,t*.09,0,0,Math.PI*2);g.fillStyle='#56545f';g.fill();g.stroke();
  g.beginPath();g.ellipse(cx,rim,t*.21,t*.055,0,0,Math.PI*2);g.fillStyle='#c9732f';g.fill();
});
const crumbArt=()=>stamp('crumb',2,2,g=>{g.fillStyle='#8a5a2b';g.fillRect(0,0,2,2);});
const meals=new Map<string,HTMLCanvasElement>();
/** The food's picture with a number of bites taken out of it. */
function bitten(food:{icon?:string;image?:string},bites:number){
  const img=food.image?imageOf({image:food.image}):undefined,
    art=img?.complete&&img.naturalWidth?img:iconImage(food.icon??'🍴'),
    /* The waiting placeholder is cached apart, so the real art replaces it. */
    id=(art?art.src.slice(-96):'wait:'+(food.icon??''))+':'+bites;
  let out=meals.get(id!);if(out)return out;
  out=document.createElement('canvas');out.width=out.height=96;const c=out.getContext('2d')!;
  if(art)c.drawImage(art,0,0,96,96);else{c.font='76px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(food.icon??'🍴',48,52);}
  c.globalCompositeOperation='destination-out';
  for(const [x,y] of [[88,26],[10,40],[62,4]].slice(0,bites))for(const [dx,dy,r] of [[0,0,17],[-9,15,10],[7,-13,10]]){c.beginPath();c.arc(x+dx,y+dy,r,0,Math.PI*2);c.fill();}
  meals.set(id!,out);return out;
}
export type DrawOptions={/** The scene never changes (the title diorama): props are indexed by
 *  chunk once instead of scanned whole on every frame. */indexed?:boolean;/** The Phaser screen: what stands on the map is listed here instead of painted. */ world?:WorldDraw;/** The character the player is holding, marked on the ground. */ held?:string;/** Strength of the wind, 0 calm. Set by the game only: without it boats sit still. */ wind?:number;/** Where the sun throws the shadows. */ sun?:{dx:number;length:number;alpha:number};/** False when names, balloons and bars over heads are drawn elsewhere. */ overheads?:boolean;/** Loose pictures standing on the ground (w,h in cells; centred on x,y). */ extras?:{image:string;x:number;y:number;w:number;h:number}[];/** Residents' houses, with their choices. */ houses?:{x:number;y:number;house:import('../core/houses.ts').House;/** 0 closed, 1 half, 2 open. */door?:number}[];fruits?:ReturnType<import('../core/orchard.ts').Orchard['visuals']>;/** Progress of work that belongs to a place, such as a building. */ bars?:{x:number;y:number;label:string;progress:number}[];/** Footprints of work sites and of a building being placed. */ zones?:Zone[];propFx?:PropFx[];selection?:{a:Point;b:Point};/** false: the game's own HUD draws the names. */ names?:boolean;actors?:Actor[];collision?:boolean;occluders?:boolean;regions?:boolean;links?:boolean;selected?:string;actorsAlpha?:number;cooling?:Record<string,number>;grid?:boolean;lights?:boolean;ambient?:string;/** Draw only this part of the map: cells, and canvas pixels per map pixel. */ view?:View;/** Light and on-screen labels on their own canvases, stacked by the page (the GPU blends them). */ layers?:{light:HTMLCanvasElement;top:HTMLCanvasElement;ground?:HTMLCanvasElement};/** Zoomed far out: flat ground, no small scenery, no labels. */ far?:boolean;/** false: night without the pools of light. */ lamps?:boolean;/** Lamp strength 0..1 across dusk/dawn; lamps fade, never switch. */ lampLevel?:number;/** Rare faulty-lamp blink; off with reduced motion. */ lampBlink?:boolean;/** Where the mouse is, in cells: a tree under it fades so whoever is behind shows (and can be clicked). */pointer?:{x:number;y:number};/** Shared wind (docs/WIND.md): direction (x along the width, -1..1), strength 0..1, and optionally how far grass and trees lean, answered by their material profiles. */windVector?:{x:number;y:number;speed:number;lean?:number;treeLean?:number;sway?:number};/** Full moon: brighter, bluer moonlight over the map. */fullMoon?:boolean;/** Southern edge of the closed fog per column (core/fog.ts): a tree right at the edge is listed in two halves, base under the fog and canopy over it. */fogFronts?:readonly number[]};
/** Paints one piece of ground around the view ahead of the camera. */
/** `dir`: para onde a câmera está indo; o aquecimento pinta esse lado primeiro. */
export function warmScene(project:Project,s:Scene,view:View,dir={x:0,y:0}){
  return warmGround(project,s,src=>{const img=imageOf({image:src});return img.complete&&img.naturalWidth?img:undefined;},performance.now(),s.hiddenLayers??[],view,dir);
}
/** A lista do mundo da repintura anterior, por chave: a repintura seguinte move os mesmos objetos
 *  em vez de criar um novo por coisa. `turn` sobe a cada repintura e diz o que foi usado agora. */
type Listing={byKey:Map<string,{item:WorldItem;turn:number}>;turn:number};
const listings=new WeakMap<WorldDraw,Listing>();
/** O que muda de verdade a cada desenho: moradores, bichos, fogueiras e o que cai ou é armado.
 *  Estas coisas sempre ganham objeto novo; o resto é reaproveitado da lista anterior. */
const remade=/^(a[hs]?:|do:|fire:|tent:|fall:)/;
/** Escreve uma coisa da lista no objeto que ela já tinha, limpando os campos opcionais que
 *  deixaram de existir (recorte, ângulo e pivô, copa sobre a neblina, brilho de fogueira). */
function refill(target:WorldItem,item:Omit<WorldItem,'band'|'depth'>,band:Band,depth:number){
  target.key=item.key;target.band=band;target.depth=depth;
  target.x=item.x;target.y=item.y;target.w=item.w;target.h=item.h;target.picture=item.picture;
  target.crop=item.crop;target.version=item.version;target.keep=item.keep;target.sampling=item.sampling;
  target.alpha=item.alpha;target.play=item.play;target.flip=item.flip;target.flash=item.flash;
  target.art=item.art;target.warmth=item.warmth;target.dusk=item.dusk;target.canopy=item.canopy;target.overFog=item.overFog;
  target.angle=item.angle;target.pivot=item.pivot;
}
export function drawScene(canvas:HTMLCanvasElement,project:Project,scene:Scene,options:DrawOptions={}):HTMLCanvasElement{
  setMediaGame(project.id);useGameItems(project.economy?.items);
  const s=scene,t=s.tileSize;
  const view=options.view;
  const scale=view?.scale??Math.min(2,4096/(s.width*t),4096/(s.height*t)),w=Math.max(1,Math.ceil((view?.w??s.width)*t*scale)),height=Math.max(1,Math.ceil((view?.h??s.height)*t*scale));
  if(canvas.width!==w)canvas.width=w;if(canvas.height!==height)canvas.height=height;
  let g=canvas.getContext('2d')!;g.setTransform(w/((view?.w??s.width)*t),0,0,height/((view?.h??s.height)*t),-(view?.x??0)*t*scale,-(view?.y??0)*t*scale);g.imageSmoothingEnabled=false;g.textAlign='center';g.textBaseline='middle';g.lineWidth=1;
  /** Whether something on this cell can show in the view; the margin covers tall and wide art. */
  const seen=(x:number,y:number,margin=6)=>!view||x>view.x-margin&&x<view.x+view.w+margin&&y>view.y-margin&&y<view.y+view.h+margin;
  const sets=new Map((project.tilesets??[]).map(x=>[x.id,x]));
  const over:(()=>void)[]=[];
  /* Hanging art (a hive in a canopy) paints after every canopy: always facing the player. */
  const hanging:(()=>void)[]=[];
  const floor=options.layers?.ground,world=options.world,listed=!!world&&!!floor&&!!view&&!options.far;
  /* Sunset silhouette on this canvas: standing sprites fall almost to
     black while the ground only takes the red ambient. The Phaser screen
     does the same with tints (duskTints); here it is a canvas filter on
     each standing sprite, never on ground, shadows, fire or lit art. */
  const ambientAqui=options.ambient??(options.lights?s.light?.ambient:undefined)??'#ffffff';
  const silhouette=options.far?0:duskSilhouette(ambientAqui);
  /* Full-moon night: a little more colour on what stands (Gui, 01/01/2027). Only while the moon
     really lights the map: a dark, non-white ambient; zero on every other night. */
  const luaCheia=!options.far&&options.fullMoon&&ambientAqui.toLowerCase()!=='#ffffff'&&ambientDarkness(ambientAqui)>.35?.16:0;
  const spriteShade=(canopy=false)=>{if(!silhouette&&!luaCheia)return;const shade=silhouette?duskSpriteShade(silhouette,canopy):{brightness:1,saturate:1};
    g.filter=`brightness(${shade.brightness.toFixed(3)}) saturate(${(shade.saturate*(1+luaCheia)).toFixed(3)})`;};
  let layers=0;
  const layer=(refs:string[]|undefined,forceOver:boolean,base=false)=>{const li=layers++;if(!refs)return;
    /* Only the cells the view can show: walking a whole 192x192 layer to paint a
       26x15 title crop was most of the frame on a big map. */
    const x0=view?Math.max(0,Math.floor(view.x)-2):0,x1=view?Math.min(s.width,Math.ceil(view.x+view.w)+2):s.width,
      y0=view?Math.max(0,Math.floor(view.y)-2):0,y1=view?Math.min(s.height,Math.ceil(view.y+view.h)+2):s.height;
    for(let cy=y0;cy<y1;cy++)for(let cx=x0;cx<x1;cx++){const i=cy*s.width+cx,ref=refs[i];
    if(!ref||!seen(cx,cy,1))continue;
    const x=cx*t,y=cy*t,r=parseRef(ref),set=r&&sets.get(r.tileset);
    const paint=()=>{if(above&&!listed&&!base)spriteShade(true);if(set&&r)drawTile(g,set,r.index,x,y,t);else{g.fillStyle=tileColor(ref);g.fillRect(x,y,t,t);}};
    const above=forceOver||!!(set&&r&&set.tiles[String(r.index)]?.over);
    if(listed){
      // On the Phaser screen every tile is a sprite; cells with the same tile share the picture.
      const picture=stamp('tile:'+ref+':'+t+(set&&!imageOf({image:set.image}).complete?':wait':''),t,t,on=>{const back=g;g=on;g.translate(-x,-y);paint();g=back;});
      list(base?'ground':above?'over':'under',-1000+li,{key:'t:'+li+':'+i,x,y,w:t,h:t,picture,version:0,keep:true});
    }else if(above)over.push(paint);else paint();
    }};
  /* The world list of the last repaint, ready to be moved instead of made again. Changing map
     starts with an empty pool: the keys belong to the things of one map. */
  let pool:Listing|undefined;
  if(world){let kept=listings.get(world);if(!kept){kept={byKey:new Map(),turn:0};listings.set(world,kept);}
    if(world.map!==s.id)kept.byKey.clear();kept.turn++;pool=kept;}
  /** Adds one thing to the list. The same thing as last repaint keeps its object: only
   *  position, angle and flags are moved; everything else gets a new object. */
  const list=(band:Band,depth:number,item:Omit<WorldItem,'band'|'depth'>)=>{
    const fresh=remade.test(item.key);
    let found=pool&&!fresh?pool.byKey.get(item.key):undefined;
    if(found&&found.turn===pool!.turn)found=undefined; // the same key twice in one list never shares its object
    if(found){refill(found.item,item,band,depth);found.turn=pool!.turn;world!.items.push(found.item);return;}
    const made:WorldItem={...item,band,depth};perf.worldItemsMade++;
    if(pool&&!fresh)pool.byKey.set(item.key,{item:made,turn:pool.turn});
    world!.items.push(made);
  };
  // Emptied before the first tile layer: resetting later threw the base ground away (black map).
  if(world){world.active=listed;world.items.length=0;world.marks.length=0;world.fires.length=0;world.light=undefined;world.map=s.id;}
  /* Whoever stands by a fire in the dark takes its orange. */
  const sky=options.ambient??(options.lights?s.light?.ambient:undefined),gloom=sky&&!options.far?Math.max(0,Math.min(1,(ambientDarkness(sky)-.2)/.4)):0;
  const hearths=listed&&gloom&&options.lamps!==false?lampsOf(project,s).filter(l=>(l as {fire?:boolean}).fire):[];
  const byFire=(x:number,y:number)=>gloom*hearths.reduce((most,l)=>Math.max(most,Math.min(1,(3.2-Math.hypot(l.x-x,l.y-y))/1.8)),0);
  g.clearRect(0,0,s.width*t,s.height*t);
  layer(s.tiles,false,true);
  const packs=new Map((project.packs??[]).map(p=>[p.id,p]));
  /* Looked up by every prop on every frame: maps, not a linear find per prop. */
  const packDefs=new Map((project.packs??[]).map(p=>[p.id,new Map(p.props.map(d=>[d.id,d]))]));
  const packImages=new Map((project.packs??[]).map(p=>[p.id,new Map(p.images.map(im=>[im.id,im]))]));
  const packImage=(src:string)=>{const img=imageOf({image:src});return img.complete&&img.naturalWidth?img:undefined;};
  // With its own canvas the ground stays on the video card and is repainted only when it changes.
  const split=!!floor&&!!view&&!options.far&&(listed||!s.tiles.some(Boolean));
  // Tile layers drawn by hand sit between the things that stand: only the single picture keeps that order.
  if(floor)floor.style.display=split&&!listed?'':'none';
  /** Runs a piece of 2D drawing on the canvas of one thing. */
  const own=(key:string,band:Band,depth:number,box:{x:number;y:number;w:number;h:number},version:string|number|undefined,draw:()=>void,more:Partial<WorldItem>={})=>{
    const art=paintItem(world!,key,box,view!.scale,version,on=>{const back=g;g=on;draw();g=back;});
    list(band,depth,{key,...box,...art,...more});
  };
  const ground=view&&!options.far?groundView(project,s,packImage,performance.now(),s.hiddenLayers??[],view):undefined;
  if(options.far)drawGroundFar(g,project,s,packImage,s.hiddenLayers??[]);
  /* Vista distante com LOD ainda pintando em fatias: 1px/célula por baixo,
     os pedaços que já chegaram por cima. */
  else if(ground&&!split){if(ground.far)drawGroundFar(g,project,s,packImage,s.hiddenLayers??[]);ground.paint(g);}
  else if(!view)drawGround(g,project,s,packImage,performance.now(),s.hiddenLayers);
  // Flat decorations (flowers) lie on the floor, under everything that stands.
  const drawPackProp=(p:{id:string;pack:string;prop:string;x:number;y:number;dx?:number;dy?:number},alpha=1)=>{
    const pack=packs.get(p.pack),defs=packDefs.get(p.pack),base=defs?.get(p.prop),working=base?.workingProp&&options.actors?.some(a=>a.workTarget?.x===p.x&&a.workTarget.y===p.y&&(a.progress??0)>=.45);
    const dim=options.ambient??(options.lights?s.light?.ambient:undefined);
    /* Lit art crossfades with the lamp level: dusk and dawn are a fade, not a switch. */
    const lit=working||options.far?0:Math.max(0,Math.min(1,options.lampLevel??(dim&&parseInt(dim.slice(1,3),16)<150?1:0)));
    const def=(working?defs?.get(base!.workingProp!):undefined)??base,image=def&&packImages.get(p.pack)?.get(def.image);
    const nightDef=!working&&base?.night?pack?.props.find(d=>d.id===base.night):undefined,
      nightImage=nightDef?pack?.images.find(im=>im.id===nightDef.image):undefined,
      nightImg=nightImage?packImage(nightImage.src):undefined;
    if(!pack||!def||!image||options.far&&!def.solid)return;
    const img=packImage(image.src);if(!img)return;
    const ts=pack.tileSize,frame=propFrame(def,performance.now()),{left,top,w:dw,h:dh}=propDrawBounds(def,p.x+(p.dx??0),p.y+(p.dy??0));
    const tree=isTreeProp(def);
    // A prop standing in the water that does not float or serve as a walkable pier (the wreck) is sunk:
    // its lower part is veiled by water, and the waterline rises a little with the tide.
    // Flat things lying on the water (lily pads, water flowers) and anything drawn above are not sunk: only
    // a standing prop rooted in the water gets the veil (the wreck, a post), or a dark box would cover the plant.
    const sunk=!def.ground&&!def.over&&!def.float&&!def.walk&&isWaterRef(s.materials?.[p.y*s.width+p.x])?waterline(tideNow(performance.now(),tidePeriodMs(project.settings?.shoreArt))):undefined;
    const hit=options.actors?.find(a=>a.workVisual?.reaction==='shake'&&a.workTarget?.x===p.x&&a.workTarget.y===p.y);
    if(listed){
      // Tall grass leans in the breeze and is pushed about by whoever goes through it.
      let bend=hit?Math.sin(performance.now()/38)*.022:0;
      const now=performance.now();
      // A shared wind (docs/WIND.md) leans grass and trees its own way, instead of only shivering in place.
      const air=options.windVector;
      if(def.sway){
        let lean=Math.sin(now/620+p.x*.9+p.y*.6)*.035*(1+(options.wind??0));
        if(air)lean+=air.x*(air.lean??(.02+air.speed*.18))*(.8+.2*Math.sin(now/(330/(air.sway??1))*(1+air.speed)+p.x*1.1+p.y*.4));
        for(const a of options.actors??[])if(!a.hidden&&Math.abs(a.x-p.x)<.9&&Math.abs(a.y-p.y)<.7){const near=1-Math.abs(a.x-p.x)/.9;lean+=(a.moving?Math.sin(now/55)*.2:0)*near+(a.x>p.x?-.16:.16)*near;}
        // The trail behind the walker: grass pushed back a moment ago still returns slowly to rest.
        for(const q of grassTrails.get(s.materials??s)??[]){const age=now-q.at;if(age>700)continue;const dx=p.x-q.x,dy=p.y-q.y,d=Math.hypot(dx,dy);if(d>1.05||d<.01)continue;
          const str=(1-d/1.05)*(1-age/700);lean+=((dx>=0?1:-1)*.14+Math.sin(now/60)*.05)*str;}
        bend+=lean*(def.sway===true?1:def.sway);
      }else if(tree&&options.wind){
        bend+=options.wind*(Math.sin(now/760+p.x*.7+p.y*.4)*.014+Math.sin(now/240+p.x*1.3)*.004);
        if(air)bend+=air.x*(air.treeLean??(air.lean??.03)*.3)*options.wind*(.7+.3*Math.sin(now/510+p.x*.8));
      }
      // A bird that just landed shakes the branch it touched for a moment (visual plan, Fase D).
      if(tree)bend+=branchTremor(p.x+(p.dx??0),p.y+(p.dy??0),now)*.055;
      // Boats ride the waves.
      const rides=def.float&&options.wind!==undefined,bob=rides?Math.sin(now/700+p.x*1.7)*(.035+options.wind!*.05)*t:0;
      if(rides)bend+=Math.sin(now/940+p.y)*(.012+options.wind!*.025);
      const turned=bend?{angle:bend,pivot:[(left+dw/2)*t,(p.y+(rides?.5:1))*t] as const}:{};
      /* Depth is the anchor cell, not the lifted picture: a hive hangs in front
         of its canopy (its own band), ordered among hives by the tree it hangs from. */
      const key='p:'+p.id+'@'+p.x+','+p.y+','+(p.dx??0)+','+(p.dy??0),band:Band=propBand(def,p),depth=(p.y+1)*t;
      // A tree rooted outside the fog keeps its canopy over it; rooted inside, the fog hides it.
      const canopy=tree;
      // Tall things throw a soft shadow that turns with the sun; its reach follows the height of the
      // prop (a low tree stays short, a tall one goes farther) and is capped so nothing throws a giant smear.
      const sun=options.sun,tall=band==='standing'&&!def.float&&def.h>=2,reach=Math.min(2.4,.55+def.h*.22);
      if(tall){
        // A short soft contact shadow at the foot, always there: the sun shadow on the ground turns with the sun.
        const cw=dw*t*.74,ch=t*.17;
        list('flat',depth-.0005,{key:'ct:'+key,x:(left+dw/2)*t-cw/2,y:depth-ch*.62,w:cw,h:ch,picture:shadowArt(),alpha:alpha*.26});
        if(sun){const w=dw*t*.62*sun.length*reach;list('flat',depth,{key:'sh:'+key,x:(left+dw/2)*t-w/2+sun.dx*w*.35,y:depth-t*.36,w,h:t*.46,picture:shadowArt(),alpha:alpha*sun.alpha*.8});}
      }
      // Warm light of a fire close by touches the small things beside it; trees keep their own silhouette.
      const warm=band==='standing'&&!tree?byFire(p.x,p.y):0;
      /* A tree right at the fog's edge is listed in two halves at the front row: the base
         stays in the standing band, under the fog billowing out over it, and only the canopy
         half carries the canopy flag that lifts it over the fog. Same pivot, so the wind
         bends both halves as one tree. */
      const split=tree&&options.fogFronts?fogCanopySplit(options.fogFronts,p.x,p.y+(p.dy??0),top):undefined;
      // Which art this is, for the relief (normal maps): the sheet itself or one frame of it.
      const wholeArt=def.x===0&&def.y===0&&def.w===(image.columns??1)&&def.h===(image.rows??1);
      const art=wholeArt?image.id:image.id+'#'+def.x+','+def.y+','+def.w+','+def.h;
      const emit=(suffix:string,picture:HTMLImageElement,crop:readonly [number,number,number,number],alpha:number,depthOff:number,extra:Partial<WorldItem>={})=>{
        if(split===undefined){list(band,depth+depthOff,{key:key+suffix,x:left*t,y:top*t+bob,w:dw*t,h:dh*t,picture,crop:[...crop],alpha,...extra,...turned});return;}
        const frac=(split-top)/dh,sy=Math.max(1,Math.min(crop[3]-1,Math.round(crop[3]*frac))),uh=dh*t*frac;
        list(band,depth+depthOff,{key:key+suffix+':base',x:left*t,y:top*t+bob+uh,w:dw*t,h:dh*t-uh,picture,crop:[crop[0],crop[1]+sy,crop[2],crop[3]-sy],alpha,...extra,canopy:false,dusk:'body',...turned});
        /* The canopy rises over the fog; its lowest rows melt into the mist in a few soft steps, instead of
           ending in a straight cut at the fog line (creator's note, 31/12/2026). Only trees at the fog front
           get these strips, so the cost stays on a handful of trees. */
        const edge=Math.min(sy,Math.max(2,Math.round(ts*1.2))),step=Math.max(1,Math.round(edge/4)),fade=Math.min(sy,step*4),solid=sy-fade;
        if(solid>0)list(band,depth+depthOff+.0004,{key:key+suffix+':copa',x:left*t,y:top*t+bob,w:dw*t,h:dh*t*(solid/crop[3]),picture,crop:[crop[0],crop[1],crop[2],solid],alpha,...extra,canopy:true,overFog:true,...turned});
        const mistSteps=[.78,.5,.28,.12];
        for(let k=0;k<mistSteps.length;k++){
          const from=solid+k*step,to=k===mistSteps.length-1?sy:Math.min(sy,from+step);
          if(to<=from)continue;
          list(band,depth+depthOff+.0004,{key:key+suffix+':nevoa'+k,x:left*t,y:top*t+bob+dh*t*(from/crop[3]),w:dw*t,h:dh*t*((to-from)/crop[3]),picture,crop:[crop[0],crop[1]+from,crop[2],to-from],alpha:alpha*mistSteps[k],...extra,canopy:true,overFog:true,...turned});
        }
      };
      emit('',img,[(def.x+frame*def.w)*ts,def.y*ts,def.w*ts,def.h*ts],nightImg?alpha*(1-lit):alpha,0,{art,...canopy?{canopy,dusk:'canopy' as const}:band==='standing'?{dusk:'body' as const}:{},...warm>0?{warmth:warm}:{}});
      if(nightDef&&nightImg&&lit>.01)emit(':night',nightImg,[(nightDef.x+propFrame(nightDef,now)*nightDef.w)*ts,nightDef.y*ts,nightDef.w*ts,nightDef.h*ts],alpha*lit,.0005);
      if(sunk!==undefined&&!options.far){const hgt=dh*t*sunk;list(band,depth+.002,{key:key+':water',x:left*t,y:(top+dh)*t-hgt,w:dw*t,h:hgt,picture:waterlineArt(),alpha});}
      (options.fruits?.[p.id]??[]).forEach((f,i)=>{const sprite=packImage(f.image);if(!sprite)return;const size=f.size*t,k=size/Math.max(sprite.width,sprite.height);
        list(band,depth+.001,{key:key+':f'+i,x:f.x*t-sprite.width*k/2,y:f.y*t-sprite.height*k/2,w:sprite.width*k,h:sprite.height*k,picture:sprite,alpha,...canopy?{canopy,dusk:'canopy' as const}:{},...turned});});
      return;
    }
    // The same short contact shadow as on the Phaser screen, painted under the standing prop.
    if(!def.ground&&!def.over&&!def.float&&def.h>=2&&p.dy===undefined){const cw=dw*t*.74,ch=t*.17,foot=(p.y+1)*t;g.save();g.globalAlpha=alpha*.26;g.drawImage(shadowArt(),(left+dw/2)*t-cw/2,foot-ch*.62,cw,ch);g.restore();}
    g.save();g.globalAlpha=nightImg?alpha*(1-lit):alpha;
    if(!def.ground)spriteShade(tree);
    if(hit){const cx=(left+dw/2)*t,cy=(p.y+1)*t;g.translate(cx,cy);g.rotate(Math.sin(performance.now()/38)*.022);g.translate(-cx,-cy);}
    g.drawImage(img,(def.x+frame*def.w)*ts,def.y*ts,def.w*ts,def.h*ts,left*t,top*t,dw*t,dh*t);
    if(sunk!==undefined&&!options.far){const hgt=dh*t*sunk,wx=left*t,wy=(top+dh)*t-hgt,gw=dw*t;g.fillStyle='rgba(34,90,136,.72)';g.fillRect(wx,wy,gw,hgt);g.fillStyle='rgba(238,249,255,.85)';g.fillRect(wx,wy,gw,Math.max(1,t*.05));}
    /* Lit art is the light itself: it emerges from the silhouette, not into it. */
    if(nightDef&&nightImg&&lit>.01){g.filter='none';g.globalAlpha=alpha*lit;g.drawImage(nightImg,(nightDef.x+propFrame(nightDef,performance.now())*nightDef.w)*ts,nightDef.y*ts,nightDef.w*ts,nightDef.h*ts,left*t,top*t,dw*t,dh*t);g.globalAlpha=alpha;if(!def.ground)spriteShade(tree);}
    for(const f of options.fruits?.[p.id]??[]){const sprite=packImage(f.image);if(sprite){const size=f.size*t,k=size/Math.max(sprite.width,sprite.height);g.drawImage(sprite,f.x*t-sprite.width*k/2,f.y*t-sprite.height*k/2,sprite.width*k,sprite.height*k);}}
    g.restore();
  };
  const defOf=(p:{pack:string;prop:string})=>packDefs.get(p.pack)?.get(p.prop);
  const nearProps=options.indexed&&view&&s.packProps?propsNear(s.packProps,view):s.packProps??[];
  {
    // Who walked through the grass a moment ago: one impulse every ~110 ms per walker, kept under a second.
    const keyT=s.materials??s,at=performance.now();
    let trail=grassTrails.get(keyT);if(!trail){trail=[];grassTrails.set(keyT,trail);}
    let last=grassLast.get(keyT);if(!last){last=new Map();grassLast.set(keyT,last);}
    for(const a of options.actors??[])if(a.moving&&!a.hidden){
      if(at-(last.get(a.id)??-1e9)>110){last.set(a.id,at);trail.push({x:a.x,y:a.y,at});}
    }
    while(trail.length>48||(trail.length&&at-trail[0].at>700))trail.shift();
  }
  let fireCells:Set<string>|undefined;
  const isFire=(x:number,y:number)=>(fireCells??=new Set(nearProps.filter(p=>defOf(p)?.effect==='fire').map(p=>p.x+','+p.y))).has(x+','+y);
  if(!(s.hiddenLayers??[]).includes('detalhes'))for(const p of nearProps)if(seen(p.x,p.y)&&defOf(p)?.ground)drawPackProp(p);
  {
    const order=s.layerOrder??['terreno','detalhes','objetos','acima'];
    for(const id of order){
      if((s.hiddenLayers??[]).includes(id))continue;
      if(id==='detalhes')layer(s.details,false);
      else if(id==='acima')layer(s.above,true);
      else {const custom=(s.customLayers??[]).find(l=>l.id===id);if(custom)layer(custom.tiles,order.indexOf(id)>order.indexOf('objetos'));}
    }
  }
  if(options.grid&&!options.far){g.strokeStyle='#211d3a2e';for(let x=0;x<=s.width;x++){g.beginPath();g.moveTo(x*t,0);g.lineTo(x*t,s.height*t);g.stroke();}for(let y=0;y<=s.height;y++){g.beginPath();g.moveTo(0,y*t);g.lineTo(s.width*t,y*t);g.stroke();}}
  /* The marked areas lie under whatever stands. */
  type Zone=NonNullable<DrawOptions['zones']>[number];
  const drawZone=(z:Zone)=>{
    const x=z.x*t+2,y=z.y*t+2,w=z.w*t-4,h=z.h*t-4;
    const art=z.image?packImage(z.image):undefined;
    // Unfinished plots are actual scenery, not the selection overlay used to place a blueprint.
    if(z.kind==='site'&&art){g.drawImage(art,z.x*t,z.y*t,z.w*t,z.h*t);return;}
    g.save();g.fillStyle=z.kind==='ok'?'#4fd67a66':z.kind==='bad'?'#e5533f66':'#c99a5fb0';g.beginPath();g.roundRect(x,y,w,h,t*.25);g.fill();
    g.lineWidth=Math.max(2,t*.08);g.strokeStyle=z.kind==='site'?'#6b4428':'#fff';if(z.kind!=='site')g.setLineDash([t*.22,t*.16]);g.stroke();
    if(art){
      // A faded preview standing on the footprint; red when it cannot go there.
      const wide=z.w*t,tall=wide*art.naturalHeight/art.naturalWidth;
      g.globalAlpha=.78;if(z.kind==='bad')g.filter='grayscale(1) sepia(1) hue-rotate(-50deg) saturate(7)';
      g.drawImage(art,z.x*t,(z.y+z.h)*t-tall,wide,tall);
    }else{g.font=`${t*.7}px system-ui`;g.fillStyle='#fff';g.fillText(z.icon,x+w/2,y+h/2);}
    g.restore();
  };
  (options.zones??[]).forEach((z,i)=>{
    if(z.construction){
      if(!seen(z.x+z.w/2,z.y+z.h/2,Math.max(z.w,z.h)+4))return;
      const x=z.x*t,y=z.y*t,w=z.w*t,h=z.h*t,root='construction:'+z.construction+':'+(z.id??i);
      // The exact same modular pictures feed the Phaser item list and the editor preview.
      const piece=(key:string,picture:HTMLCanvasElement|HTMLImageElement,px:number,py:number,pw:number,ph:number,alpha=1,depth=0)=>{
        if(listed)list('under',10+depth,{key:root+':'+key,x:px,y:py,w:pw,h:ph,picture,alpha,version:0,keep:true});
        else{g.save();g.globalAlpha=alpha;g.imageSmoothingEnabled=false;g.drawImage(picture,px,py,pw,ph);g.restore();}
      };
      const art=z.image?packImage(z.image):undefined;
      const preview=(alpha:number,invalid=false)=>{
        if(!art)return;
        const tall=w*art.naturalHeight/art.naturalWidth;
        // A red ghost when invalid; otherwise the original sprite is unmodified.
        const pic=invalid?stamp('bad-construction:'+w+':'+tall+':'+z.image,w,tall,on=>{
          on.filter='grayscale(1) sepia(1) hue-rotate(-48deg) saturate(5)';on.drawImage(art,0,0,w,tall);
        }):art;
        piece('preview',pic,x,y+h-tall,w,tall,alpha,2);
      };
      if(z.construction==='placement'){
        piece('grid',placementTexture(z.w,z.h,t,z.kind==='bad'),x,y,w,h,1,1);
        if(art)preview(.58,z.kind==='bad');
        else if(z.icon)piece('sign',siteTexture('sign',t,t,0),x+w/2-t*.30,y+h/2-t*.30,t*.60,t*.60,.55,2);
      }else{
        const progress=z.progress??0,custom=z.siteImage?packImage(z.siteImage):undefined;
        // Preserve authored site art as a faint ground accent rather than a solid carpet.
        if(custom)piece('custom-ground',custom,x,y,w,h,.18,0);
        const parts=sitePieces(z.w,z.h,progress,!!z.paid);
        if(sitePhase(progress)>=3)preview(.48);
        parts.forEach((p,n)=>{
          const foreground=p.kind==='bar'||p.kind==='sign',edge=p.kind==='stake'||p.kind.startsWith('rope');
          const depth=foreground?5:edge?4:p.kind==='soil'?1:3;
          piece(p.kind+':'+n,siteTexture(p.kind,p.w*t,p.h*t,progress),x+p.x*t,y+p.y*t,p.w*t,p.h*t,p.kind==='soil'?.35:1,depth);
        });
      }
      return;
    }
    if(!listed)return drawZone(z);
    const art=z.image?packImage(z.image):undefined,up=art?Math.max(0,z.w*t*art.naturalHeight/art.naturalWidth-z.h*t):0;
    const picture=stamp(['zone',z.kind,z.w,z.h,t,z.icon,art?z.image:''].join(':'),z.w*t,z.h*t+up,on=>{
      const back=g;g=on;on.textAlign='center';on.textBaseline='middle';on.translate(-z.x*t,up-z.y*t);drawZone(z);g=back;
    });
    list('under',i,{key:'z:'+i,x:z.x*t,y:z.y*t-up,w:z.w*t,h:z.h*t+up,picture,version:0,keep:true});
  });
  const label=(text:string,cx:number,cy:number)=>{g.font=`700 ${Math.max(9,t*.28)}px Nunito,system-ui`;g.lineWidth=3;g.strokeStyle='#211d3a';g.fillStyle='#fff';g.strokeText(text,cx,cy);g.fillText(text,cx,cy);g.lineWidth=1;};
  const actors:Actor[]=(options.actors??s.entities as Actor[]).filter(a=>!a.hidden).map(a=>options.actorsAlpha!==undefined?{...a,alpha:options.actorsAlpha}:a);
  // Everything standing on the ground is drawn back to front by the y of its feet.
  const standing:{y:number;draw():void}[]=[];
  for(const h of options.houses??[]){const parts=houseParts(h.house,h.x,h.y,t,h.door),key='h:'+h.x+','+h.y;
    /* The house throws the same soft ellipse as a tree, turning with the sun. */
    const sun=options.sun;
    if(sun){const w=HOUSE_GROUND.w*t*.72*sun.length,depth=(h.y+HOUSE_BODY.y+HOUSE_BODY.h)*t;
      if(listed)list('flat',depth,{key:'sh:'+key,x:(h.x+HOUSE_GROUND.w/2)*t-w/2+sun.dx*w*.35,y:depth-t*.42,w,h:t*.62,picture:shadowArt(),alpha:sun.alpha*.8});
      else{g.save();g.globalAlpha=sun.alpha*.8;g.drawImage(shadowArt(),(h.x+HOUSE_GROUND.w/2)*t-w/2+sun.dx*w*.35,depth-t*.42,w,t*.62);g.restore();}}
    /* A house right at the water leaves a very soft dark smudge on it (docs/WEATHER.md): colour and
       light only, cell by cell where there is water, never a mirror image and never over land. */
    if(seaRulesOf(project)&&!options.far){
      const mat=s.materials,W=s.width,H=s.height,wet=(x:number,y:number)=>x>=0&&y>=0&&x<W&&y<H&&/:(agua|rio|lago|lagoa)$/.test(mat?.[y*W+x]??'');
      for(let dy=0;dy<2;dy++)for(let cx=0;cx<HOUSE_GROUND.w;cx++){
        const x=h.x+cx,y=h.y+HOUSE_GROUND.h+dy;if(!wet(x,y))continue;
        const wob=Math.sin(performance.now()/900+x*1.3+y*.7)*.06,px=(x+.5+wob)*t,py=(y+.55)*t,wid=t*(.92-dy*.2),hgt=t*.3,alpha=.15-dy*.05,key2='hr:'+key+':'+x+','+y;
        if(listed)list('flat',(y+1)*t,{key:key2,x:px-wid/2,y:py-hgt/2,w:wid,h:hgt,picture:shadowArt(),alpha});
        else{g.save();g.globalAlpha=alpha;g.drawImage(shadowArt(),px-wid/2,py-hgt/2,wid,hgt);g.restore();}
      }
    }
    /* On the Phaser screen each piece of the house is a sprite of its own, and says which art it is
       (its normal map, when the project has one, hangs on that name). */
    const sprites=(band:Band,depth:number,id:string,bits:ReturnType<typeof parts.floor>)=>bits.forEach((b,n)=>list(band,depth,{key:id+':'+n,x:b.x,y:b.y,w:b.w,h:b.h,picture:b.art,version:0,keep:true,...b.name?{art:b.name}:{},...band==='standing'?{dusk:b.dusk??'body' as const}:{}}));
    if(listed)sprites('under',100,key+':f',parts.floor());else parts.ground(g);parts.standing.forEach((p,i)=>standing.push({y:p.y,draw(){
    if(!listed){g.save();spriteShade();p.draw(g);g.restore();return;}
    sprites('standing',p.y,key+':'+i,p.bits());
  }}));}
  const packPropIds=new Set(nearProps.map(p=>p.id));
  const types=[...new Set((s.objects??[]).map(o=>o.type))].sort();
  for(const o of (s.objects??[]).filter(o=>seen(o.x,o.y)&&!isTagged(o)&&!packPropIds.has(o.id)))standing.push({y:(o.y+.8)*t,draw(){
    if(!listed)return paint();
    if(!seen(o.x,o.y))return;
    const color=objectColors[types.indexOf(o.type)%objectColors.length]!,cooling=!!options.cooling?.[o.id];
    list('standing',(o.y+.8)*t,{key:'o:'+o.id,x:o.x*t,y:o.y*t,w:t,h:t,version:0,keep:true,alpha:cooling?.5:1,dusk:'body',
      picture:stamp('obj:'+color+':'+t,t,t,on=>{const back=g;g=on;box(color);g=back;})});
    function paint(){
    g.globalAlpha=options.cooling?.[o.id]?.5:1;
    g.save();spriteShade();g.translate(o.x*t,o.y*t);box(objectColors[types.indexOf(o.type)%objectColors.length]!);g.restore();g.globalAlpha=1;
  }
    function box(color:string){g.fillStyle=color;g.strokeStyle='#211d3a';g.lineWidth=2;g.beginPath();g.roundRect(t*.18,t*.18,t*.64,t*.64,6);g.fill();g.stroke();g.lineWidth=1;}
  }});
  for(const [n,e] of (options.extras??[]).entries())standing.push({y:(e.y-e.h/2+.5)*t,draw(){
    const img=imageOf({image:e.image});if(!img.complete||!img.naturalWidth)return;
    /* A loose picture on the water rides it like a floating prop: it rises
       and leans, the lean on a slower wave. No wind, no movement. */
    const bob=floatBob(performance.now(),options.wind,n*2);
    const x=(e.x+.5-e.w/2)*t,y=(e.y+.5-e.h/2)*t+bob.dy*t;
    const pivot=[x+e.w*t/2,y+e.h*t*.72] as const;
    if(listed)list('standing',(e.y-e.h/2+.5)*t,{key:'x:'+n+':'+e.image.slice(-40),x,y,w:e.w*t,h:e.h*t,picture:img,dusk:'body',...bob.angle?{angle:bob.angle,pivot}:{}});
    else{g.save();spriteShade();if(bob.angle){g.translate(pivot[0],pivot[1]);g.rotate(bob.angle);g.drawImage(img,x-pivot[0],y-pivot[1],e.w*t,e.h*t);}
    else g.drawImage(img,x,y,e.w*t,e.h*t);g.restore();}
  }});
  for(const p of s.props??[]){
    const set=sets.get(p.tileset);if(!set||!seen(p.x,p.y,Math.max(6,p.w,p.h)))continue;
    const line=(p.y+p.base)*t;
    standing.push({y:line,draw(){
      // Fade a stamp while a character is hidden behind it: smooth, never a jump.
      const hiding=actors.some(a=>a.x+.5>p.x&&a.x+.5<p.x+p.w&&(a.y+.5)*t<line&&a.y+.5>p.y);
      const hovered=p.h>=2&&!!options.pointer&&pointInBounds(options.pointer,{left:p.x,top:p.y,w:p.w,bottom:p.y+p.h});
      const alpha=occlusionFade.alpha('s:'+s.id+':'+p.tileset+':'+p.index+'@'+p.x+','+p.y,occluderTarget(hovered,hiding),performance.now());
      const paint=()=>{
      g.save();spriteShade();g.globalAlpha=alpha;
      for(let dy=0;dy<p.h;dy++)for(let dx=0;dx<p.w;dx++)drawTile(g,set,p.index+dy*set.columns+dx,(p.x+dx)*t,(p.y+dy)*t,t);
      g.globalAlpha=1;g.restore();
      };
      if(!listed)return paint();
      // Each cell of the stamp is a sprite; cells with the same tile share the picture.
      const image=imageOf({image:set.image});
      for(let dy=0;dy<p.h;dy++)for(let dx=0;dx<p.w;dx++){
        const index=p.index+dy*set.columns+dx;
        list('standing',line,{key:'s:'+p.tileset+':'+p.index+'@'+p.x+','+p.y+':'+dx+','+dy,x:(p.x+dx)*t,y:(p.y+dy)*t,w:t,h:t,alpha,version:0,keep:true,
          picture:stamp('set:'+p.tileset+':'+index+':'+t+(image.complete?'':':wait'),t,t,on=>drawTile(on,set,index,0,0,t)),dusk:'body'});
      }
    }});
  }
  for(const p of nearProps){
    perf.propsScanned++;
    const def=defOf(p);if(!def||def.ground||!seen(p.x,p.y))continue;
    /* A tree under the mouse fades right down so whoever is behind it can be
       seen and clicked; a tree or building hiding someone fades a little.
       Everything else never enters the fade helper. */
    const alphaOf=()=>{
      const tree=isTreeProp(def),building=def.category==='construcao';
      if(!tree&&!building)return 1;
      const bounds=propDrawBounds(def,p.x+(p.dx??0),p.y+(p.dy??0));
      const hovered=tree&&!!options.pointer&&pointInBounds(options.pointer,bounds);
      const hiding=actors.some(a=>a.x+.5>bounds.left&&a.x+.5<bounds.left+bounds.w&&a.y+.5>bounds.top&&a.y+.5<p.y+1);
      return occlusionFade.alpha((tree?'t:':'c:')+s.id+':'+p.id+'@'+p.x+','+p.y,
        occluderTarget(hovered,hiding,building?.45:undefined),performance.now());
    };
    if(p.dy!==undefined&&!listed)hanging.push(()=>drawPackProp(p,alphaOf()));
    else if(def.over&&!listed)over.push(()=>drawPackProp(p,alphaOf()));else standing.push({y:(p.y+1)*t,draw(){
      drawPackProp(p,alphaOf());
      if(def.effect!=='fire')return;
      const cook=actors.find(a=>a.workVisual?.motion==='stir'&&a.workTarget?.x===p.x&&a.workTarget.y===p.y&&!a.moving);
      const sprite=def.frames>1;
      if(listed)fireOnStage(p,cook,sprite);else if(!sprite)drawFire(g,t,p,cook,packImage);
    }});
  }
  /** Flames and smoke are particles of the screen; the pot and the spoon are sprites. */
  function fireOnStage(p:{x:number;y:number},cook:Actor|undefined,sprite:boolean){
    const cx=(p.x+.5)*t,base=(p.y+.82)*t,depth=(p.y+1)*t+.002,rim=base-t*.6,key='fire:'+p.x+','+p.y;
    world!.fires.push({key,x:cx,y:base,tile:t,depth,cooking:!!cook,sprite});
    if(!cook)return;
    // The pot shows up empty, takes the food, then boils.
    const stage=(cook.progress??0)<.15?0:(cook.progress??0)<.45?1:2,pot=propArt(project,project.settings?.campfire?.pot[stage]),img=pot&&packImage(pot.src);
    if(pot&&img){const [bx,by,bw,bh]=pot.box,size=t*.78;list('standing',depth+.001,{key:key+':pot',x:cx-size/2,y:base-size*1.04,w:size,h:size,picture:img,crop:[bx+propFrame(pot.def,performance.now())*bw,by,bw,bh],dusk:'body'});}
    else list('standing',depth+.001,{key:key+':pot',x:cx-t*.32,y:rim-t*.12,w:t*.64,h:t*.5,picture:potArt(t),version:0,keep:true,dusk:'body'});
    const spoon=cook.workVisual?.image&&packImage(cook.workVisual.image),turn=(performance.now()%900)/900*Math.PI*2;
    if(spoon){const w=t*.2,h=w*spoon.height/spoon.width;list('standing',depth+.002,{key:key+':spoon',x:cx+Math.cos(turn)*t*.13-w/2,y:rim+Math.sin(turn)*t*.04-h*.8,w,h,picture:spoon});}
  }
  /** Eating and working, as sprites around the character (the same movements as `doing`). */
  function doingOnStage(e:Actor,depth:number,alpha:number){
    const key='do:'+e.id,add=(id:string,order:number,item:Omit<WorldItem,'key'|'band'|'depth'>)=>list('standing',depth+order,{...item,key:key+':'+id,alpha:(item.alpha??1)*alpha,dusk:'dusk' in item?item.dusk:'body'});
    const kept={version:0,keep:true};
    if(e.heldLight){
      // Held beside the body, swinging a little while walking; dark glass
      // while the fault has it out, never invisible in the hand.
      const side=e.facing==='left'?-1:1,sway=e.moving?Math.sin(performance.now()/280)*.035:0;
      const x=(e.x+.5+side*.36+sway)*t,y=(e.y+.34+Math.abs(sway)*.6)*t,size=t*.42;
      const img=e.heldLight.image?packImage(e.heldLight.image):undefined;
      const picture=img??bitten({icon:e.heldLight.icon},0);
      add('held-light',.004,{x:x-size/2,y:y-size/2,w:size,h:size,picture,
        alpha:.55+.45*Math.min(1,e.heldLight.strength??1),angle:sway*2.4,pivot:[x,y-t*.2],dusk:undefined,...kept});
    }
    if(e.eating){
      const bites=Math.min(3,Math.floor(e.eating.progress*4)),chomp=Math.abs(Math.sin(performance.now()/110)),size=t*.8*(1-bites*.12);
      const x=(e.x+.5)*t,y=(e.y+.62)*t-t*.06*chomp,plate=e.eating.plate?packImage(e.eating.plate):undefined;
      if(plate)add('plate',.001,{x:x-t*.42,y:(e.y+.62)*t-t*.3,w:t*.84,h:t*.84,picture:plate,...kept});
      add('food',.002,{x:x-size/2,y:y-size/2,w:size,h:size,picture:bitten(e.eating,bites),...kept});
      for(let i=0;i<4;i++){const fall=(performance.now()/420+i/4)%1;add('crumb'+i,.003,{x:x+(i-1.5)*t*.13,y:y+size*.3+fall*t*.3,w:t*.05,h:t*.05,picture:crumbArt(),alpha:1-fall,...kept});}
    }
    if(!e.workVisual||!e.workTarget)return;
    const dx=e.workTarget.x-e.x,dy=e.workTarget.y-e.y,len=Math.hypot(dx,dy)||1;
    const ux=dx/len,uy=dy/len,cx=(e.x+.5+ux*.38)*t,cy=(e.y+.3+uy*.3)*t;
    const phase=(performance.now()%600)/600,tool=e.workVisual.image&&packImage(e.workVisual.image),stir=e.workVisual.motion==='stir';
    if(tool&&!stir){
      const w=t*.44,h=w*tool.height/tool.width,angle=e.workVisual.motion==='strike'?-1.15+Math.sin(phase*Math.PI*2)*.9:.25+Math.sin(phase*Math.PI*2)*.12;
      if(e.workVisual.motion==='strike'){
        // Held by the handle, at the hand; behind the body when striking away from the camera.
        const [gx,gy]=e.workVisual.grip??[.15,.85],left=ux<0,big=t*.56,bh=big*tool.height/tool.width;
        const hx=(e.x+.5+(left?-.16:.16))*t,hy=(e.y+.38)*t,rest=Math.atan2((.5-gy)*bh,(.5-gx)*big),turn=swing(performance.now()).aim*Math.PI/180-rest;
        add('tool',uy<-.5?-.0005:.004,{x:hx-(left?1-gx:gx)*big,y:hy-gy*bh,w:big,h:bh,picture:tool,pivot:[hx,hy],flip:left,angle:left?-turn:turn});
      }else add('tool',.004,{x:cx-w/2,y:cy-h/2,w,h,picture:tool,pivot:[cx,cy],flip:ux<0,angle:ux<0?-angle:angle});
    }
    const drops=e.workVisual.particles&&packImage(e.workVisual.particles);
    if(stir&&!isFire(e.workTarget!.x,e.workTarget!.y)){
      const px=(e.workTarget.x+.5)*t,py=(e.workTarget.y+.3)*t,turn=phase*Math.PI*2;
      if(tool){const w=t*.2,h=w*tool.height/tool.width;add('spoon',.005,{x:px+Math.cos(turn)*t*.16-w/2,y:py+Math.sin(turn)*t*.07-h*.75,w,h,picture:tool});}
      if(drops)for(let i=0;i<3;i++){const rise=(performance.now()/900+i/3)%1,w=t*(.2+rise*.22);add('steam'+i,.006,{x:px+Math.sin(rise*5+i*2)*t*.12-w/2,y:py-t*.3-rise*t*.8,w,h:w,picture:drops,alpha:1-rise});}
    }else if(drops&&!stir){const w=t*.17,h=w*drops.height/drops.width;add('drop',.005,{x:cx+ux*t*.23-w/2,y:cy+phase*t*.4+uy*t*.15,w,h,picture:drops,alpha:1-phase*.65});}
  }
  // Walking characters carry no model id, so it is looked up on the maps.
  const entityModel=new Map<string,string|undefined>();
  for(const m of [s,project.scene,...project.maps??[]])for(const e of m.entities)if(!entityModel.has(e.id))entityModel.set(e.id,e.model);
  const characterById=new Map((project.characters??[]).map(c=>[c.id,c]));
  const modelOf=(id:string)=>characterById.get(entityModel.get(id)??'');
  for(const e of actors)standing.push({y:((e as {depth?:number}).depth??e.y+.5)*t,draw(){
    if(!listed)return person();
    if(seen(e.x,e.y,4))sprite();
    /** The figure is a Phaser sprite of its own sheet; only what it is doing is still painted. */
    function sprite(){
      const depth=((e as {depth?:number}).depth??e.y+.5)*t,box={x:(e.x-1.5)*t,y:(e.y-2.5)*t,w:t*4,h:t*4};
      const model=modelOf(e.id),sheet=model?.sprite,motion=e.moving?(e.actionMotion==='tired'?'tired':'walk'):(e.actionMotion==='tired'?'sad':e.actionMotion??'idle'),found=sheet&&clipFor(sheet,motion,e.facing??'down'),img=sheet&&imageOf(sheet);
      // Without art (or before it loads) the whole figure is painted as before.
      if(!model||!sheet||!found||!img?.complete||!img.naturalWidth)return own('a:'+e.id,'standing',depth,box,undefined,person);
      const px=(e.x+.5)*t,py=(e.y+.5)*t,strike=found.clip.id.startsWith('work-')&&!!e.workVisual&&e.workVisual.motion==='strike',phase=(performance.now()%600)/600,first=sheet.frames[found.clip.frames[strike?(phase<.12?0:phase<.62?1:2):0]??found.clip.frames[0]],size=e.scale??1,alpha=(e as {alpha?:number}).alpha;
      let w=first.w*model.scale*size,h=first.h*model.scale*size,x=px-w*sheet.anchor.x,y=py-h*sheet.anchor.y;
      let crop:[number,number,number,number]=[first.x,first.y,first.w,first.h],cut=false;
      if(e.clip){
        // Only part of the figure shows (going through a door, into the water).
        const l=Math.max(x,e.clip.x*t),r=Math.min(x+w,(e.clip.x+e.clip.w)*t),u=Math.max(y,e.clip.y*t),d=Math.min(y+h,(e.clip.y+e.clip.h)*t);
        if(r<=l||d<=u)return;
        const kx=first.w/w,ky=first.h/h;crop=[first.x+Math.round((l-x)*kx),first.y+Math.round((u-y)*ky),Math.max(1,Math.round((r-l)*kx)),Math.max(1,Math.round((d-u)*ky))];
        x=l;y=u;w=r-l;h=d-u;cut=true;
      }else{
        if(e.id===options.held)list('standing',depth-.002,{key:'ah:'+e.id,x:px-t*.49,y:(e.y+.45)*t-t*.23,w:t*.98,h:t*.46,picture:heldArt(),alpha});
        const sun=options.sun,wide=t*.44*size*(sun?.length??1);
        list('standing',depth-.001,{key:'as:'+e.id,x:px-wide/2+(sun?.dx??0)*wide*.3,y:py-t*.04*size-t*.08*size,w:wide,h:t*.16*size,picture:shadowArt(),alpha:(alpha??1)*(sun?.alpha??1)});
      }
      // The body goes with the blow: leans into it and squashes, feet where they are.
      let tilt=e.angle??0;
      if(!cut&&!e.moving&&e.workVisual?.motion==='strike'&&e.workTarget&&!found.clip.id.startsWith('work-')){
        const s=swing(performance.now()),wide=w*(1+.08*s.squash),tall=h*(1-.11*s.squash);
        tilt+=s.lean*(e.workTarget.x<e.x?-1:1);w=wide;h=tall;x=px-w*sheet.anchor.x;y=py-h*sheet.anchor.y;
      }
      const frames=found.clip.frames.map(i=>{const f=sheet.frames[i];return [f.x,f.y,f.w,f.h] as const;});
      list('standing',depth,{key:'a:'+e.id,x,y,w,h,picture:img,crop,alpha,flash:!!e.flash,dusk:'body',warmth:byFire(e.x,e.y),
        ...!cut&&!strike&&frames.length>1?{play:{frames,fps:found.clip.fps}}:{},...tilt?{angle:tilt*Math.PI/180,pivot:[px,py] as const}:{}});
      doingOnStage(e,depth,alpha??1);
    }
    function person(){
    g.save();if((e as any).alpha!==undefined)g.globalAlpha=(e as any).alpha;
    if(e.clip){g.beginPath();g.rect(e.clip.x*t,e.clip.y*t,e.clip.w*t,e.clip.h*t);g.clip();}
    if(e.flash)g.filter='brightness(1.9) saturate(1.3)';else spriteShade();
    if(e.angle||e.scale){const x=(e.x+.5)*t,y=(e.y+.5)*t;g.translate(x,y);g.rotate((e.angle??0)*Math.PI/180);g.scale(e.scale??1,e.scale??1);g.translate(-x,-y);}
    figure();
    doing();
    g.restore();
    }
    function doing(){
    if(e.heldLight){
      const side=e.facing==='left'?-1:1,sway=e.moving?Math.sin(performance.now()/280)*.035:0;
      const x=(e.x+.5+side*.36+sway)*t,y=(e.y+.34+Math.abs(sway)*.6)*t,size=t*.42;
      const img=e.heldLight.image?packImage(e.heldLight.image):undefined;
      g.save();g.filter='none';g.globalAlpha*=.55+.45*Math.min(1,e.heldLight.strength??1);
      g.translate(x,y);g.rotate(sway*2.4);
      g.drawImage(img??bitten({icon:e.heldLight.icon},0),-size/2,-size/2,size,size);g.restore();
    }
    if(e.eating){
      // The food is held in front of the body and loses a piece at each bite.
      const bites=Math.min(3,Math.floor(e.eating.progress*4)),chomp=Math.abs(Math.sin(performance.now()/110)),size=t*.8*(1-bites*.12);
      const x=(e.x+.5)*t,y=(e.y+.62)*t-t*.06*chomp,plate=e.eating.plate?packImage(e.eating.plate):undefined;
      if(plate)g.drawImage(plate,x-t*.42,(e.y+.62)*t-t*.3,t*.84,t*.84);
      g.drawImage(bitten(e.eating,bites),x-size/2,y-size/2,size,size);
      g.fillStyle='#8a5a2b';
      for(let i=0;i<4;i++){const fall=(performance.now()/420+i/4)%1;g.globalAlpha=1-fall;g.fillRect(x+(i-1.5)*t*.13,y+size*.3+fall*t*.3,t*.05,t*.05);}
      g.globalAlpha=1;
    }
    if(e.workVisual&&e.workTarget){
      const dx=e.workTarget.x-e.x,dy=e.workTarget.y-e.y,len=Math.hypot(dx,dy)||1;
      const ux=dx/len,uy=dy/len,cx=(e.x+.5+ux*.38)*t,cy=(e.y+.3+uy*.3)*t;
      const phase=(performance.now()%600)/600,tool=e.workVisual.image&&packImage(e.workVisual.image);
      const stir=e.workVisual.motion==='stir';
      if(tool&&!stir){
        const w=t*.44,h=w*tool.height/tool.width;
        g.save();g.translate(cx,cy);if(ux<0)g.scale(-1,1);
        g.rotate(e.workVisual.motion==='strike'?-1.15+Math.sin(phase*Math.PI*2)*.9:.25+Math.sin(phase*Math.PI*2)*.12);g.drawImage(tool,-w/2,-h/2,w,h);g.restore();
      }
      const drops=e.workVisual.particles&&packImage(e.workVisual.particles);
      if(stir&&!isFire(e.workTarget!.x,e.workTarget!.y)){
        // The spoon goes round inside the pot and the steam rises from it.
        const px=(e.workTarget.x+.5)*t,py=(e.workTarget.y+.3)*t,turn=phase*Math.PI*2;
        if(tool){const w=t*.2,h=w*tool.height/tool.width;g.drawImage(tool,px+Math.cos(turn)*t*.16-w/2,py+Math.sin(turn)*t*.07-h*.75,w,h);}
        if(drops)for(let i=0;i<3;i++){const rise=(performance.now()/900+i/3)%1,w=t*(.2+rise*.22);g.save();g.globalAlpha*=1-rise;g.drawImage(drops,px+Math.sin(rise*5+i*2)*t*.12-w/2,py-t*.3-rise*t*.8,w,w);g.restore();}
      }else if(drops&&!stir){const w=t*.17,h=w*drops.height/drops.width;g.globalAlpha*=1-phase*.65;g.drawImage(drops,cx+ux*t*.23-w/2,cy+phase*t*.4+uy*t*.15,w,h);}
    }
    }
    function figure(){
    const cx=(e.x+.5)*t,cy=(e.y+.2)*t;
    // The selected one has a ring at its feet, drawn under the figure.
    if(e.id===options.held){
      g.beginPath();g.ellipse(cx,(e.y+.45)*t,t*.44,t*.18,0,0,Math.PI*2);
      g.lineWidth=t*.11;g.strokeStyle='#211d3a99';g.stroke();g.lineWidth=t*.05;g.strokeStyle='#ffc94d';g.lineWidth=t*.07;g.stroke();g.lineWidth=1;
    }
    g.fillStyle='#211d3a55';g.beginPath();g.ellipse(cx,(e.y+.46)*t,t*.22,t*.08,0,0,Math.PI*2);g.fill();
    const model=modelOf(e.id);
    if(model&&drawCharacter(g,model,cx,(e.y+.5)*t,e.facing??'down',!!e.moving)){
      return;
    }
    g.beginPath();g.arc(cx,cy,t*.3,0,Math.PI*2);g.fillStyle='#ffd9b0';g.fill();
    g.lineWidth=e.id===options.selected?4:2;g.strokeStyle=e.id===options.selected?'#ffc94d':'#211d3a';g.stroke();g.lineWidth=1;
  }}});
  standing.sort((a,b)=>a.y-b.y).forEach(x=>x.draw());
  // Scenery that has just been consumed tips around its original base and fades.
  for(const fx of options.propFx??[]){
    const q=Math.max(0,Math.min(1,(performance.now()-fx.started)/900));if(q>=1)continue;
    // Falls faster and faster, hits the ground, hops once and lies still before fading.
    const hop=(q-.6)/.25,lean=q<.6?(q/.6)**2:hop<1?1-Math.sin(hop*Math.PI)*.1:1,fade=q>.82?(1-q)/.18:1;
    const p=fx.source,pack=packs.get(p.pack),def=pack?.props.find(d=>d.id===p.prop),im=pack?.images.find(d=>d.id===def?.image);
    if(!pack||!def||!im)continue;const img=packImage(im.src);if(!img)continue;
    const {left,bottom,w:dw,h:dh}=propDrawBounds(def,p.x,p.y),ts=pack.tileSize;
    if(fx.kind){
      // The tent shrinks into its owner, or grows out of them into its place.
      const e=q*q*(3-2*q),scale=fx.kind==='pack'?1-e*.88:.12+e*.88;
      const who=options.actors?.find(x=>x.id===fx.owner);
      const cx=(left+dw/2)*t,cy=(bottom-dh/2)*t;
      const ox=who?(who.x+.5)*t:cx,oy=who?(who.y+.45)*t:cy;
      const x=fx.kind==='pack'?cx+(ox-cx)*e:ox+(cx-ox)*e,y=fx.kind==='pack'?cy+(oy-cy)*e:oy+(cy-oy)*e;
      const alpha=fx.kind==='pack'&&q>.8?(1-q)/.2:1;
      if(listed){list('over',y+dh*t*scale/2,{key:'tent:'+fx.kind+':'+p.x+','+p.y,x:x-dw*t*scale/2,y:y-dh*t*scale/2,w:dw*t*scale,h:dh*t*scale,picture:img,crop:[def.x*ts,def.y*ts,def.w*ts,def.h*ts],alpha,canopy:def.h>=2,dusk:def.h>=2?'canopy':'body'});continue;}
      g.save();g.globalAlpha=alpha;spriteShade(def.h>=2);
      g.drawImage(img,def.x*ts,def.y*ts,def.w*ts,def.h*ts,x-dw*t*scale/2,y-dh*t*scale/2,dw*t*scale,dh*t*scale);g.restore();
      continue;
    }
    if(listed){
      const px=(left+dw/2)*t,py=bottom*t;
      list('over',py,{key:'fall:'+p.x+','+p.y,x:px-dw*t/2,y:py-dh*t,w:dw*t,h:dh*t,picture:img,crop:[def.x*ts,def.y*ts,def.w*ts,def.h*ts],alpha:fade,canopy:def.h>=2,dusk:def.h>=2?'canopy':'body',angle:fx.direction*lean*Math.PI*.47,pivot:[px,py]});
      continue;
    }
    g.save();spriteShade(def.h>=2);g.translate((left+dw/2)*t,bottom*t);g.rotate(fx.direction*lean*Math.PI*.47);
    g.globalAlpha=fade;
    g.drawImage(img,def.x*ts,def.y*ts,def.w*ts,def.h*ts,-dw*t/2,-dh*t,dw*t,dh*t);g.restore();
  }
  over.forEach(f=>{g.save();f();g.restore();});
  hanging.forEach(f=>{g.save();f();g.restore();});
  const ambient=options.ambient??(options.lights?s.light?.ambient:undefined);
  const night=ambient&&ambient.toLowerCase()!=='#ffffff'&&!options.far?ambient:undefined;
  let glow:{key:string;paint:(on:CanvasRenderingContext2D)=>void}|undefined;
  if(night){
    const lampFade=Math.max(0,Math.min(1,options.lampLevel??1)),lamps=[...(options.lamps===false?[]:lampsOf(project,options.indexed?{...s,packProps:nearProps}:s).filter(l=>seen(l.x,l.y,l.radius+1)))
      .map(l=>({...l,strength:(l as {fire?:boolean}).fire?1:lampFade*(options.lampBlink===false?1:lampFlicker((l as {key?:string}).key??l.x+','+l.y,performance.now()))})),
      /* A lantern in the hand is one more warm light, moving with its carrier;
         its strength already carries fade, pulse and the rare fault. */
      ...(options.lamps===false?[]:actors.filter(e=>e.heldLight&&!e.hidden&&seen(e.x,e.y,e.heldLight.radius+1))
        .map(e=>({key:'held:'+e.id,x:e.x+(e.facing==='left'?-.36:.36),y:e.y-.16,color:e.heldLight!.color,
          radius:e.heldLight!.radius,tint:e.heldLight!.color,fire:false,halo:e.heldLight!.halo,
          strength:Math.max(0,Math.min(1.15,e.heldLight!.strength??1))})))]
      .filter(l=>l.strength>.01);
    const area={x:view?.x??0,y:view?.y??0,w:view?.w??s.width,h:view?.h??s.height};
    // A warm breath around each flame and lamp; stronger the darker it is.
    // Luminance darkness, so lamps already glow at the red peak of sunset.
    const dark=ambientDarkness(night);
    /* Moonlight: multiplying alone leaves grass a dark green, so a dark blue night also adds a breath of blue.
       At the sunset peak the same additive breath is warm instead — a low golden haze, never a red wash
       (Gui, 01/01/2027: the evening was too red): multiplying blue water alone goes muddy, and the lake
       still has to reflect the sky it sits under. */
    const blue=(parseInt(night.slice(5,7),16)-parseInt(night.slice(1,3),16))/255,moon=Math.min(1,Math.max(0,Math.min(1,blue/.22))*Math.max(0,Math.min(1,(dark-.35)/.3))*(options.fullMoon?1.9:1));
    const ember=duskSilhouette(night),sheen=moon?[Math.round(4*moon*(options.fullMoon?1.6:1)),Math.round(14*moon*(options.fullMoon?1.5:1)),Math.round(52*moon*(options.fullMoon?1.4:1))]:ember>.02?[Math.round(32*ember),Math.round(16*ember),Math.round(8*ember)]:undefined;
    /* Lua cheia: o mesmo pouco de cor a mais, agora na medida do luar que está aceso (a tela do
       Phaser recebe isto como um filtro de cor da câmera). */
    const saturate=options.fullMoon?Math.min(.16,.14*moon):0;
    const warmth=(on=g,blend:GlobalCompositeOperation=split?'source-atop':'lighter')=>{on.globalCompositeOperation=blend;
      // Only adding: painted on top, a flat colour would cover the picture.
      if(blend==='lighter'&&sheen){on.fillStyle=`rgb(${sheen.join(',')})`;on.fillRect(0,0,s.width*t,s.height*t);}
      for(const l of lamps){if((l as {halo?:boolean}).halo===false)continue;const x=(l.x+.5)*t,y=(l.y+.5)*t,r=l.radius*t*.55,warm=on.createRadialGradient(x,y,0,x,y,r),tint=(l as {tint?:string}).tint,hue=tint?[1,3,5].map(k=>parseInt(tint.slice(k,k+2),16)):null,rgb=hue?hue.map(v=>Math.round(v*255/Math.max(1,...hue))).join(','):'255,150,50';warm.addColorStop(0,'rgba('+rgb+','+((tint?.3:.22)*dark*((l as {strength?:number}).strength??1)).toFixed(3)+')');warm.addColorStop(1,'rgba('+rgb+',0)');on.fillStyle=warm;on.fillRect(x-r,y-r,r*2,r*2);}
      on.globalCompositeOperation='source-over';};
    if(listed&&view){
      const sign=JSON.stringify([night,area,lamps.map(l=>[l.x,l.y,l.radius,l.color,Math.round(l.strength*20)])]);
      const moonlight=sheen?(sheen[0]<<16)|(sheen[1]<<8)|sheen[2]:undefined;
      world!.light={sign,tile:t,area,ambient:night,moon:moonlight,saturate:Math.round(saturate*100)/100,lamps:lamps.map(l=>({x:l.x,y:l.y,radius:l.radius,color:l.color,strength:l.strength})),
        warm:lamps.filter(l=>(l as {halo?:boolean}).halo!==false).map(l=>{const flicker=!!(l as {fire?:boolean}).fire,tint=(l as {tint?:string}).tint,hue=tint?[1,3,5].map(k=>parseInt(tint.slice(k,k+2),16)):null,rgb=hue?hue.map(v=>Math.round(v*255/Math.max(1,...hue))):[255,150,50];
          return {x:(l.x+.5)*t,y:(l.y+.5)*t,r:l.radius*t*.55,color:'#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join(''),alpha:(tint?.3:.22)*dark*Math.min(1,l.strength),flicker};})};
    }
    if(split&&!listed)glow={key:JSON.stringify([dark.toFixed(2),moon.toFixed(2),ember.toFixed(2),lamps.map(l=>[l.x,l.y,l.radius,l.color,Math.round(l.strength*20)])]),paint:on=>warmth(on,'lighter')};
    const layer=options.layers?.light;
    if(listed){/* The screen lights the map itself. */}
    else if(layer){
      // Redrawn only when the light itself changes, not every time somebody takes a step.
      warmth();
      const sign=JSON.stringify([night,area,lamps.map(l=>[l.x,l.y,l.radius,l.color,Math.round(l.strength*20)])]);
      if(layer.dataset.sign!==sign){
        const shade=lightMap(s,night,lamps,area);layer.width=shade.width;layer.height=shade.height;layer.getContext('2d')!.drawImage(shade,0,0);layer.dataset.sign=sign;
      }
    }else{
      const shade=lightMap(s,night,lamps,area);
      g.globalCompositeOperation='multiply';g.imageSmoothingEnabled=true;g.drawImage(shade,area.x*t,area.y*t,area.w*t,area.h*t);
      g.globalCompositeOperation='source-over';g.imageSmoothingEnabled=false;warmth();
    }
  }
  if(listed&&ground){
    if(ground.far){const far=groundFarLayer(project,s,packImage,s.hiddenLayers??[]);
      list('ground',-1,{key:'gfar',x:0,y:0,w:s.width*t,h:s.height*t,picture:far.layer,version:far.version,keep:true,sampling:'smooth'});}
    // Each piece: the water under it first, then the land over it — the same order as one picture.
    // O tamanho é o do mapa (p.w/p.h): pedaço distante nasce menor e perto
    // nasce na escala da tela; a tela mostra sempre neste tamanho.
    for(const p of ground.pieces){
      if(p.water)list('ground',0,{key:'gw:'+p.x+','+p.y,x:p.x,y:p.y,w:p.w,h:p.h,picture:p.water,version:p.waterSerial,keep:true,sampling:ground.level>0?'smooth':'pixel'});
      list('ground',0,{key:'g:'+p.x+','+p.y,x:p.x,y:p.y,w:p.w,h:p.h,picture:p.layer,version:p.serial,keep:true,sampling:ground.level>0?'smooth':'pixel'});
    }
  }
  if(listed)forgetItems(world!);
  /* Things that left the view stay in the pool for a while: one much bigger than the list
     drops what was not listed now. */
  if(pool&&listed&&pool.byKey.size>world!.items.length*2+64)for(const [key,entry] of pool.byKey)if(entry.turn!==pool!.turn)pool!.byKey.delete(key);
  if(split&&!listed&&floor&&ground&&view){
    const sign=[canvas.width,canvas.height,view.x,view.y,view.w,view.h,ground.sign,glow?.key??''].join(';');
    if(floor.dataset.sign!==sign){
      floor.width=canvas.width;floor.height=canvas.height;floor.dataset.sign=sign;
      const under=floor.getContext('2d')!;under.setTransform(floor.width/(view.w*t),0,0,floor.height/(view.h*t),-view.x*t*view.scale,-view.y*t*view.scale);under.imageSmoothingEnabled=false;
      if(ground.far)drawGroundFar(under,project,s,packImage,s.hiddenLayers??[]);
      ground.paint(under);glow?.paint(under);
    }
  }
  if(options.layers){const show=night?'':'none';options.layers.light.style.display=listed?'none':show;options.layers.top.style.display=show;}
  if(options.layers&&night){
    // Everything from here on is read, not lit: it goes above the light, with the same view.
    const top=options.layers.top;if(top.width!==canvas.width)top.width=canvas.width;if(top.height!==canvas.height)top.height=canvas.height;
    const above=top.getContext('2d')!;above.setTransform(1,0,0,1,0,0);above.clearRect(0,0,top.width,top.height);above.setTransform(g.getTransform());
    above.imageSmoothingEnabled=false;above.textAlign='center';above.textBaseline='middle';above.lineWidth=1;g=above;
  }
  for(const e of options.overheads===false?[]:actors){
    const model=modelOf(e.id),sprite=model?.sprite;
    const top=(e.y+.5)*t-(sprite&&model?sprite.frames[0].h*sprite.anchor.y*model.scale:t*.6);
    if(listed){
      const name=options.names!==false&&!options.far?e.name:undefined,badge=e.badge&&!options.far?{icon:e.badge.icon,art:e.badge.image?packImage(e.badge.image):iconImage(e.badge.icon)}:undefined;
      if(seen(e.x,e.y,4)&&(name||badge||e.label))world!.marks.push({key:'m:'+e.id,x:(e.x+.5)*t,y:top,tile:t,name,badge,label:e.label||undefined,progress:e.label||e.badge?e.progress:undefined});
      continue;
    }
    if(options.names!==false&&!options.far)label(e.name,(e.x+.5)*t,top-t*.12);
    if(e.badge&&!options.far){
      const x=(e.x+.5)*t,y=top-t*.52,art=e.badge.image?packImage(e.badge.image):iconImage(e.badge.icon);
      g.fillStyle='#fff';g.strokeStyle='#211d3a';g.lineWidth=2;g.beginPath();g.arc(x,y,t*.27,0,Math.PI*2);g.fill();g.stroke();g.lineWidth=1;
      if(art)g.drawImage(art,x-t*.19,y-t*.19,t*.38,t*.38);else{g.fillStyle='#000';g.font=`${t*.34}px sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(e.badge.icon,x,y+1);g.textBaseline='alphabetic';}
    }
    if(e.label||e.badge){if(e.label)label(e.label,(e.x+.5)*t,top-t*.38);if(e.progress){g.fillStyle='#211d3a';g.fillRect((e.x+.1)*t,top-t*.25,t*.8,5);g.fillStyle='#4fd67a';g.fillRect((e.x+.1)*t,top-t*.25,t*.8*e.progress,5);}}
  }
  for(const bar of options.bars??[]){
    if(listed){world!.marks.push({key:'bar:'+bar.x+','+bar.y,x:bar.x*t,y:bar.y*t-t*.15,tile:t,radial:bar.progress});continue;}
    const x=bar.x*t,y=bar.y*t-t*.15,r=t*.32;g.save();g.textAlign='center';g.textBaseline='middle';
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle='#fff8e7';g.fill();g.lineWidth=t*.11;g.strokeStyle='#211d3a';g.stroke();
    g.beginPath();g.arc(x,y,r,-Math.PI/2,-Math.PI/2+Math.PI*2*bar.progress);g.lineWidth=t*.08;g.strokeStyle='#4fd67a';g.stroke();
    const hammer=iconImage('🔨');
    if(hammer)g.drawImage(hammer,x-r*.55,y-r*.55,r*1.1,r*1.1);
    else{g.font=`${r*1.05}px system-ui`;g.fillStyle='#211d3a';g.fillText('🔨',x,y+1);}
    g.restore();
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
    g.fillStyle='#ffc94d33';g.strokeStyle='#ffc94d';g.lineWidth=3;g.setLineDash([8,6]);
    if(r.points){g.beginPath();r.points.forEach((pt,i)=>i?g.lineTo(pt.x*t,pt.y*t):g.moveTo(pt.x*t,pt.y*t));g.closePath();g.fill();g.stroke();}
    else{g.fillRect(r.x*t,r.y*t,r.width*t,r.height*t);g.strokeRect(r.x*t+1,r.y*t+1,r.width*t-2,r.height*t-2);}
    g.setLineDash([]);
    label(r.id,(r.x+r.width/2)*t,(r.y+.25)*t);
  }
  if(options.links)for(const l of s.links??[]){
    g.strokeStyle='#7ee0ff';g.lineWidth=3;g.strokeRect(l.x*t+3,l.y*t+3,t-6,t-6);label('→ '+l.toScene,(l.x+.5)*t,(l.y+.5)*t);
  }
  if(options.selection){
    const {a,b}=options.selection,x=Math.min(a.x,b.x)*t,y=Math.min(a.y,b.y)*t,w=(Math.abs(a.x-b.x)+1)*t,h=(Math.abs(a.y-b.y)+1)*t;
    const frame=()=>{
      g.fillStyle='#ffd94d66';g.fillRect(x,y,w,h);g.strokeStyle='#211d3a';g.lineWidth=5;g.strokeRect(x+2,y+2,w-4,h-4);
      g.strokeStyle='#ffd94d';g.lineWidth=3;g.setLineDash([10,6]);g.strokeRect(x+2,y+2,w-4,h-4);g.setLineDash([]);
    };
    if(!listed)frame();
    else list('over',1e7,{key:'sel',x,y,w,h,version:0,keep:true,picture:stamp('sel:'+w+'x'+h,w,h,on=>{const back=g;g=on;on.translate(-x,-y);frame();g=back;})});
  }
  g.lineWidth=1;
  /* Where anything else that must stay bright is drawn. */
  return options.layers&&night?options.layers.top:canvas;
}
/** Every light on a map: the ones placed by hand and the ones things give (fire, lamp posts). */
export function lampsOf(project:Project,s:Scene){
  const packs=new Map((project.packs??[]).map(p=>[p.id,new Map(p.props.map(d=>[d.id,d]))]));
  const lit=(s.packProps??[]).flatMap(p=>{const own=packs.get(p.pack)?.get(p.prop),d=own?.night?packs.get(p.pack)?.get(own.night):own,radius=d?.glow??(d?.effect==='fire'?5:0);return radius?[{key:p.pack+':'+p.prop+':'+p.id+'@'+p.x+','+p.y,x:p.x,y:p.y-(d!.effect==='fire'||d!.ground?0:1),color:d!.glowColor??'#dcae72',radius,tint:d!.glowColor,fire:d!.effect==='fire'}]:[];});
  return [...s.light?.points??[],...lit];
}
/** Ambient colour plus point lights, multiplied over the scene by both renderers. */
export function lightMap(s:Scene,ambient:string,lamps:readonly {x:number;y:number;color:string;radius:number;strength?:number}[]=s.light?.points??[],area={x:0,y:0,w:s.width,h:s.height}){
  const t=s.tileSize,shade=document.createElement('canvas');
  // Light is soft, so a few pixels per cell are enough.
  const px=Math.min(12,2048/area.w,2048/area.h);shade.width=Math.max(1,Math.ceil(area.w*px));shade.height=Math.max(1,Math.ceil(area.h*px));
  const c=shade.getContext('2d')!;c.setTransform(px/t,0,0,px/t,-area.x*px,-area.y*px);c.fillStyle=ambient;c.fillRect(area.x*t,area.y*t,area.w*t,area.h*t);c.globalCompositeOperation='lighter';
  for(const l of lamps){
    const x=(l.x+.5)*t,y=(l.y+.5)*t,glow=c.createRadialGradient(x,y,0,x,y,l.radius*t);
    glow.addColorStop(0,l.color);glow.addColorStop(1,'#000000');c.globalAlpha=Math.max(0,Math.min(1,l.strength??1));c.fillStyle=glow;c.fillRect(x-l.radius*t,y-l.radius*t,l.radius*2*t,l.radius*2*t);c.globalAlpha=1;
  }
  return shade;
}
export function cellAt(canvas:Element,event:{clientX:number;clientY:number},scene:Scene):Point&{sx:number;sy:number}{
  const box=canvas.getBoundingClientRect();
  const clamp=(v:number,max:number)=>Math.max(0,Math.min(max-1e-6,v));
  const fx=clamp((event.clientX-box.left)/box.width*scene.width,scene.width),fy=clamp((event.clientY-box.top)/box.height*scene.height,scene.height);
  return {x:Math.floor(fx),y:Math.floor(fy),sx:Math.floor((fx%1)*4),sy:Math.floor((fy%1)*4)};
}
