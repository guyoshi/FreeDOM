/** Conversations with choices: which tree a resident opens today. Pure rules; the trees are game data. */
import {z} from 'zod';
export const TALK_KINDS=['fight','request','teach','errand','praise','opinion','day','loose'] as const;
export const TALK_EFFECTS=['none','like','dislike','mediate','side','cheer','deliver','refuse','pick'] as const;
export type TalkKind=typeof TALK_KINDS[number];
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/),text=z.string().min(1).max(300);
export const talkTreeSchema=z.strictObject({id,kind:z.enum(TALK_KINDS),/** Only this resident; without it, anyone. */ who:id.optional(),
  /** `first`: the first confirmed conversation, once. `early`: the next one, once, no order required beyond that. */ stage:z.enum(['first','early']).optional(),
  /** `teach`: opens while the player owns this and nobody has shown it yet. */ item:id.optional(),
  /** May use {eu}, {outro}, {item}, {n} and {motivo}. */ ask:text,
  answers:z.array(z.strictObject({text:z.string().min(1).max(60),effect:z.enum(TALK_EFFECTS),reply:z.union([text,z.array(text).min(1).max(4)])})).max(3),
  /** `errand`: the question before the backpack opens. */ pick:text.optional()});
export type TalkTree=z.infer<typeof talkTreeSchema>;
/** A tree comes back after this many days. */
export const REPEAT_DAYS=14;
/** What is true for one resident right now. `other` is who the line would be about. */
export type TalkContext={who:string;day:number;hour:number;
  /** The player has already had a confirmed conversation with this resident. */ met?:boolean;
  fight?:string;request?:boolean;friends:string[];known:string[];
  /** Items the player owns that nobody has explained. */ untaught:string[];reason?:boolean};
export type TalkPick={tree:TalkTree;other?:string};
const read=(seen:string)=>new Map(seen.split(',').filter(Boolean).map(x=>{const [k,d]=x.split(':');return [k,Number(d)] as const;}));
const keyOf=(p:TalkPick)=>p.other?p.tree.id+'/'+p.other:p.tree.id;
/** Records the tree as told, forgetting what may come back anyway. */
export function told(seen:string,p:TalkPick,day:number){
  const map=read(seen);// What was taught stays taught.
  map.set(keyOf(p),p.tree.kind==='teach'||p.tree.stage?1e9:day);
  return [...map].filter(([,d])=>d>day||day-d<REPEAT_DAYS).map(([k,d])=>k+':'+d).join(',');
}
/** Trouble first, then what they ask for, then teaching, then the rest in turns. */
export function pickTalk(trees:readonly TalkTree[],c:TalkContext,seen:string):TalkPick|undefined{
  const done=read(seen),turn=[...c.who].reduce((n,x)=>n+x.charCodeAt(0),c.day);
  const about=(kind:TalkKind):(string|undefined)[]=>{
    switch(kind){
      case 'fight':return c.fight?[c.fight]:[];
      case 'request':return c.request?[undefined]:[];
      case 'teach':return c.untaught.length?[undefined]:[];
      case 'errand':case 'praise':return c.friends;
      case 'opinion':return c.known;
      case 'day':return c.reason&&c.hour>=17?[undefined]:[];
      default:return [undefined];
    }
  };
  const find=(kind:TalkKind):TalkPick|undefined=>{
    const others=about(kind);if(!others.length)return;
    let list=trees.filter(t=>t.kind===kind&&!t.stage&&(!t.who||t.who===c.who)&&(kind!=='teach'||!!t.item&&c.untaught.includes(t.item)));
    // Its own way of saying it wins over the common one.
    if(list.some(t=>t.who))list=list.filter(t=>t.who);
    const all=list.flatMap(tree=>others.map(other=>({tree,other})));
    // A request is about what is open today, so it may come again.
    const open=kind==='request'?all:all.filter(p=>c.day-(done.get(keyOf(p))??-REPEAT_DAYS)>=REPEAT_DAYS);
    return open.length?open[turn%open.length]:undefined;
  };
  // A first conversation introduces the resident before anything else; the
  // early alternative follows it, ahead of small talk but never over trouble.
  const staged=(stage:'first'|'early'):TalkPick|undefined=>{
    const tree=trees.find(t=>t.stage===stage&&(!t.who||t.who===c.who)&&!done.has(t.id));
    return tree?{tree}:undefined;};
  if(!c.met){const p=staged('first');if(p)return p;}
  for(const kind of ['fight','request','teach'] as const){const p=find(kind);if(p)return p;}
  if(c.met){const p=staged('early');if(p)return p;}
  const rest=(['errand','praise','opinion','day'] as const).map(find).filter((p):p is TalkPick=>!!p);
  return rest.length?rest[turn%rest.length]:find('loose');
}
export const fillTalk=(line:string,values:Record<string,string|number|undefined>)=>line.replace(/\{(eu|outro|item|n|motivo)\}/g,(m,k:string)=>String(values[k]??m));
