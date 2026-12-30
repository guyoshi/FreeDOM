/** How a resident gets better at work. Doing things fills the resident's own bar; a full bar gives points
 * that the player pours into one trade or another. A level asks for points and for practice in that trade. */
export const TRADES=[
  {id:'agricultura',name:'Agricultura',skills:['plantar','colher'],xp:10},
  {id:'coleta',name:'Coleta',skills:['gathering'],xp:5},
  {id:'lenhador',name:'Lenhador',skills:['cortar'],xp:20},
  {id:'mineracao',name:'Mineração',skills:['minerar'],xp:20},
  {id:'pesca',name:'Pesca',skills:['pesca'],xp:20},
  {id:'culinaria',name:'Culinária',skills:['cooking'],xp:20},
  {id:'construir',name:'Construção',skills:['construir'],xp:20},
  {id:'caminhada',name:'Exploração',skills:[],xp:0},
] as const;
export type TradeId=typeof TRADES[number]['id'];
export const MAX_LEVEL=5,POINTS_PER_BAR=100,BUILD_TICKS=20;
/** Points in a trade to stand at each level. */
export const LEVEL_POINTS=[0,100,250,450,700,1000];
const PRACTICE=[0,0,20,60,150,300],WALK_PRACTICE=[0,0,200,600,1500,3000];
export const practiceNeeded=(trade:string,level:number)=>(trade==='caminhada'?WALK_PRACTICE:PRACTICE)[level];
/** Experience that fills the resident's next bar. */
export const barNeed=(bars:number)=>150+30*bars;
/** `done` counts the work of each trade: actions, ticks on a building site, tiles walked. */
export type Training={xp:number;bars:number;points:number;spent:Record<string,number>;done:Record<string,number>;seen:string[];
  /** Permanent ability choices by trade, at levels 2 and 4. Absent in old saves. */
  abilities?:Record<string,{2?:string;4?:string}>};
export const newTraining=():Training=>({xp:0,bars:0,points:0,spent:{},done:{},seen:[]});
export const tradeOf=(skill:string|undefined)=>TRADES.find(t=>(t.skills as readonly string[]).includes(skill??''));
const practice=(t:Training|undefined,trade:string)=>trade==='construir'?Math.floor((t?.done.construir??0)/BUILD_TICKS):t?.done[trade]??0;
/** A talent is a first level given for free. */
const total=(t:Training|undefined,trade:string,talent?:string)=>(t?.spent[trade]??0)+(talent===trade?LEVEL_POINTS[1]:0);
export function levelOfTrade(t:Training|undefined,trade:string,talent?:string):number{
  let level=0;
  while(level<MAX_LEVEL&&total(t,trade,talent)>=LEVEL_POINTS[level+1]&&practice(t,trade)>=practiceNeeded(trade,level+1))level++;
  return level;
}
/** One trade as the player sees it: the bar towards the next level, the points it still takes and the practice still missing. */
export function tradeView(t:Training|undefined,trade:string,talent?:string){
  const level=levelOfTrade(t,trade,talent),max=level===MAX_LEVEL,from=LEVEL_POINTS[level],to=LEVEL_POINTS[level+1]??from,have=total(t,trade,talent);
  return {level,max,talent:talent===trade,fill:max?1:Math.min(1,(have-from)/(to-from)),size:max?0:to-from,
    room:max?0:Math.max(0,to-have),missing:max?0:Math.max(0,practiceNeeded(trade,level+1)-practice(t,trade))};
}
/** Experience for something done; the first time of each `key` counts double. Returns the bars it filled. */
export function earn(t:Training,key:string,xp:number):number{
  if(!xp)return 0;
  if(!t.seen.includes(key)){t.seen.push(key);xp*=2;}
  t.xp+=xp;let filled=0;
  // Points pile up without a cap, in whole bars of 100; the unfinished bar stays as xp, not spendable yet.
  while(t.xp>=barNeed(t.bars)){t.xp-=barNeed(t.bars);t.bars++;t.points+=POINTS_PER_BAR;filled++;}
  return filled;
}
/** Moves points from the pocket into a trade; returns how many went. */
export function pour(t:Training,trade:string,amount:number,talent?:string):number{
  if(!TRADES.some(x=>x.id===trade))return 0;
  const n=Math.max(0,Math.min(Math.floor(amount),t.points,tradeView(t,trade,talent).room));
  if(n){t.points-=n;t.spent[trade]=(t.spent[trade]??0)+n;}
  return n;
}
export const paceOf=(level:number)=>1+.12*level,walkBoost=(level:number)=>1+.06*level;
/** Chance, in a hundred, of one more item from a job. */
export const extraChance=(level:number)=>[0,0,0,10,15,25][level]??0;
