/** A loose picture riding the water (a boat drawn as an extra, not a prop):
 *  how far it rises and how much it leans, at a given moment.
 *  `dy` is in cells, `angle` in radians. No wind given means still:
 *  the editor, the title under reduced motion and the game under reduced
 *  motion all pass no wind, and the picture sits exactly where it was put.
 *  In a calm the rise is about six hundredths of a cell — a few pixels on
 *  screen, plainly seen — growing with the wind to about twelve hundredths
 *  in a storm. The lean runs on a slower wave than the rise, so the two
 *  never peak together, the same offset the floating props ride with. */
export function floatBob(now:number,wind:number|undefined,phase=0):{dy:number;angle:number}{
  if(wind===undefined)return {dy:0,angle:0};
  const strength=Math.max(0,Math.min(1,wind));
  return {
    dy:Math.sin(now/700+phase)*(.06+strength*.06),
    angle:Math.sin(now/940+phase+1.1)*(.012+strength*.025),
  };
}
/** Whether any loose picture afloat shows in the view, even partly.
 *  Pictures are centred on (x, y) with w, h in cells, as the extras are.
 *  Whoever repaints only when the scene changes asks this before letting
 *  a bobbing boat keep the whole screen redrawing: in view it bobs, out
 *  of view it costs nothing. */
export function afloatVisible(
  pictures:readonly {x:number;y:number;w:number;h:number}[],
  view:{x:number;y:number;w:number;h:number},
):boolean{
  return pictures.some(p=>
    p.x+.5+p.w/2>view.x&&p.x+.5-p.w/2<view.x+view.w&&
    p.y+.5+p.h/2>view.y&&p.y+.5-p.h/2<view.y+view.h);
}
