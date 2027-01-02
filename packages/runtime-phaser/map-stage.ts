/** Phaser screen of the top-down play view. It owns what is seen: one Phaser camera over the map,
 *  in map pixels. While the drawing moves to Phaser in stages, each layer still painted in 2D comes
 *  in as a picture; a native layer replaces its picture without touching the camera or the input. */
import Phaser from 'phaser';
import {iconImage,iconVersion} from './icon-resolver.ts';
import {bandRank,type WorldItem,type Mark,type Fire,type Light} from './world-items.ts';
import {createNight,type Night} from './light-fx.ts';
import {createFires,type Fires} from './fire-fx.ts';
import {createFog,type Fog,type FogLook} from './fog-fx.ts';
import {stagePen,SkyScene,type StagePen,type RainState} from './stage-fx.ts';
import {createGlows,highlightOf,type Glows,type Highlight} from './glow-fx.ts';
import {playerPrefs} from './prefs.ts';
import {renderPixelRatio} from '../core/player-prefs.ts';
import {perf} from '../core/perf.ts';
import {BALLOON_IN_MS,BALLOON_OUT_MS} from '../core/balloons.ts';
import {balloonReduced} from './balloon-motion.ts';
import {duskSilhouette,duskTints,sunRimTint,type LightGrade} from '../core/lighting.ts';
import {customFilter} from './shaders.ts';
import {attachNormal,reliefNormal} from './normal-textures.ts';
import type {Picture as Art} from './pen.ts';
import {areaCapturePlan,visibleCapturePlan,type CapturePlan} from './capture-frame.ts';

export type StageLayer={name:string;blend?:'multiply'|'add';/** Where it sits among the bands of the world. */ depth?:number};
/** Relevo com luz (docs/PHASER.md): a arte que tem material acende com as luzes do mapa.
 *  `materials` vem do jogo (arte → mapa normal já carregado + força); `scale` é o multiplicador do
 *  laboratório/jogo; `radius` e `max` limitam o alcance e quantos sprites acendem ao mesmo tempo. */
export type ReliefLook={scale:number;radius:number;max:number;materials:ReadonlyMap<string,{normal:HTMLImageElement|HTMLCanvasElement;intensity:number}>};
/** Room between bands for the y of every thing inside one. */
const BAND=1e6;
const bands=bandRank;
/** Depth of a picture layer: `n` bands above the ground. */
export const bandDepth=(n:number)=>n*BAND;
/** Part of the map a picture covers, in tiles. */
export type Area={x:number;y:number;w:number;h:number};
export type MapStage={
  readonly ready:boolean;
  /** The picture of a layer was repainted (or only moved). It is uploaded again only when `version` changes. */
  paint(name:string,picture:HTMLCanvasElement,area:Area,version:string|number):void;
  show(name:string,visible:boolean):void;
  /** Everything standing on the map; what is not listed any more leaves the screen. */
  world(items:readonly WorldItem[],group?:string):void;
  /** Names, balloons and bars, always readable over the night and the rain. */
  marks(marks:readonly Mark[]):void;
  /** The fires burning on the map: flames, glow and smoke. */
  fires(list:readonly Fire[],map?:string):void;
  /** Darkness and lamp light; none by day. */
  night(light:Light|undefined):void;
  /** Fog over the closed parts of the map; none when all is open. What stands under it is not seen. */
  fog(look:FogLook|undefined):void;
  /** Stops and resumes what the screen animates by itself. */
  freeze(still:boolean):void;
  /** Sleeps the whole Phaser loop (nothing renders) or wakes it. For a screen
   *  fully covered by something else, like the title over the waiting game. */
  rest(on:boolean):void;
  /** Where effects draw: `air` over the night (fireflies, leaves), `fx` for what happens (loot, fishing, bolt). */
  pen(layer:'air'|'fx'):StagePen|undefined;
  /** A shower, with how strong it is now; without a state it is over. */
  rain(source:object,state?:RainState):void;
  /** The mist of an overcast sky over the whole view. */
  haze(on:boolean,light?:boolean):void;
  /** Shared wind (docs/WIND.md) for the drifting clouds, the slant of the rain and the cloud shadows:
   *  `x`,`y` the world direction, `speed` 0 calm to 1 gale. */
  wind(x:number,speed:number,y?:number):void;
  /** Slow cloud shadows drifting over the land, dimming ground and scenery alike (docs/WEATHER.md).
   *  `strength` 0..1 from the sky and the sun's height; without a look the shadows leave. Never indoors:
   *  the caller simply does not send them there. */
  cloudShadows(look:{strength:number}|undefined):void;
  /** Falling stars of the shower (chuva de estrelas), across the whole view.
   *  `reduced` (motion/weather): fewer stars, no extra flash where they land. */
  meteors(on:boolean,reduced?:boolean):void;
  /** One ambient bolt drawn falling in view at `x`, a fraction of the width. */
  bolt(x:number):void;
  /** A rainbow arc after a daytime rain; it fades by itself after a few seconds. */
  rainbow(on:boolean):void;
  flash(strength:number):void;
  shake(strength:number,ms?:number):void;
  /** Outlines the listed things; what leaves the list goes back to normal. */
  highlight(rules:readonly Highlight[]):void;
  /** 0 by day, 1 in the dead of night: the edges of the screen close in. */
  vignette(amount:number):void;
  /** Relief with light: which art wears which normal map and how strong it reads; undefined turns it off. */
  relief(look:ReliefLook|undefined):void;
  /** Camera grade: selective bloom, GradientMap ramp and weak heat shimmer.
   *  `normalTest` lights one resident with a generated normal map near a fire. */
  grade(look:LightGrade,normalTest?:boolean):void;
  /** Places the camera: `box` is where the whole map sits on the view, in CSS pixels. */
  camera(box:{left:number;top:number;width:number},view:{w:number;h:number},mapTiles:number,tileSize:number):void;
  /** A CaptureFrame photo of one map area, clean of fog, night, marks and outlines:
   *  the bottle's treasure map. Undefined without WebGL; the caller repaints the area first. */
  capture(area:Area,outW:number,outH:number):Promise<HTMLCanvasElement|undefined>;
  /** A CaptureFrame photo of what is on screen now, centre-cropped: the save thumbnail.
   *  The HTML HUD is never in it. Undefined without WebGL. */
  captureVisible(outW:number,outH:number):Promise<HTMLCanvasElement|undefined>;
  /** What the screen is keeping right now: textures it made, things listed and sheets held. */
  stats():{textures:number;things:number;sheets:number};
  destroy():void;
};
type Picture={image:Phaser.GameObjects.Image;key:string;w:number;h:number;version:string|number;source:HTMLCanvasElement;area:Area;visible:boolean};

