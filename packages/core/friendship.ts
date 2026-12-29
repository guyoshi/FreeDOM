/** How two residents get along: what they care about decides how fast they warm to each other,
 * and how often they fall out. Pure rules; nothing fades just because time passes. */
export type Tier='easy'|'normal'|'hard'|'impossible';
export type Friendship={points:number;/** Day of the last talk, and how many counted that day. */ day?:number;talks?:number;/** Day of the last fight. */ fight?:number};
export const TIERS:Record<Tier,{gain:number;fight:number}>={easy:{gain:4,fight:.03},normal:{gain:3,fight:.08},hard:{gain:2,fight:.2},impossible:{gain:1,fight:.45}};
export const COLLEAGUE=20,FRIEND=50,BEST=90,ENEMY=-20,TALKS_A_DAY=3,FIGHT_COST=6;
/** -100 to 100: how much the two sets of interests point the same way. */
export function affinity(a:Record<string,number>|undefined,b:Record<string,number>|undefined){
  if(!a||!b)return 0;
  let dot=0,na=0,nb=0;
  for(const k of new Set([...Object.keys(a),...Object.keys(b)])){const x=a[k]??0,y=b[k]??0;dot+=x*y;na+=x*x;nb+=y*y;}
  return na&&nb?Math.round(100*dot/Math.sqrt(na*nb)):0;
}
export const tierOf=(n:number):Tier=>n>=30?'easy':n>=-10?'normal':n>=-40?'hard':'impossible';
/** One talk. `temper` is 1 when calm; a short fuse or a bad mood make fights likelier.
 * An `event` talk counts past the day's limit, and only hard pairs fall out there. */
export function talk(f:Friendship|undefined,day:number,tier:Tier,temper:number,roll:number,event=false):{next:Friendship;fight:boolean}{
  const next:Friendship={...(f??{points:0})},count=next.day===day?next.talks??0:0;
  if(!event){
    next.day=day;next.talks=count+1;
    if(count>=TALKS_A_DAY)return {next,fight:false};
  }
  const fight=!(event&&(tier==='easy'||tier==='normal'))&&roll<Math.min(.9,TIERS[tier].fight*temper);
  if(fight){next.fight=day;next.points=Math.max(-100,next.points-FIGHT_COST);}
  else next.points=Math.min(100,next.points+TIERS[tier].gain);
  return {next,fight};
}
export type Level='desafeto'|'conhecido'|'colega'|'amigo'|'melhor-amigo';
/** `free`: neither of the two has another best friend. */
export const levelOf=(points:number,free:boolean):Level=>points<ENEMY?'desafeto':points>=BEST&&free?'melhor-amigo':points>=FRIEND?'amigo':points>=COLLEAGUE?'colega':'conhecido';
/** Hearts on the sheet, out of five. */
export const heartsOf=(points:number)=>Math.max(0,Math.min(5,Math.round(points/18)));
