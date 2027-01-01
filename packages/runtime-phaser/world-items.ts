/** What stands on the map, listed for the Phaser screen instead of painted on one big picture.
 *  The 2D scene drawing fills this; the screen keeps one object per key and sorts them by depth.
 *  Positions and sizes are in map pixels. */
export type Band='ground'|'flat'|'under'|'standing'|'over'|'hanging';
/** Draw order of the bands. Hanging art (a hive in a canopy) sits in front of
 *  every canopy, so it is always turned to the player and never hidden by leaves. */
export const bandRank:Record<Band,number>={ground:0,flat:1,under:2,standing:3,over:4,hanging:4.5};
/** Which band a piece of scenery draws in: a visual offset (`dy`) means it hangs
 *  in front of its tree, whatever the tree's own band is. */
export const propBand=(def:{ground?:boolean;over?:boolean},p:{dy?:number}):Band=>
  def.ground?'flat':p.dy!==undefined?'hanging':def.over?'over':'standing';
export type WorldItem={key:string;band:Band;
  /** Order inside the band: the y of the feet. */ depth:number;
  x:number;y:number;w:number;h:number;
  picture:HTMLImageElement|HTMLCanvasElement;
  /** Art id for the relief: the sheet id, or `sheet#x,y,w,h` when it is one frame of a sheet. */
  art?:string;
  /** Piece of a sheet, in its pixels; the whole picture without it. */ crop?:readonly [number,number,number,number];
  /** A canvas is uploaded again only when this changes. */ version?:string|number;
  /** A canvas that comes back (a piece of ground, a water frame): its texture stays while the canvas does. */ keep?:boolean;
  /** Ground sampling: 'smooth' for far LOD/far layer, pixel-crisp otherwise. */ sampling?:'pixel'|'smooth';
  alpha?:number;
  /** Frames of the same sheet that the screen plays by itself. */ play?:{frames:readonly (readonly [number,number,number,number])[];fps:number};
  flip?:boolean;/** Lit up for a moment. */ flash?:boolean;
  /** Orange of a fire close by in the dark, 0 to 1. */ warmth?:number;
  /** Extra dusk shading on the sprite itself: a body falls nearly to silhouette at the red peak, a tree canopy keeps a red rim on top, a roof catches the same warm rim. */ dusk?:'body'|'canopy'|'roof';
  /** Tall scenery (a tree): rooted outside closed fog, its top draws over the fog where the
   *  canopy reaches into it; rooted inside, the fog hides it like everything else. */ canopy?:boolean;
  /** The canopy half of a tree split at the fog's edge: always over the fog, while its base
   *  half stays under it. */ overFog?:boolean;
  /** Turned round a point of the map, in radians. */ angle?:number;pivot?:readonly [number,number];
};
/** What is read rather than seen, over a character or a building site. Positions in map pixels. */
export type Mark={key:string;/** Centre, and the top of the head. */x:number;y:number;tile:number;
  name?:string;label?:string;progress?:number;
  badge?:{icon:string;art?:HTMLImageElement};
  /** Round bar of a building site; `y` is its centre. */ radial?:number;
};
/** A burning fire, animated by the screen itself. `x`,`y` is its base, in map pixels. */
export type Fire={key:string;x:number;y:number;tile:number;depth:number;/** With a pot on it: the steam rises from higher up. */ cooking:boolean;/** The flames are in the picture: only smoke and glow are added. */ sprite?:boolean};
/** The night over the map. Lamps are in cells; the warm breaths, in map pixels. */
export type Light={sign:string;tile:number;area:{x:number;y:number;w:number;h:number};ambient:string;
  lamps:{x:number;y:number;radius:number;color:string;/** Fade across dusk/dawn and the rare blink, 0..1. */strength?:number}[];
  warm:{x:number;y:number;r:number;color:string;alpha:number;/** A flame: its light on the ground trembles. */ flicker?:boolean}[];
  /** Additive sheen over the scene: blue on a moonlit night, red at the sunset peak. */ moon?:number;
  /** Full moon: how much more colour the scene takes, 0..0.2 (Gui, 01/01/2027). */ saturate?:number;
};
export type WorldDraw={
  /** Filled by the drawing: false when the map has something only the 2D picture can show. */ active:boolean;
  items:WorldItem[];marks:Mark[];fires:Fire[];/** Which map is listed. */ map?:string;
  /** Set only when it is dark. */ light?:Light;
};
export const createWorldDraw=():WorldDraw=>({active:false,items:[],marks:[],fires:[]});

/** Canvases for what is still drawn by hand (characters, houses, fire), one per thing. */
const kept=new WeakMap<WorldDraw,Map<string,{canvas:HTMLCanvasElement;version:string|number}>>();
let painted=0;
export function paintItem(world:WorldDraw,key:string,box:{x:number;y:number;w:number;h:number},scale:number,version:string|number|undefined,draw:(g:CanvasRenderingContext2D)=>void){
  let cache=kept.get(world);if(!cache)kept.set(world,cache=new Map());
  let entry=cache.get(key);if(!entry)cache.set(key,entry={canvas:document.createElement('canvas'),version:''});
  const width=Math.max(1,Math.ceil(box.w*scale)),height=Math.max(1,Math.ceil(box.h*scale));
  const next=version===undefined?++painted:version+'@'+width+'x'+height+':'+box.x+','+box.y;
  if(entry.version!==next){
    entry.version=next;const c=entry.canvas;
    if(c.width!==width||c.height!==height){c.width=width;c.height=height;}
    const g=c.getContext('2d')!;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,width,height);
    g.setTransform(width/box.w,0,0,height/box.h,-box.x*width/box.w,-box.y*height/box.h);
    g.imageSmoothingEnabled=false;g.textAlign='center';g.textBaseline='middle';g.lineWidth=1;draw(g);
  }
  return {picture:entry.canvas,version:entry.version};
}
/** Drops the canvases of things no longer listed. */
export function forgetItems(world:WorldDraw){
  const cache=kept.get(world);if(!cache)return;
  const used=new Set(world.items.map(i=>i.picture));
  for(const [key,entry] of cache)if(!used.has(entry.canvas))cache.delete(key);
}
