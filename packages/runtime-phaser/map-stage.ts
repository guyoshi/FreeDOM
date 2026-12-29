/** Phaser screen of the top-down play view. It owns what is seen: one Phaser camera over the map,
 *  in map pixels. While the drawing moves to Phaser in stages, each layer still painted in 2D comes
 *  in as a picture; a native layer replaces its picture without touching the camera or the input. */
import Phaser from 'phaser';
import type {WorldItem,Band} from './world-items.ts';

export type StageLayer={name:string;blend?:'multiply'|'add';/** Where it sits among the bands of the world. */ depth?:number};
/** Room between bands for the y of every thing inside one. */
const BAND=1e6;
const bands:Record<Band,number>={ground:0,flat:1,under:2,standing:3,over:4};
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
  world(items:readonly WorldItem[]):void;
  /** Places the camera: `box` is where the whole map sits on the view, in CSS pixels. */
  camera(box:{left:number;top:number;width:number},view:{w:number;h:number},mapTiles:number,tileSize:number):void;
  destroy():void;
};
type Picture={image:Phaser.GameObjects.Image;key:string;w:number;h:number;version:string|number;source:HTMLCanvasElement;area:Area;visible:boolean};

export function createMapStage(parent:HTMLElement,layers:readonly StageLayer[],onReady:()=>void):MapStage{
  const host=document.createElement('div');host.className='map-stage';parent.prepend(host);
  const pictures=new Map<string,Picture>(),hidden=new Set<string>();
  let scene:Phaser.Scene|undefined,tile=32,count=0;
  /** One object per thing on the map, and one texture per sheet or canvas. */
  const things=new Map<string,{image:Phaser.GameObjects.Image;texture:string;frame:string}>();
  const sheets=new Map<HTMLImageElement|HTMLCanvasElement,{key:string;w:number;h:number;version:string|number|undefined;users:number;keep:boolean}>();
  const textureOf=(item:WorldItem)=>{
    const source=item.picture;let t=sheets.get(source);
    if(t&&(t.w!==source.width||t.h!==source.height)){scene!.textures.remove(t.key);sheets.delete(source);t=undefined;}
    if(!t){t={key:'thing-'+(++count),w:source.width,h:source.height,version:item.version,users:0,keep:!!item.keep};scene!.textures.addImage(t.key,source as HTMLImageElement);sheets.set(source,t);}
    else if(t.version!==item.version){t.version=item.version;scene!.textures.get(t.key).source[0].update();}
    t.users++;return t.key;
  };
  class MapScene extends Phaser.Scene{
    create(){scene=this;this.cameras.main.setOrigin(0,0);onReady();}
  }
  const game=new Phaser.Game({type:Phaser.AUTO,parent:host,width:2,height:2,transparent:true,banner:false,autoFocus:false,
    scale:{mode:Phaser.Scale.NONE},audio:{noAudio:true},
    // Mouse, touch, keys and controller are read by the page: the HUD on top is HTML.
    input:{keyboard:false,mouse:false,touch:false,gamepad:false},scene:MapScene});
  const fit=(p:Picture)=>p.image.setPosition(p.area.x*tile,p.area.y*tile).setDisplaySize(p.area.w*tile,p.area.h*tile).setVisible(p.visible);
  return {
    get ready(){return !!scene;},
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
    world(items){
      if(!scene)return;
      const listed=new Set<string>();
      for(const t of sheets.values())t.users=0;
      items.forEach((item,order)=>{
        if(!item.picture.width||!item.picture.height)return;
        const texture=textureOf(item),sheet=scene!.textures.get(texture);
        const frame=item.crop?item.crop.join():'__BASE';
        if(item.crop&&!sheet.has(frame))sheet.add(frame,0,...item.crop as [number,number,number,number]);
        let thing=things.get(item.key);
        if(!thing){thing={image:scene!.add.image(0,0,texture,frame),texture,frame};things.set(item.key,thing);}
        else if(thing.texture!==texture||thing.frame!==frame){thing.image.setTexture(texture,frame);Object.assign(thing,{texture,frame});}
        const pivot=item.pivot??[item.x,item.y];
        thing.image.setOrigin((pivot[0]-item.x)/item.w,(pivot[1]-item.y)/item.h).setPosition(pivot[0],pivot[1]).setDisplaySize(item.w,item.h)
          .setRotation(item.angle??0).setAlpha(item.alpha??1).setDepth(bands[item.band]*BAND+item.depth+order*1e-5);
        listed.add(item.key);
      });
      for(const [key,thing] of things)if(!listed.has(key)){thing.image.destroy();things.delete(key);}
      // Sheets stay (they come back when the view does), and so do kept canvases until whoever
      // painted them empties them; the other canvases that left take their texture.
      for(const [source,t] of sheets)if(!t.users&&source instanceof HTMLCanvasElement&&(!t.keep||!source.width)){scene.textures.remove(t.key);sheets.delete(source);}
    },
    camera(box,view,mapTiles,tileSize){
      if(!scene||!view.w||!view.h||!box.width)return;
      if(tile!==tileSize){tile=tileSize;pictures.forEach(fit);}
      // Real screen pixels, so the picture stays sharp on a scaled Windows screen.
      const ratio=Math.min(2,devicePixelRatio||1),w=Math.round(view.w*ratio),h=Math.round(view.h*ratio);
      if(game.scale.width!==w||game.scale.height!==h)game.scale.resize(w,h);
      const zoom=box.width/(mapTiles*tileSize),camera=scene.cameras.main;
      camera.setViewport(0,0,w,h).setZoom(zoom*ratio).setScroll(-box.left/zoom,-box.top/zoom);
    },
    destroy(){scene=undefined;pictures.clear();things.clear();sheets.clear();game.destroy(true);host.remove();}
  };
}
