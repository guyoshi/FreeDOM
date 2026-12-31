/** Tiny tremors of a branch when a bird lands on the tree (visual plan, Fase D).
 *  A short list of recent taps by cell; nothing persists, nothing is saved, and old taps leave by themselves. */
const taps=new Map<string,number>();
/** A bird just landed on the tree at cell (x,y). */
export function branchTap(x:number,y:number,at=performance.now()){
  taps.set(x+','+y,at);
  if(taps.size>96)for(const [key,when] of taps)if(at-when>900)taps.delete(key);
}
/** The tremor strength right now (-1 to 1), 0 when no bird landed there in the last instant. */
export function branchTremor(x:number,y:number,now=performance.now()){
  const key=x+','+y,at=taps.get(key);if(at===undefined)return 0;
  const age=now-at;if(age>700){taps.delete(key);return 0;}
  return Math.sin(age/34)*Math.exp(-age/230);
}
