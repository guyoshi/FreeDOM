/** Fingers on a map: a tap clicks, one finger drags the view and two fingers zoom.
 *  A tap is sent as the same pointer events as a mouse, so every click rule already works.
 *  While `drags()` says a finger is drawing something (an area, a fence), it goes through untouched. */
export type Gestures={target:HTMLElement;pan(dx:number,dy:number):void;pinch(factor:number,x:number,y:number):void;drags():boolean};
/** Pointer id of the click a tap sends. */
export const TAP_POINTER=9998;
const SLOP=10;

export function touchGestures(surface:HTMLElement,g:Gestures,signal:AbortSignal){
  const fingers=new Map<number,{x:number;y:number}>();
  let start={x:0,y:0},moved=false,many=false,passing=false;
  const onMap=(t:EventTarget|null)=>t===surface||t===g.target;
  const spread=()=>{const [a,b]=[...fingers.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,far:Math.hypot(a.x-b.x,a.y-b.y)};};
  const send=(type:string,at:{x:number;y:number})=>g.target.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,pointerId:TAP_POINTER,pointerType:'mouse',clientX:at.x,clientY:at.y}));
  surface.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'||!onMap(e.target))return;
    if(!fingers.size){passing=g.drags();moved=many=false;start={x:e.clientX,y:e.clientY};}
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(fingers.size>1){many=true;passing=false;}
    if(!passing){e.stopPropagation();e.preventDefault();}
  },{capture:true,signal});
  surface.addEventListener('pointermove',e=>{
    const at=fingers.get(e.pointerId);if(!at)return;
    const before=fingers.size>1?spread():undefined,dx=e.clientX-at.x,dy=e.clientY-at.y;
    at.x=e.clientX;at.y=e.clientY;
    if(passing)return;
    e.stopPropagation();
    if(before){const now=spread(),box=surface.getBoundingClientRect();
      g.pan(before.x-now.x,before.y-now.y);if(before.far>0&&now.far>0)g.pinch(now.far/before.far,now.x-box.left,now.y-box.top);return;}
    if(!moved&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<SLOP)return;
    moved=true;g.pan(-dx,-dy);
  },{capture:true,signal});
  const end=(e:PointerEvent)=>{
    if(!fingers.delete(e.pointerId)||passing)return;
    e.stopPropagation();
    if(!fingers.size&&!moved&&!many&&e.type==='pointerup'){send('pointermove',start);send('pointerdown',start);send('pointerup',start);}
  };
  surface.addEventListener('pointerup',end,{capture:true,signal});
  surface.addEventListener('pointercancel',end,{capture:true,signal});
}
