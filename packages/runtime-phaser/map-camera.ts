/** Camera of a top-down map: centre in tiles, zoom in screen pixels per tile. Pure, so it can be tested.
 *  The view never leaves the map: the zoom at least fills the screen and panning stops at the edges. */
/** The screen in pixels and the map in tiles. */
export type Size={w:number;h:number};
export type MapSize={width:number;height:number};
export type MapCamera={x:number;y:number;zoom:number;tx:number;ty:number;tzoom:number;placed:boolean};
/** Zoom is limited by the size of a tile on screen, so it feels the same on any map size. */
export const TILE={min:34,start:56,max:96};
export const createMapCamera=():MapCamera=>({x:0,y:0,zoom:TILE.start,tx:0,ty:0,tzoom:TILE.start,placed:false});
export const limitZoom=(zoom:number,view:Size,map:MapSize)=>{
  const least=Math.max(TILE.min,view.w/map.width,view.h/map.height);
  return Math.max(least,Math.min(Math.max(least,TILE.max),zoom));
};
const inside=(at:number,view:number,map:number,zoom:number)=>{const half=view/2/zoom;return half*2>=map?map/2:Math.max(half,Math.min(map-half,at));};
/** Brings the target back inside the limits. */
export function aim(c:MapCamera,view:Size,map:MapSize){
  c.tzoom=limitZoom(c.tzoom,view,map);
  c.tx=inside(c.tx,view.w,map.width,c.tzoom);c.ty=inside(c.ty,view.h,map.height,c.tzoom);
}
/** Looks at a point of the map (in tiles). `snap` arrives at once. */
export function lookAt(c:MapCamera,view:Size,map:MapSize,x:number,y:number,snap=false){
  c.tx=x;c.ty=y;aim(c,view,map);
  if(snap){c.x=c.tx;c.y=c.ty;c.zoom=c.tzoom;}
}
/** Moves the target by screen pixels. */
export function panBy(c:MapCamera,view:Size,map:MapSize,dx:number,dy:number){c.tx+=dx/c.zoom;c.ty+=dy/c.zoom;aim(c,view,map);}
/** A pan that arrives at once, for a hand dragging the map: the view stays stuck to the pointer,
 *  and it still stops at the map edges. */
export function panNow(c:MapCamera,view:Size,map:MapSize,dx:number,dy:number){panBy(c,view,map,dx,dy);c.x=c.tx;c.y=c.ty;}
/** Zooms keeping the map point under (sx,sy), in view pixels, where it is. Used by the pinch. */
export function zoomAt(c:MapCamera,view:Size,map:MapSize,factor:number,sx:number,sy:number){
  const zoom=limitZoom(c.zoom*factor,view,map),dx=sx-view.w/2,dy=sy-view.h/2;
  lookAt(c,view,map,c.x+dx/c.zoom-dx/zoom,c.y+dy/c.zoom-dy/zoom);
  c.tzoom=zoom;aim(c,view,map);c.x=c.tx;c.y=c.ty;c.zoom=c.tzoom;
}
/** The same for the wheel, but gliding: only the target changes and `ease` takes the view there. */
export function glideZoom(c:MapCamera,view:Size,map:MapSize,factor:number,sx=view.w/2,sy=view.h/2){
  const from=c.tzoom,zoom=limitZoom(from*factor,view,map),dx=sx-view.w/2,dy=sy-view.h/2;
  c.tzoom=zoom;c.tx+=dx/from-dx/zoom;c.ty+=dy/from-dy/zoom;aim(c,view,map);
}
/** Smooth approach to the target; while zooming the drawn position is limited too. */
export function ease(c:MapCamera,view:Size,map:MapSize,seconds:number){
  const k=1-Math.exp(-seconds*6);
  c.x+=(c.tx-c.x)*k;c.y+=(c.ty-c.y)*k;
  // Tiles across the view, not the zoom itself, go straight to the target: what is under the pointer stays there.
  c.zoom=1/(1/c.zoom+(1/c.tzoom-1/c.zoom)*k);
  c.x=inside(c.x,view.w,map.width,c.zoom);c.y=inside(c.y,view.h,map.height,c.zoom);
}
/** Where the whole map sits on the view, in view pixels. */
export const mapBox=(c:MapCamera,view:Size,map:MapSize)=>({left:view.w/2-c.x*c.zoom,top:view.h/2-c.y*c.zoom,width:map.width*c.zoom,height:map.height*c.zoom});
