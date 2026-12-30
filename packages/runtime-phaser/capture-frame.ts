/** Geometry for Phaser CaptureFrame photos: a map area, or the visible frame as a thumbnail.
 *  Pure numbers only, so the crop can be tested without a GPU. */
export type CaptureArea={x:number;y:number;w:number;h:number};
export type CapturePlan={
  /** Camera placement for an area capture; absent when the visible frame is captured as it is. */
  zoom?:number;scrollX?:number;scrollY?:number;
  /** The part of the framebuffer that becomes the photo, in framebuffer pixels. */
  crop:{x:number;y:number;w:number;h:number};
  out:{w:number;h:number};
};
const positive=(n:number)=>Number.isFinite(n)&&n>0;
/** How to frame `area` (in tiles) in a framebuffer and crop it back out at `out` size.
 *  The area is centred, so a framebuffer with another shape only adds margin around it. */
export function areaCapturePlan(area:CaptureArea,tile:number,frameW:number,frameH:number,outW:number,outH:number):CapturePlan|undefined{
  if(![area.w,area.h,tile,frameW,frameH,outW,outH].every(positive))return undefined;
  const worldW=area.w*tile,worldH=area.h*tile,zoom=Math.min(frameW/worldW,frameH/worldH);
  const cropW=worldW*zoom,cropH=worldH*zoom;
  return {
    zoom,
    scrollX:area.x*tile-(frameW/zoom-worldW)/2,
    scrollY:area.y*tile-(frameH/zoom-worldH)/2,
    crop:{x:(frameW-cropW)/2,y:(frameH-cropH)/2,w:cropW,h:cropH},
    out:{w:Math.round(outW),h:Math.round(outH)}
  };
}
/** The centre crop of the visible frame at the output shape: a save thumbnail without HUD. */
export function visibleCapturePlan(frameW:number,frameH:number,outW:number,outH:number):CapturePlan|undefined{
  if(![frameW,frameH,outW,outH].every(positive))return undefined;
  const scale=Math.min(frameW/outW,frameH/outH),w=outW*scale,h=outH*scale;
  return {crop:{x:(frameW-w)/2,y:(frameH-h)/2,w,h},out:{w:Math.round(outW),h:Math.round(outH)}};
}
/** Where a mark inside the area lands in the photo, in output pixels. */
export function captureMark(area:CaptureArea,mark:{x:number;y:number},outW:number,outH:number){
  return {x:(mark.x+.5)/area.w*outW,y:(mark.y+.5)/area.h*outH};
}
