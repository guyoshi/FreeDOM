/** Small living things of the island: nests in trees, bee hives that give honey, and anthills.
 *  Pure data and rules: the game keeps the pieces as scenery and calls these at dawn and in rain. */
import * as z from 'zod';
import {Random} from './random.ts';
const id=z.string().min(1).max(64),ref=z.string().regex(/^[\w-]+:[\w-]+$/),int=z.number().int();
/** Drawings of each piece inside the pack. A game with other names says so in `settings.nature.names`. */
const defaultNames={nest:'ninho-dois-ovos',fallenNest:'ninho-cheio',emptyNest:'ninho-vazio',
  hive:'colmeia-mel',pickedHive:'colmeia-colhida',fallenHive:'colmeia-caida',dryHive:'colmeia-seca',
  anthill:'formiga-p',fedAnthill:'formiga-p-alimentado',bigAnthill:'formiga-g',baitAnthill:'formiga-g-iscas'};
export type NatureNames=typeof defaultNames;
export const natureSchema=z.strictObject({
  names:z.strictObject(Object.fromEntries(Object.keys(defaultNames).map(k=>[k,id.optional()])) as Record<keyof NatureNames,z.ZodOptional<typeof id>>).optional(),
  /** Pack that holds the nest, hive and anthill pieces. */ pack:id,
  nests:z.strictObject({trees:z.array(ref).min(1),percent:int.min(1).max(100)}),
  hives:z.strictObject({trees:z.array(ref).min(1),count:int.min(1).max(40),
    /** Harvests a hive stands before the bees give up: from this many, up to three more. */ picks:int.min(1).max(60),respawnDays:int.min(1).max(60)}),
  anthills:z.strictObject({count:int.min(1).max(60),on:z.union([ref,z.array(ref).min(1).max(20)]),smallDays:int.min(1).max(60),bigDays:int.min(1).max(60),respawnDays:int.min(1).max(60),
    /** Optional ant trail towards a nearby fruit tree, with a rare bonus fruit. */
    trail:z.strictObject({radius:int.min(1).max(64),goldenPercent:int.min(0).max(100),
      baitItem:id,goldenItem:id}).optional()})
});
export type NatureRules=z.infer<typeof natureSchema>;
export const natureNames=(rules:Pick<NatureRules,'names'>|undefined):NatureNames=>({...defaultNames,...rules?.names});
export const natureStateSchema=z.strictObject({
  day:int,seq:int,rained:int,
  /** By cell: the day a piece appeared or last changed. */ born:z.record(z.string(),int),
  /** By cell: how often a hive was harvested. */ picks:z.record(z.string(),int),
  /** By cell of a hive: the tree it hangs from. */ tree:z.record(z.string(),z.string()),
  waiting:z.array(z.strictObject({kind:z.enum(['hive','ant']),day:int})),
  /** Consumed trail rewards, keyed by anthill and by tree, for the current day. Old saves omit this. */
  trailClaims:z.record(z.string(),int).optional()
});
export type NatureState=z.infer<typeof natureStateSchema>;
export const newNature=():NatureState=>({day:-1,seq:0,rained:-1,born:{},picks:{},tree:{},waiting:[]});
export type Piece={id:string;pack:string;prop:string;x:number;y:number;dx?:number;dy?:number};
/** A hive hangs in the canopy, offset from the tree cell it is anchored to: never on the ground beside it. */
export const HIVE_HANG={dx:.55,dy:-1.35} as const;
export const cellKey=(p:{x:number;y:number})=>p.x+','+p.y;
const number=(text:string)=>new Random(0,text).nextUint32();
/** The same trees keep their nests: no save needed for what is up there. */
export const hasNest=(seed:string,tree:string,percent:number)=>number(seed+':nest:'+tree)%100<percent;
export const isHive=(names:NatureNames,prop:string)=>prop===names.hive||prop===names.pickedHive;
export const isAnthill=(names:NatureNames,prop:string)=>prop===names.anthill||prop===names.fedAnthill||isBig(names,prop);
export const isBig=(names:NatureNames,prop:string)=>prop===names.bigAnthill||prop===names.baitAnthill;
export function addPiece(state:NatureState,list:Piece[],rules:NatureRules,prop:string,at:{x:number;y:number;dx?:number;dy?:number},day:number){
  const piece={id:'nat-'+(++state.seq),pack:rules.pack,prop,x:at.x,y:at.y,...(at.dx!==undefined?{dx:at.dx}:{}),...(at.dy!==undefined?{dy:at.dy}:{})};
  list.push(piece);state.born[cellKey(at)]=day;delete state.picks[cellKey(at)];return piece;
}
const forget=(state:NatureState,k:string)=>{delete state.born[k];delete state.picks[k];delete state.tree[k];};
export const wait=(state:NatureState,kind:'hive'|'ant',day:number)=>{state.waiting.push({kind,day});};
export type NatureGround={
  /** Trees a hive can hang from; the spot is the tree cell itself. */ hiveSpots:()=>{x:number;y:number;tree:string}[];
  /** Free cells of the anthill ground. */ antCells:()=>{x:number;y:number}[];
};
function spread<T extends {x:number;y:number}>(seed:string,pool:T[],taken:{x:number;y:number}[],count:number,gap:number):T[]{
  const stream=new Random(0,seed),out:T[]=[],left=[...pool];
  while(out.length<count&&left.length){
    const i=stream.nextUint32()%left.length,p=left[i];left[i]=left[left.length-1];left.pop();
    if([...taken,...out].every(o=>Math.abs(o.x-p.x)+Math.abs(o.y-p.y)>gap))out.push(p);
  }
  return out;
}
/** A new morning: things age, fill up again, leave, and new ones turn up. */
export function natureDawn(seed:string,rules:NatureRules,state:NatureState,list:Piece[],day:number,ground:NatureGround):Piece[]{
  state.day=day;const names=natureNames(rules);
  const out:Piece[]=[];
  for(const p of list){
    if(p.pack!==rules.pack){out.push(p);continue;}
    const k=cellKey(p),age=day-(state.born[k]??=day);
    if(p.prop===names.emptyNest&&age>=1){forget(state,k);continue;}
    // A fallen hive whose honey was taken never fills again: it dries out and only vanishes after a long while.
    if(p.prop===names.dryHive&&age>=7){forget(state,k);continue;}
    if(p.prop===names.pickedHive){
      const limit=rules.hives.picks+number(seed+':hive:'+k)%4;
      if((state.picks[k]??0)>=limit){forget(state,k);wait(state,'hive',day+rules.hives.respawnDays);continue;}
      out.push({...p,prop:names.hive});continue;
    }
    if(isAnthill(names,p.prop)){
      if(p.prop===names.fedAnthill){state.born[k]=day;out.push({...p,prop:names.baitAnthill});continue;}
      if(age>=(isBig(names,p.prop)?rules.anthills.bigDays:rules.anthills.smallDays)){forget(state,k);wait(state,'ant',day+rules.anthills.respawnDays);continue;}
      out.push(isBig(names,p.prop)?{...p,prop:names.baitAnthill}:p);continue;
    }
    out.push(p);
  }
  state.waiting=state.waiting.filter(w=>w.day>day);
  const mine=out.filter(p=>p.pack===rules.pack),waiting=(kind:string)=>state.waiting.filter(w=>w.kind===kind).length;
  const hives=mine.filter(p=>isHive(names,p.prop)),needHives=rules.hives.count-hives.length-waiting('hive');
  if(needHives>0)for(const spot of spread(seed+':hives:'+day,ground.hiveSpots(),hives,needHives,14)){
    addPiece(state,out,rules,names.hive,{...spot,...HIVE_HANG},day);state.tree[cellKey(spot)]=spot.tree;
  }
  const ants=mine.filter(p=>isAnthill(names,p.prop)),needAnts=rules.anthills.count-ants.length-waiting('ant');
  if(needAnts>0)for(const spot of spread(seed+':ants:'+day,ground.antCells(),ants,needAnts,9))addPiece(state,out,rules,names.anthill,spot,day);
  return out;
}
/** Rain washes the small anthills away and brings the big ones back to small. */
export function natureRain(rules:NatureRules,state:NatureState,list:Piece[],day:number):Piece[]{
  state.rained=day;const names=natureNames(rules);
  return list.flatMap(p=>{
    if(p.pack!==rules.pack||!isAnthill(names,p.prop))return [p];
    if(isBig(names,p.prop)){state.born[cellKey(p)]=day;return [{...p,prop:names.anthill}];}
    forget(state,cellKey(p));wait(state,'ant',day+rules.anthills.respawnDays);return [];
  });
}

