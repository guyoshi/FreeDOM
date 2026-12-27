/** Render resolution of the game. The world view is the same on every one; only the pixel density changes. */
export const displays={'1080p':{width:1920,height:1080},'4k':{width:3840,height:2160}} as const;
export type DisplayName=keyof typeof displays;
/** World pixels visible across the screen (20 tiles of 32px). */
export const VIEW_WIDTH=640;
export function displayOf(name?:string){
  const size=name&&Object.hasOwn(displays,name)?displays[name as DisplayName]:displays['1080p'];
  return {...size,zoom:size.width/VIEW_WIDTH};
}
/** HUD and message sizes are authored for a 1920px wide screen and follow the on-screen width. */
export const uiScale=(screenWidth:number)=>Math.max(.6,screenWidth/1920);