type Thing={image:Phaser.GameObjects.Sprite;texture:string;frame:string;group:string;/** Its own alpha, and where it stands on the map when the fog may hide it. */ alpha:number;foot?:readonly [number,number];/** Orange from a fire close by. */ warmth?:number;
  /** Art id the item carries (`sheet` or `sheet#x,y,w,h`): what the relief looks up. */ art?:string;
  /** Wears a normal map; `reliefLit` is true while a light is close enough to shape it. */ relief?:boolean;reliefLit?:boolean;
  /** Its depth among the bands, the y of its feet, and where its top is when it is a tree. */ depth:number;footY:number;canopy?:boolean;overFog?:boolean;top?:readonly [number,number];dusk?:'body'|'canopy'|'roof';flash?:boolean;
  /** What the sprite was last told: the list is handed over again many times a second, and
   *  setting a value that is already there is work for nothing. */
  told?:{ox:number;oy:number;x:number;y:number;w:number;h:number;angle:number;flip:boolean;depth:number;alpha:number;visible:boolean;tint:string}};

export function createMapStage(parent:HTMLElement,layers:readonly StageLayer[],onReady:()=>void,pixelArt=true):MapStage{
  const host=document.createElement('div');host.className='map-stage';parent.prepend(host);
  const pictures=new Map<string,Picture>(),hidden=new Set<string>();
  let scene:Phaser.Scene|undefined,tile=32,count=0;
  /** One object per thing on the map, and one texture per sheet or canvas. */
  const things=new Map<string,Thing>();
  const signs=new Map<string,{box:Phaser.GameObjects.Container;sign:string;balloon?:boolean;leaving?:boolean}>();
  let glows:Glows|undefined,highlights:readonly Highlight[]=[],highlighted='[]';
  /** The lighter picture quality leaves the outlines out. */
  const light=(id:string,image:Phaser.GameObjects.Sprite,quality=playerPrefs().quality)=>{
    const rule=quality==='leve'?undefined:highlightOf(highlights,id.slice(id.indexOf('|')+1));
    if(rule)glows??=createGlows(scene!);
    glows?.set(image,rule);
  };
  let sharp=1,still=false,resting=false;
  /** Cloud shadows drifting over the land: one soft tiled mask over the whole map, multiplied over the
   *  ground and the scenery alike. Positioned in the world, so panning never drags the pattern along. */
  let clouds:Phaser.GameObjects.TileSprite|undefined,cloudLook=0,cloudMap=0,cloudDriftX=0,cloudDriftY=0,cloudAir={x:1,y:0,speed:0};
  const CLOUD_KEY='freedom-cloud-shade',CLOUD_SCALE=3;
  const cloudMask=(scene:Phaser.Scene)=>{
    if(scene.textures.exists(CLOUD_KEY))return;
    const c=scene.textures.createCanvas(CLOUD_KEY,512,512)!,g=c.context,h=(n:number)=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
    g.fillStyle='#ffffff';g.fillRect(0,0,512,512);
    // Multi-lobed, irregular patches: each one is a handful of overlapping soft discs, never a plain oval.
    for(let i=0;i<7;i++){
      const cx=74+h(i*3+1)*364,cy=74+h(i*5+2)*364,r=42+h(i*7+3)*54;
      for(let j=0;j<6;j++){
        const a=h(i*11+j)*Math.PI*2,d=h(i*13+j)*r*.75,rr=r*(.5+h(i*17+j)*.55),x=cx+Math.cos(a)*d,y=cy+Math.sin(a)*d;
        const grd=g.createRadialGradient(x,y,0,x,y,rr);
        grd.addColorStop(0,'rgba(38,46,66,.62)');grd.addColorStop(.5,'rgba(38,46,66,.4)');grd.addColorStop(1,'rgba(38,46,66,0)');
        g.fillStyle=grd;g.beginPath();g.arc(x,y,rr,0,Math.PI*2);g.fill();
      }
    }
    c.refresh();
  };
  const tickClouds=(delta:number)=>{
    if(!clouds||still||cloudLook<=.01)return;
    const dt=Math.min(.05,delta/1000),move=cloudAir.speed*tile*.45*dt;
    cloudDriftX+=cloudAir.x*move;cloudDriftY+=cloudAir.y*move;
    clouds.tilePositionX=cloudDriftX/CLOUD_SCALE;clouds.tilePositionY=cloudDriftY/CLOUD_SCALE;
  };
  const sheets=new Map<HTMLImageElement|HTMLCanvasElement,{key:string;w:number;h:number;version:string|number|undefined;users:Set<string>;keep:boolean;ground?:boolean;sampling?:WorldItem['sampling'];filter?:number}>();
  /* Near pixel art uses NEAREST consistently, including fractional zoom.
     Far LOD and the 1px/cell fallback stay smooth. */
  const applyGroundFilter=(t:{key:string;ground?:boolean;sampling?:WorldItem['sampling'];filter?:number})=>{
    if(!scene||!t.ground)return;
    const want=pixelArt&&t.sampling!=='smooth'
      ?Phaser.Textures.FilterMode.NEAREST:Phaser.Textures.FilterMode.LINEAR;
    if(t.filter!==want){t.filter=want;scene.textures.get(t.key).setFilter(want);}
  };
  const textureOf=(item:WorldItem,group:string)=>{
    const source=item.picture;let t=sheets.get(source);
    if(t&&(t.w!==source.width||t.h!==source.height)){scene!.textures.remove(t.key);sheets.delete(source);t=undefined;}
    if(!t){t={key:'thing-'+(++count),w:source.width,h:source.height,version:item.version,users:new Set(),keep:!!item.keep};scene!.textures.addImage(t.key,source as HTMLImageElement);
      sheets.set(source,t);}
    else if(t.version!==item.version){t.version=item.version;scene!.textures.get(t.key).source[0].update();t.filter=undefined;}
    if(item.band==='ground'){t.ground=true;t.sampling=item.sampling;applyGroundFilter(t);}
    t.users.add(group);return t.key;
  };
  const frameOf=(sheet:Phaser.Textures.Texture,crop:readonly [number,number,number,number])=>{
    const name=crop.join();if(!sheet.has(name))sheet.add(name,0,...crop as [number,number,number,number]);return name;
  };
  const clipOf=(texture:string,play:NonNullable<WorldItem['play']>)=>{
    const sheet=scene!.textures.get(texture),frames=play.frames.map(f=>frameOf(sheet,f)),key=texture+':'+play.fps+':'+frames.join(';');
    if(!scene!.anims.exists(key))scene!.anims.create({key,frames:frames.map(frame=>({key:texture,frame})),frameRate:play.fps,repeat:-1});
    return key;
  };
  /** Text stays sharp however close the camera is. */
  const words=(text:string,y:number,size:number,stroke:boolean)=>scene!.add.text(0,y,text,{fontFamily:'Nunito, system-ui',fontSize:size+'px',fontStyle:'bold',color:stroke?'#ffffff':'#211d3a',
    ...stroke?{stroke:'#211d3a',strokeThickness:3}:{}}).setOrigin(.5,.5).setResolution(sharp);
  const sign=(m:Mark)=>{
    const t=m.tile,size=Math.round(Math.max(9,t*.28)),parts:Phaser.GameObjects.GameObject[]=[],g=scene!.add.graphics();parts.push(g);
    if(m.radial!==undefined){
      const r=t*.32;g.fillStyle(0xfff8e7).fillCircle(0,0,r).lineStyle(t*.11,0x211d3a).strokeCircle(0,0,r);
      g.lineStyle(t*.08,0x4fd67a).beginPath().arc(0,0,r,-Math.PI/2,-Math.PI/2+Math.PI*2*m.radial).strokePath();
      const hammer=iconImage('🔨');
      if(hammer)parts.push(scene!.add.image(0,1,textureOf({picture:hammer} as WorldItem,'marks')).setDisplaySize(r*1.1,r*1.1));
      else parts.push(words('🔨',1,Math.round(r*1.05),false));
    }
    if(m.name)parts.push(words(m.name,-t*.12,size,true));
    if(m.badge){
      const y=-t*.52;g.fillStyle(0xffffff).fillCircle(0,y,t*.27).lineStyle(2,0x211d3a).strokeCircle(0,y,t*.27);
      const art=m.badge.art??iconImage(m.badge.icon);
      if(art?.complete&&art.naturalWidth){
        const key=textureOf({picture:art} as WorldItem,'marks');
        parts.push(scene!.add.image(0,y,key).setDisplaySize(t*.38,t*.38));
      }else parts.push(words(m.badge.icon,y,Math.round(t*.34),false));
    }
    if(m.label)parts.push(words(m.label,-t*.38,size,true));
    if(m.progress)g.fillStyle(0x211d3a).fillRect(-t*.4,-t*.25,t*.8,5).fillStyle(0x4fd67a).fillRect(-t*.4,-t*.25,t*.8*m.progress,5);
    return scene!.add.container(0,0,parts).setDepth(bandDepth(8.5));
  };
  class MapScene extends Phaser.Scene{
    create(){scene=this;this.cameras.main.setOrigin(0,0);this.events.on('update',(_time:number,delta:number)=>tickClouds(delta));onReady();}
  }
  const game=new Phaser.Game({type:Phaser.AUTO,parent:host,width:2,height:2,transparent:true,banner:false,autoFocus:false,
    scale:{mode:Phaser.Scale.NONE},fps:{limit:playerPrefs().frameLimit},audio:{noAudio:true},
    // Mouse, touch, keys and controller are read by the page: the HUD on top is HTML.
    input:{keyboard:false,mouse:false,touch:false,gamepad:false},scene:MapScene});
  /** Things under the fog are not seen; while it lifts they come out with it. A tree rooted
   *  outside the fog keeps its canopy over it where the canopy reaches in — split at the edge,
   *  only the canopy half rises over the fog and the base stays under it; rooted inside, it
   *  is hidden like everything else. Away from the fog a tree keeps its ordinary depth, so
   *  whoever stands in front of it still draws in front. */
  const veil=(t:Thing)=>{
    const cover=t.foot&&mist?mist.cover(...t.foot):0,alpha=t.alpha*(1-cover),visible=alpha>0,told=t.told;
    if(!told){t.image.setAlpha(alpha).setVisible(visible);}
    else{if(told.alpha!==alpha){t.image.setAlpha(alpha);told.alpha=alpha;}if(told.visible!==visible){t.image.setVisible(visible);told.visible=visible;}}
    if(t.canopy){const depth=mist&&cover<.5&&(t.overFog||t.top&&mist.cover(...t.top)>.5)?bandDepth(6.7)+t.footY:t.depth;
      if(!told)t.image.setDepth(depth);else if(told.depth!==depth){t.image.setDepth(depth);told.depth=depth;}}
  };
  let veiled=0;
  /* Dusk on the sprites themselves, over and above the ambient colour that already tints
   * the ground: at the red peak bodies, trunks and houses fall nearly to silhouette
   * against the burning water and sand, with a floor of colour left so they stay
   * readable; a canopy keeps a red rim of last light on top (gradient tint).
   * Strength and tints come from the core, shared with every consumer. */
  let dusk=0,rim:{side:number;strength:number}={side:0,strength:0};
  const pack=(c:readonly number[])=>(c[0]!<<16)|(c[1]!<<8)|c[2]!;
  const mixRgb=(a:readonly number[],b:readonly number[],f:number)=>a.map((v,i)=>Math.round(v+(b[i]!-v)*f));
  const shade=(t:Thing)=>{
    // The tint is remembered by its name: saying the same colour again is work for nothing.
    const told=t.told,same=(key:string)=>{if(!told)return true;if(told.tint===key)return false;told.tint=key;return true;};
    if(t.flash){if(!same('flash'))return;t.image.setTint(0x777766).setTintMode(Phaser.TintModes.ADD);return;}
    /* A lamp is shaping this sprite through its normal map: the light does the shading, so no dusk
       silhouette or fire tint is painted on top of it. */
    if(t.reliefLit){if(!same('relief'))return;t.image.setTintMode(Phaser.TintModes.MULTIPLY);t.image.clearTint();return;}
    /* clearTint alone leaves the ADD mode behind, and adding white paints the
       sprite solid pale blue/white for good. Always restore multiply first,
       so the end (or interruption) of a flash returns the original colours,
       at any game speed. */
    if(t.warmth){const c=[255,168,96].map(v=>Math.round(255+(v-255)*t.warmth!)),colour=(c[0]<<16)|(c[1]<<8)|c[2];
      if(!same('warm'+colour))return;t.image.setTintMode(Phaser.TintModes.MULTIPLY).setTint(colour);return;}
    /* Low sun rim (docs/WEATHER.md): the edge turned to the sun keeps warm light while the far side
       falls into the dusk. Only canopies and roofs carry it, and only while sunRim is up (morning and
       sunset, hardly anything in rain). It is the canopy's own gradient tint, moved onto the lit side:
       never a neon outline, and in plain daylight it stays a soft warm/cool split. */
    const edged=t.dusk==='canopy'||t.dusk==='roof',k=rim.strength;
    if(!t.dusk||(!dusk&&(!edged||k<=.03))){
      if(!same('none'))return;t.image.setTintMode(Phaser.TintModes.MULTIPLY);t.image.clearTint();return;
    }
    const tints=duskTints(dusk),body=dusk?tints.body:[255,255,255],top=dusk?tints.canopyTop:[255,255,255];
    if(edged&&k>.03){
      const rimCol=dusk?mixRgb(tints.canopyTop,[240,198,140],k*.6):sunRimTint(k),farTint=dusk?mixRgb(tints.body,[20,17,20],k*.5):[210,220,238];
      const lit=mixRgb(dusk?tints.body:[255,255,255],rimCol,k),far=mixRgb(dusk?tints.body:[255,255,255],farTint,k),farTop=mixRgb(dusk?tints.canopyTop:[255,255,255],farTint,k*.6),side=mixRgb(far,lit,.5);
      const corners=(rim.side>0?[farTop,lit,far,side]:[lit,farTop,side,far]).map(pack),key='rim'+(rim.side>0?'r':'l')+corners.join('.');
      if(!same(key))return;
      t.image.setTintMode(Phaser.TintModes.MULTIPLY).setTint(corners[0]!,corners[1]!,corners[2]!,corners[3]!);
      return;
    }
    if(edged){const topC=pack(top),bodyC=pack(body);if(!same('canopy'+topC+'.'+bodyC))return;t.image.setTintMode(Phaser.TintModes.MULTIPLY).setTint(topC,topC,bodyC,bodyC);}
    else if(dusk>.02&&k>.03){
      /* Silhueta com luz de cima: o que está de pé fica preto e só o canto virado para o sol do
         poente guarda a luz quente — em cima, do lado de onde ela vem. Nunca acende o lado errado:
         o canto de baixo, longe do sol, é o mais escuro. */
      const rimCol=mixRgb(tints.canopyTop,[240,198,140],k*.6),escuro=mixRgb(body,[20,17,20],.35);
      const claro=mixRgb(body,rimCol,k*.8),meio=mixRgb(body,rimCol,k*.42);
      const corners=(rim.side>0?[meio,claro,escuro,meio]:[claro,meio,meio,escuro]).map(pack),key='sombra'+(rim.side>0?'r':'l')+corners.join('.');
      if(!same(key))return;
      t.image.setTintMode(Phaser.TintModes.MULTIPLY).setTint(corners[0]!,corners[1]!,corners[2]!,corners[3]!);
    }
    else{const bodyC=pack(body);if(!same('body'+bodyC))return;t.image.setTintMode(Phaser.TintModes.MULTIPLY).setTint(bodyC);}
  };
  const sky=new SkyScene(),pens=new Map<string,StagePen>();
  let vignette:Phaser.Filters.Vignette|undefined,burning:Fires|undefined,dark:Night|undefined,mist:Fog|undefined;
  let bloom:Phaser.Filters.ParallelFilters|undefined,gradient:Phaser.Filters.GradientMap|undefined,heatFx:Phaser.Filters.Controller|undefined,gradeKind='';
  /* Full-moon colour: one camera colour filter, awake only while the moon lights the map. */
  let moonFx:Phaser.Filters.ColorMatrix|undefined,moonSat=0;
  let lastFires:readonly Fire[]=[],normalLit='',fireLight:Phaser.GameObjects.Light|undefined;
  const normalDone=new Set<string>();
  /* GradientMap ramps: shadows take the mood colour, highlights stay warm/bright.
     Alpha is low, so this tints by brightness instead of repainting the art. */
  const ramps:Record<string,[number,number,number][]>={
    night:[[0x16223c,0,0],[0x33455f,.35,.45],[0x93a5c0,.7,.75],[0xffe2b0,1,1]],
    dusk:[[0x1d1a26,0,0],[0x5c4a54,.35,.45],[0xd9a184,.7,.75],[0xffe6c8,1,1]],
    dawn:[[0x1c1830,0,0],[0x6b4a5e,.35,.45],[0xd98a7a,.7,.75],[0xfff0d8,1,1]],
    heat:[[0x54401a,0,0],[0xc79a3a,.35,.45],[0xffd95e,.7,.75],[0xfff3c4,1,1]]};
  /* A bevel normal from the sprite's own alpha, for the one-resident test:
     the side facing a fire catches its light, the other side falls off. */
  const bevelNormal=(source:HTMLImageElement|HTMLCanvasElement)=>{
    const w=source.width,h=source.height,c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d')!;g.drawImage(source,0,0);
    let data:ImageData;try{data=g.getImageData(0,0,w,h);}catch{return undefined;}
    const alpha=(x:number,y:number)=>x<0||y<0||x>=w||y>=h?0:data.data[(y*w+x)*4+3]/255;
    const out=g.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const dx=alpha(x-2,y)-alpha(x+2,y),dy=alpha(x,y-2)-alpha(x,y+2),i=(y*w+x)*4;
      out.data[i]=128+dx*90;out.data[i+1]=128+dy*90;out.data[i+2]=255;out.data[i+3]=255;
    }
    g.putImageData(out,0,0);return c;
  };
  const lightOneResident=(on:boolean)=>{
    if(!scene||game.renderer.type!==Phaser.WEBGL)return;
    if(!on){if(normalLit){things.get(normalLit)?.image.setLighting(false);normalLit='';}fireLight?.setVisible(false);return;}
    // The first resident on screen is the test subject, nobody else changes.
    const entry=[...things].find(([id,t])=>id.startsWith('world|a:')&&t.image.visible);
    if(!entry)return;
    const [id,thing]=entry;
    if(normalLit&&normalLit!==id)things.get(normalLit)?.image.setLighting(false);
    if(!normalDone.has(thing.texture)){
      normalDone.add(thing.texture);
      const source=scene.textures.get(thing.texture).getSourceImage() as HTMLImageElement|HTMLCanvasElement;
      const normal=source?.width?bevelNormal(source):undefined;
      if(normal&&!scene.textures.get(thing.texture).dataSource.length){try{attachNormal(scene,thing.texture,normal);}catch{/* size mismatch: skip the test */}}
    }
    if(!scene.textures.get(thing.texture).dataSource.length)return;
    scene.lights.enable();scene.lights.setAmbientColor(0xffffff);
    thing.image.setLighting(true);normalLit=id;
    const fire=lastFires[0];
    if(fire){
      fireLight??=scene.lights.addLight(0,0,260,0xffb36b,1.1);
      fireLight.setVisible(true).setPosition((fire.x+.5)*fire.tile,(fire.y+.5)*fire.tile);
    }else fireLight?.setVisible(false);
  };
  /* ---- Relief with light (normal maps) --------------------------------------------
     Generic on purpose: the game says which art wears which normal map and how strong; the stage
     keeps Phaser lights for the lamps of the night (fires, lanterns, the held one), puts the
     intensity-flattened map on the texture of that art once, and lights only the sprites close to
     a lamp, up to a ceiling — the cost stays with what is actually lit on screen. */
  let relief:ReliefLook|undefined,reliefLights:Phaser.GameObjects.Light[]=[],reliefKey='',reliefTick=0,reliefLit=0;
  const dressed=new WeakMap<Phaser.Textures.Texture,{normal:unknown;strength:number}>();
  const reliefMaterial=(art?:string)=>art&&relief?relief.materials.get(art):undefined;
  const dressRelief=(thing:Thing)=>{
    const material=reliefMaterial(thing.art);thing.relief=false;
    if(!material||!relief||!scene)return;
    const strength=Math.max(0,Math.min(3,material.intensity*relief.scale));
    const normal=reliefNormal(material.normal,strength);
    const texture=scene.textures.get(thing.texture),done=dressed.get(texture);
    if(done&&done.normal===normal&&done.strength===strength){thing.relief=true;return;}
    try{attachNormal(scene,thing.texture,normal);dressed.set(texture,{normal,strength});thing.relief=true;}catch{/* size mismatch: no relief */}
  };
  /** The lamps of the night as real lights: colour, radius and strength, capped to what the card takes. */
  const syncReliefLights=(light?:Light)=>{
    if(!scene||!relief||!light||game.renderer.type!==Phaser.WEBGL){reliefLights.forEach(l=>l.setVisible(false));reliefKey='';return;}
    const key=light.sign+':'+relief.radius;
    if(key===reliefKey)return;
    reliefKey=key;
    scene.lights.enable();
    // Ambient keeps the sprite's own colour and only the lamps shape the relief; the night layer
    // (light-fx) still multiplies the pool of light over it, so the two do not fight for darkness.
    const base=[1,3,5].map(i=>parseInt(light.ambient.slice(i,i+2),16));
    scene.lights.setAmbientColor((base.map(v=>Math.round(v*.5+120)) as [number,number,number]).reduce((hex,v)=>(hex<<8)|v,0));
    const lamps=[...light.lamps].filter(l=>(l.strength??1)>.05).sort((a,b)=>(b.strength??1)-(a.strength??1)).slice(0,6);
    for(let i=0;i<6;i++){
      let lamp=reliefLights[i];
      if(!lamp){lamp=scene.lights.addLight(0,0,1,0xffffff,1);reliefLights.push(lamp);}
      const l=lamps[i];
      if(!l){lamp.setVisible(false);continue;}
      const rgb=parseInt(l.color.slice(1,7),16);
      lamp.setVisible(true).setColor(rgb).setIntensity(Math.max(0,Math.min(2,l.strength??1)))
        .setRadius(l.radius*light.tile*relief.radius).setPosition((l.x+.5)*light.tile,(l.y+.5)*light.tile);
    }
  };
  /** Lights the relief sprites within reach of a lamp; the rest stay on the plain tinted pipeline. */
  const lightRelief=(force=false)=>{
    if(!scene||!relief)return;
    const now=performance.now();
    if(!force&&now-reliefTick<140)return;
    reliefTick=now;
    const lamps=reliefLights.filter(l=>l.visible);
    let lit=0;
    for(const thing of things.values()){
      const reach=thing.relief&&lamps.length>0&&lit<relief.max;
      let on=false;
      if(reach){
        const img=thing.image;
        on=lamps.some(l=>Math.hypot(img.x-l.x,img.y-l.y)<=l.radius);
        if(on)lit++;
      }
      if(on!==!!thing.reliefLit||force){
        thing.reliefLit=on;
        if(thing.image.setLighting(!!on)===undefined){/* Canvas/sem WebGL: ignora */}else{shade(thing);veil(thing);}
      }
    }
    reliefLit=lit;
  };
  const fit=(p:Picture)=>p.image.setPosition(p.area.x*tile,p.area.y*tile).setDisplaySize(p.area.w*tile,p.area.h*tile).setVisible(p.visible);
  /* CaptureFrame photos. One reusable capture object, shown for a single render at a depth
     chosen by the caller: below the fog and the night for a clean map picture, above them
     (but below the marks) for a thumbnail of the moment. Captures queue, because an area
     capture borrows the camera and must give it back exactly as it found it. */
  let captureObject:Phaser.GameObjects.CaptureFrame|undefined,capturing=false;
  let captureQueue:Promise<unknown>=Promise.resolve();
  const CAPTURE_KEY='freedom-capture-frame';
  const takePhoto=(plan:CapturePlan,clean:boolean)=>new Promise<HTMLCanvasElement|undefined>(resolve=>{
    if(!scene||game.renderer.type!==Phaser.WEBGL)return resolve(undefined);
    const camera=scene.cameras.main;
    const before={scrollX:camera.scrollX,scrollY:camera.scrollY,zoom:camera.zoom,
      x:camera.x,y:camera.y,width:camera.width,height:camera.height,force:camera.forceComposite};
    const oldHighlights=highlights;
    let done=false;
    const finish=(canvas?:HTMLCanvasElement)=>{
      if(done)return;done=true;
      captureObject?.setVisible(false);
      camera.setViewport(before.x,before.y,before.width,before.height).setZoom(before.zoom)
        .setScroll(before.scrollX,before.scrollY).setForceComposite(before.force);
      if(clean&&oldHighlights.length){highlights=oldHighlights;highlighted=JSON.stringify(oldHighlights);
        for(const [id,t] of things)light(id,t.image);}
      capturing=false;resolve(canvas);
    };
    try{
      capturing=true;
      if(clean&&oldHighlights.length){highlights=[];highlighted='[]';for(const [id,t] of things)light(id,t.image);}
      captureObject??=scene.add.captureFrame(CAPTURE_KEY);
      captureObject.setDepth(bandDepth(clean?6.4:8.4)).setVisible(true);
      camera.setForceComposite(true);
      if(plan.zoom!==undefined)camera.setViewport(0,0,game.scale.width,game.scale.height)
        .setZoom(plan.zoom).setScroll(plan.scrollX!,plan.scrollY!);
      const rendered=()=>{
        window.clearTimeout(timer);
        try{
          const key='freedom-capture-out-'+(++count);
          const out=scene!.textures.addDynamicTexture(key,plan.out.w,plan.out.h);
          if(!out)return finish(undefined);
          const scaleX=plan.out.w/plan.crop.w,scaleY=plan.out.h/plan.crop.h;
          out.stamp(CAPTURE_KEY,undefined,-plan.crop.x*scaleX,-plan.crop.y*scaleY,
            {originX:0,originY:0,scaleX,scaleY});
          out.render();
          out.snapshot(image=>{
            scene!.textures.remove(key);
            if(!(image instanceof HTMLImageElement)||!image.naturalWidth)return finish(undefined);
            const canvas=document.createElement('canvas');canvas.width=plan.out.w;canvas.height=plan.out.h;
            canvas.getContext('2d')!.drawImage(image,0,0,plan.out.w,plan.out.h);
            finish(canvas);
          });
        }catch{finish(undefined);}
      };
      const timer=window.setTimeout(()=>{game.events.off(Phaser.Core.Events.POST_RENDER,rendered);finish(undefined);},600);
      game.events.once(Phaser.Core.Events.POST_RENDER,rendered);
    }catch{finish(undefined);}
  });
  const queuePhoto=(make:()=>Promise<HTMLCanvasElement|undefined>)=>{
    const run=captureQueue.then(make,make);
    captureQueue=run.catch(()=>undefined);
    return run;
  };
  return {
    get ready(){return !!scene;},
    pen(layer){
      if(!scene)return;
      let p=pens.get(layer);
      if(!p){
        const group='pen-'+layer;
        p=stagePen(scene,bandDepth(layer==='air'?8:8.7),(picture:Art)=>textureOf({picture,keep:true} as WorldItem,group),(key,crop)=>frameOf(scene!.textures.get(key),crop),(x,y)=>!!mist&&mist.cover(x,y)>.5,
          /* Prado vivo (Fase G): a camada GPU das folhas fica entre a sombra no chão (banda
             'flat') e o que se põe em cima do chão (banda 'under'); o que está de pé cobre as folhas. */
          bandDepth(1.5));
        pens.set(layer,p);
      }
      return p;
    },
    rain(source,state){if(!scene)return;if(!game.scene.getScene('sky'))game.scene.add('sky',sky,true);sky.rain(source,state);},
    /** Shared wind for the drifting clouds and the slant of the rain (docs/WIND.md); `x` is the screen direction. */
    wind(x,speed,y=0){
      cloudAir={x,y,speed:Math.max(0,Math.min(1,speed))};
      if(!scene||(!speed&&!game.scene.getScene('sky')))return;
      if(!game.scene.getScene('sky'))game.scene.add('sky',sky,true);
      sky.windAt(x,speed);
    },
    cloudShadows(look){
      cloudLook=Math.max(0,Math.min(1,look?.strength??0));
      if(!scene)return;
      if(cloudLook<=.01){clouds?.setVisible(false);return;}
      if(!clouds){
        cloudMask(scene);
        clouds=scene.add.tileSprite(0,0,Math.max(1,cloudMap),Math.max(1,cloudMap),CLOUD_KEY).setOrigin(0,0)
          .setDepth(bandDepth(6.2)).setBlendMode(Phaser.BlendModes.MULTIPLY).setTileScale(CLOUD_SCALE,CLOUD_SCALE);
      }
      if(cloudMap&&(clouds.width!==cloudMap||clouds.height!==cloudMap))clouds.setSize(cloudMap,cloudMap);
      clouds.setVisible(true).setAlpha(.22*cloudLook);
    },
    haze(on,light){
      if(!scene||(!on&&!game.scene.getScene('sky')))return;
      if(!game.scene.getScene('sky'))game.scene.add('sky',sky,true);sky.haze(on,still,light);
    },
    flash(strength){if(scene&&!game.scene.getScene('sky'))game.scene.add('sky',sky,true);sky.flash(strength);},
    meteors(on,reduced){if(!scene||(!on&&!game.scene.getScene('sky')))return;if(!game.scene.getScene('sky'))game.scene.add('sky',sky,true);sky.meteorsOn(on,reduced);},
    bolt(x){if(scene&&!game.scene.getScene('sky'))game.scene.add('sky',sky,true);sky.bolt(x);},
    rainbow(on){if(!scene||(!on&&!game.scene.getScene('sky')))return;if(!game.scene.getScene('sky'))game.scene.add('sky',sky,true);sky.rainbow(on);},
    shake(strength,ms=600){scene?.cameras.main.shake(ms,strength);},
    highlight(rules){
      const next=JSON.stringify(rules);if(!scene||next===highlighted||game.renderer.type!==Phaser.WEBGL)return;
      highlighted=next;highlights=rules;for(const [id,t] of things)light(id,t.image);
    },
    vignette(amount){
      /* A vinheta da noite é um escurecer de canto, não um foco: com raio .9 e força .35 ela virava
         uma poça de luz parada no meio da tela (Gui, 02/01/2027: não acompanhava o lampião da Mira).
         Raio maior e um terço da força: os cantos escurecem de leve e o mapa fica parelho. */
      if(!scene||game.renderer.type!==Phaser.WEBGL)return;
      vignette??=scene.cameras.main.filters.external.addVignette(.5,.5,1.05,0,0x060c2c);
      vignette.strength=.12*amount;vignette.active=amount>0;
    },
    grade(look,normalTest){
      if(!scene||game.renderer.type!==Phaser.WEBGL)return;
      const list=scene.cameras.main.filters.external;
      if(look.grade!=='none'&&look.gradeAmount>0){
        gradient??=list.addGradientMap({alpha:0,dither:true});
        if(gradeKind!==look.grade){gradeKind=look.grade;const bands=ramps[look.grade];gradient.ramp.setBands(bands.map(([color,start],i)=>({colorStart:color,colorEnd:bands[i+1]?.[0]??color,start,end:bands[i+1]?.[1]??1})));}
        gradient.alpha=look.gradeAmount;gradient.active=true;
      }else if(gradient)gradient.active=false;
      if(look.bloom>0){
        if(!bloom){bloom=list.addParallelFilters();bloom.top.addThreshold(.72,1);bloom.top.addBlur(0,2,2,1.1);bloom.blend.blendMode=Phaser.BlendModes.ADD;}
        bloom.blend.amount=look.bloom;bloom.active=true;
      }else if(bloom)bloom.active=false;
      if(look.shimmer>0){
        heatFx??=list.add(customFilter(scene,scene.cameras.main,'heat',look.shimmer));
        (heatFx as unknown as {strength:number}).strength=look.shimmer;heatFx.active=true;
      }else if(heatFx)heatFx.active=false;
      // The rim of the low sun on canopies and roofs: reshade only when it really moves.
      const next=look.rim??{side:0,strength:0};
      if(next.side!==rim.side||Math.abs(next.strength-rim.strength)>.02){rim=next;for(const t of things.values())if(t.dusk==='canopy'||t.dusk==='roof')shade(t);}
      lightOneResident(!!normalTest&&(look.grade==='night'||look.grade==='dusk'||look.grade==='dawn'));
    },
    paint(name,source,area,version){
      if(!scene||!source.width||!source.height)return;
      let p=pictures.get(name);
      if(!p||p.w!==source.width||p.h!==source.height||p.source!==source){
        // The texture takes the size of the canvas when it is created, so a new size is a new texture.
        const key='layer-'+name+'-'+(++count);
        scene.textures.addImage(key,source as unknown as HTMLImageElement);
        const at=layers.findIndex(l=>l.name===name),depth=layers[at]?.depth??at;
        if(p){p.image.setTexture(key);scene.textures.remove(p.key);Object.assign(p,{key,w:source.width,h:source.height,source,version});}
        else{
          const image=scene.add.image(0,0,key).setOrigin(0,0).setDepth(depth);
          const blend=layers[at]?.blend;if(blend)image.setBlendMode(blend==='add'?Phaser.BlendModes.ADD:Phaser.BlendModes.MULTIPLY);
          p={image,key,w:source.width,h:source.height,source,version,area,visible:!hidden.has(name)};pictures.set(name,p);
        }
      }else if(p.version!==version){p.version=version;scene.textures.get(p.key).source[0].update();}
      p.area=area;fit(p);
    },
    show(name,visible){
      if(visible)hidden.delete(name);else hidden.add(name);
      const p=pictures.get(name);if(p&&p.visible!==visible){p.visible=visible;p.image.setVisible(visible);}
    },
    world(items,group='world'){
      if(!scene)return;
      const listed=new Set<string>();
      for(const t of sheets.values())t.users.delete(group);
      const quality=playerPrefs().quality;
      items.forEach((item,order)=>{
        if(!item.picture.width||!item.picture.height)return;
        const texture=textureOf(item,group),sheet=scene!.textures.get(texture);
        const frame=item.crop?frameOf(sheet,item.crop):'__BASE';
        const id=group+'|'+item.key;
        let thing=things.get(id);
        if(!thing){thing={image:scene!.add.sprite(0,0,texture,frame),texture,frame,group,alpha:1,depth:0,footY:0,
          told:{ox:NaN,oy:NaN,x:NaN,y:NaN,w:NaN,h:NaN,angle:NaN,flip:false,depth:NaN,alpha:1,visible:true,tint:''}};things.set(id,thing);}
        const image=thing.image,told=thing.told!;
        if(item.play){
          const key=clipOf(texture,item.play);
          if(image.anims.getName()!==key||!image.anims.isPlaying){image.play(key);if(still)image.anims.pause();}
          Object.assign(thing,{texture,frame:''});
        }else if(thing.texture!==texture||thing.frame!==frame){image.anims.stop();image.setTexture(texture,frame);Object.assign(thing,{texture,frame});}
        const pivot=item.pivot??[item.x,item.y];
        thing.depth=bands[item.band]*BAND+item.depth+order*1e-5;thing.footY=item.depth;thing.canopy=item.canopy;thing.overFog=item.overFog;
        thing.top=item.canopy?[item.x+item.w/2,item.y+item.h/4]:undefined;
        // Only what changed on the sprite since the last list is told again.
        const ox=(pivot[0]-item.x)/item.w,oy=(pivot[1]-item.y)/item.h,angle=item.angle??0,flip=!!item.flip;
        let touched=false;
        if(told.ox!==ox||told.oy!==oy){image.setOrigin(ox,oy);told.ox=ox;told.oy=oy;touched=true;}
        if(told.x!==pivot[0]||told.y!==pivot[1]){image.setPosition(pivot[0],pivot[1]);told.x=pivot[0];told.y=pivot[1];touched=true;}
        if(told.w!==item.w||told.h!==item.h){image.setDisplaySize(item.w,item.h);told.w=item.w;told.h=item.h;touched=true;}
        if(told.angle!==angle){image.setRotation(angle);told.angle=angle;touched=true;}
        if(told.flip!==flip){image.setFlipX(flip);told.flip=flip;touched=true;}
        if(told.depth!==thing.depth){image.setDepth(thing.depth);told.depth=thing.depth;touched=true;}
        if(touched)perf.spritesTouched++;
        thing.alpha=item.alpha??1;thing.dusk=item.dusk;thing.flash=item.flash;thing.warmth=item.warmth;
        thing.art=item.art;dressRelief(thing);
        // The bands under the fog are covered by it; tiles over everything stand where they are.
        thing.foot=item.band==='standing'||item.band==='over'||item.band==='hanging'?[item.x+item.w/2,item.depth>0?item.depth-1:item.y+item.h/2]:undefined;
        veil(thing);
        shade(thing);
        light(id,image,quality);
        listed.add(id);
      });
      for(const [id,thing] of things)if(thing.group===group&&!listed.has(id)){thing.image.destroy();things.delete(id);}
      // Sheets stay (they come back when the view does), and so do kept canvases until whoever
      // painted them empties them; the other canvases that left take their texture.
      for(const [source,t] of sheets)if(!t.users.size&&source instanceof HTMLCanvasElement&&(!t.keep||!source.width)){scene.textures.remove(t.key);sheets.delete(source);}
    },
    marks(list){
      if(!scene)return;
      const listed=new Set<string>();
      for(const m of list){
        listed.add(m.key);
        const state=JSON.stringify([m.tile,m.name,m.label,m.progress,m.radial,m.badge?.icon,m.badge?.art?.complete&&m.badge.art.src.slice(-48),iconVersion(),m.badge&&iconImage(m.badge.icon)?.src.slice(-48),m.radial!==undefined&&!!iconImage('🔨')]);
        let s=signs.get(m.key);
        const balloon=!!m.badge||m.radial!==undefined;
        if(s?.leaving){scene.tweens.killTweensOf(s.box);s.leaving=false;s.box.setScale(1).setAlpha(1);}
        if(!s||s.sign!==state){
          const grown=balloon&&!s?.balloon;s?.box.destroy();s={box:sign(m),sign:state,balloon};signs.set(m.key,s);
          // A new balloon rises flattened from the head and unfolds, like
          // every other balloon; a progress ring changing value does not.
          if(grown&&!still&&!balloonReduced()){
            s.box.setScale(.4,.08).setAlpha(0);
            scene.tweens.add({targets:s.box,scaleX:1.07,scaleY:1.13,alpha:1,duration:BALLOON_IN_MS*.62,ease:'Cubic.easeOut',
              onComplete:()=>scene?.tweens.add({targets:s!.box,scaleX:1,scaleY:1,duration:BALLOON_IN_MS*.38,ease:'Sine.easeInOut'})});
          }
        }
        s.box.setPosition(m.x,m.y);
      }
      for(const [key,s] of signs)if(!listed.has(key)&&!s.leaving){
        // Leaving crumples back into the head before the box is destroyed.
        if(s.balloon&&!still&&!balloonReduced()){
          s.leaving=true;scene.tweens.killTweensOf(s.box);
          scene.tweens.add({targets:s.box,scaleX:.4,scaleY:.08,alpha:0,duration:BALLOON_OUT_MS,ease:'Cubic.easeIn',
            onComplete:()=>{if(s.leaving){s.box.destroy();signs.delete(key);}}});
        }else{s.box.destroy();signs.delete(key);}
      }
    },
    rest(on){
      if(resting===on)return;resting=on;
      if(on)game.loop.sleep();else game.loop.wake();
    },
    freeze(value){
      if(still===value)return;still=value;
      burning?.freeze(value);dark?.freeze(value);mist?.freeze(value);glows?.freeze(value);
      for(const t of things.values())if(value)t.image.anims.pause();else t.image.anims.resume();
    },
    relief(look){
      relief=look;reliefKey='';
      if(!look){
        for(const t of things.values())if(t.reliefLit){t.reliefLit=false;t.image.setLighting(false);shade(t);}
        for(const l of reliefLights)l.setVisible(false);
        reliefLit=0;
        if(scene&&game.renderer.type===Phaser.WEBGL)scene.lights.disable();
        return;
      }
      for(const t of things.values())dressRelief(t);
      lightRelief(true);
    },
    night(light){
      const next=light?duskSilhouette(light.ambient):0;
      if(Math.abs(next-dusk)>.02){dusk=next;for(const t of things.values())shade(t);}
      /* Lua cheia: um pouco mais de cor no que se vê, na medida em que o luar está aceso. */
      const sat=light?.saturate??0;
      if(sat!==moonSat&&scene&&game.renderer.type===Phaser.WEBGL){
        moonSat=sat;
        if(sat>0){moonFx??=scene.cameras.main.filters.external.addColorMatrix();moonFx.colorMatrix.saturate(sat);moonFx.active=true;}
        else if(moonFx)moonFx.active=false;
      }
      if(!scene||(!dark&&!light))return;
      if(!dark){dark=createNight(scene,{night:bandDepth(7),glow:bandDepth(6)});dark.freeze(still);}
      // Lamps under the fog show through it in the dark, but not by day.
      const day=light&&[1,3,5].every(i=>parseInt(light.ambient.slice(i,i+2),16)>110);
      const clear=(x:number,y:number)=>mist!.cover(x,y)<.5;
      dark.show(light&&day&&mist?{...light,sign:light.sign+':'+mist.turn,lamps:light.lamps.filter(l=>clear((l.x+.5)*light.tile,(l.y+.5)*light.tile)),warm:light.warm.filter(l=>clear(l.x,l.y))}:light);
      syncReliefLights(light);lightRelief();
    },
    fog(look){
      if(!scene||(!mist&&!look))return;
      // Over the ground (0), the painted surface (2.5) and everything standing (3) or over (4),
      // below the canopies rooted outside it (6.7), the night (7), the air (8) and the marks
      // (8.5): closed fog must always be seen, never hidden behind a layer.
      if(!mist){mist=createFog(scene,bandDepth(6.5),bandDepth(6.6));mist.freeze(still);}
      mist.show(look);
      if(mist.turn!==veiled){veiled=mist.turn;for(const t of things.values())if(t.foot)veil(t);}
    },
    fires(list,map){
      if(!scene||(!burning&&!list.length))return;
      lastFires=list;burning??=createFires(scene,bands.standing*BAND);burning.show(list,map);if(still)burning.freeze(true);
    },
    camera(box,view,mapTiles,tileSize){
      if(!scene||capturing||!view.w||!view.h||!box.width)return;
      if(tile!==tileSize){tile=tileSize;pictures.forEach(fit);}
      if(mapTiles*tileSize!==cloudMap)cloudMap=mapTiles*tileSize;
      // Lower the actual GPU framebuffer, not the CSS viewport or UI.
      const prefs=playerPrefs(),ratio=renderPixelRatio(devicePixelRatio||1,prefs.renderScale);
      if(game.loop.fpsLimit!==prefs.frameLimit)game.loop.setFPSLimit(prefs.frameLimit);
      const w=Math.max(1,Math.round(view.w*ratio)),h=Math.max(1,Math.round(view.h*ratio));
      if(pixelArt&&game.canvas.style.imageRendering!=='pixelated')game.canvas.style.imageRendering='pixelated';
      if(game.scale.width!==w||game.scale.height!==h)game.scale.resize(w,h);
      const zoom=box.width/(mapTiles*tileSize),camera=scene.cameras.main;
      camera.setViewport(0,0,w,h).setZoom(zoom*ratio).setScroll(-box.left/zoom,-box.top/zoom);
      const fine=Math.min(4,Math.max(1,Math.ceil(zoom*ratio*2)/2));
      if(fine!==sharp){sharp=fine;for(const s of signs.values())for(const o of s.box.list)if(o instanceof Phaser.GameObjects.Text)o.setResolution(fine);}
    },
    capture(area,outW,outH){
      return queuePhoto(()=>{
        const plan=scene&&areaCapturePlan(area,tile,game.scale.width,game.scale.height,outW,outH);
        return plan?takePhoto(plan,true):Promise.resolve(undefined);
      });
    },
    captureVisible(outW,outH){
      return queuePhoto(()=>{
        const plan=scene&&visibleCapturePlan(game.scale.width,game.scale.height,outW,outH);
        return plan?takePhoto(plan,false):Promise.resolve(undefined);
      });
    },
    stats(){return {textures:scene?Object.keys(scene.textures.list).length:0,things:things.size,sheets:sheets.size,relief:reliefLit};},
    destroy(){scene=undefined;captureObject=undefined;capturing=false;glows=undefined;bloom=gradient=heatFx=undefined;gradeKind='';moonFx=undefined;moonSat=0;normalLit='';fireLight=undefined;normalDone.clear();lastFires=[];highlighted='[]';highlights=[];burning=undefined;dark=undefined;mist=undefined;clouds=undefined;cloudLook=0;cloudMap=0;cloudDriftX=0;cloudDriftY=0;rim={side:0,strength:0};relief=undefined;reliefLights=[];reliefKey='';reliefLit=0;pens.clear();pictures.clear();things.clear();sheets.clear();signs.clear();game.destroy(true);host.remove();}
  };
}