/** A big anthill whose bait was collected can point to one *ripe* fruit tree.
 * Rules are data-driven: only games opting in get trails or special fruit.
 * An anthill and a tree each yield at most one trail reward per day. */
export type AntTrail={anthill:string;tree:string;from:{x:number;y:number};to:{x:number;y:number};golden:boolean};
export function antTrails(seed:string,rules:NatureRules,state:NatureState,pieces:readonly Piece[],
    trees:readonly {id:string;x:number;y:number}[]):AntTrail[]{
  const rule=rules.anthills.trail;if(!rule)return [];
  const names=natureNames(rules),used=new Set<string>(),trails:AntTrail[]=[];
  const ants=pieces.filter(p=>p.pack===rules.pack&&p.prop===names.bigAnthill).sort((a,b)=>a.id.localeCompare(b.id));
  for(const a of ants){
    if(state.trailClaims?.['ant:'+a.id]===state.day)continue;
    const candidates=trees.filter(t=>{
      const distance=Math.abs(t.x-a.x)+Math.abs(t.y-a.y);
      return distance>0&&distance<=rule.radius&&!used.has(t.id)&&state.trailClaims?.['tree:'+t.id]!==state.day;
    }).sort((x,y)=>(Math.abs(x.x-a.x)+Math.abs(x.y-a.y))-(Math.abs(y.x-a.x)+Math.abs(y.y-a.y))||x.id.localeCompare(y.id));
    const tree=candidates[0];if(!tree)continue;
    used.add(tree.id);
    trails.push({anthill:a.id,tree:tree.id,from:{x:a.x,y:a.y},to:{x:tree.x,y:tree.y},
      golden:number(seed+':ant-trail:'+state.day+':'+a.id+':'+tree.id)%100<rule.goldenPercent});
  }
  return trails;
}
export function claimAntTrail(state:NatureState,trail:AntTrail){
  const claims=state.trailClaims??={};
  claims['ant:'+trail.anthill]=state.day;claims['tree:'+trail.tree]=state.day;
}
