/** What a door and its resident do while going in or coming out. Pure timing, in milliseconds. */
export const DOOR_MS=1100;
export function doorMotion(entering:boolean,ms:number){
  const frame=ms<150||ms>=DOOR_MS-50?0:ms<300||ms>=DOOR_MS-200?1:2;
  // The walk through the doorway happens while the door is open; 0 is the step outside, 1 inside.
  const walk=Math.max(0,Math.min(1,(ms-300)/500)),into=entering?walk:1-walk;
  return {frame,into,alpha:Math.max(0,Math.min(1,(1-into)/.35)),done:ms>=DOOR_MS};
}
