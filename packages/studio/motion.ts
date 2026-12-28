/** Drawing-only movement of characters and camera limits. No DOM, so it can be tested. */
export type Glide={x:number;y:number;map:string;tx:number;ty:number;ms:number;speed:number};
/** Only a real relocation (map change, event teleport) jumps; walking never does. */
const SNAP=5;
export const startGlide=(x:number,y:number,map:string):Glide=>({x,y,map,tx:x,ty:y,ms:0,speed:0});
export const jumps=(at:Glide,x:number,y:number,map:string)=>at.map!==map||Math.hypot(x-at.x,y-at.y)>SNAP;
/**
 * Walks the drawn position towards the simulated cell. The pace is chosen so a
 * step (straight or diagonal) takes one step time, and grows when the drawing is behind.
 */
export function glide(at:Glide,x:number,y:number,seconds:number,msPerCell:number){
  const left=Math.hypot(x-at.x,y-at.y);
  if(x!==at.tx||y!==at.ty||msPerCell!==at.ms){at.tx=x;at.ty=y;at.ms=msPerCell;at.speed=Math.max(1,left)/msPerCell;}
  if(!left)return;
  const step=Math.min(left,seconds*1000*at.speed);
  at.x+=(x-at.x)/left*step;at.y+=(y-at.y)/left*step;
}
/**
 * Camera pan, in % of the canvas, kept so the view never passes the map edges.
 * view = viewport size; offset and size = the unscaled canvas inside it; all in px.
 */
export function limitPan(pan:number,view:number,offset:number,size:number,zoom:number){
  const low=view-offset-size*(1+zoom)/2,high=size*(zoom-1)/2-offset,px=pan*size/100;
  return (low>high?(low+high)/2:Math.max(low,Math.min(high,px)))*100/size;
}
