/** What shows over a character's head. One balloon or ring at a time, picked here by priority. */
export type HeadState={
  /** Startled, or a fish is pulling. */ scared?:boolean;
  /** An acting emote asked for by an event. */ emote?:string;
  /** Has something pending to say. */ wantsTalk?:boolean;
  /** Needs, as item ids, the most urgent first. */ need?:readonly string[];
  /** What it was asked for and does not have. */ missing?:readonly string[];
  /** The catch got away. */ escaped?:boolean;
  work?:{progress:number;icon:string;image?:string};
  daily?:{kind:'dots'|'text'|'sleep';text?:string;talk?:boolean};
  /** Could be talked to, with nothing pending. Never a balloon by itself. */ canTalk?:boolean;
};
export type Bubble=
  |{kind:'alert'}|{kind:'emote';text:string}|{kind:'talk';important:boolean}
  |{kind:'need';item:string}|{kind:'missing';items:readonly string[]}|{kind:'full'}|{kind:'escaped'}
  |{kind:'work';progress:number;icon:string;image?:string}
  |{kind:'sleep'}|{kind:'dots'}|{kind:'emoji';text:string};

/** Short phrases become a picture: the first emoji in the phrase, else the talking dots. */
const emojiOf=(text:string)=>text.match(/\p{Extended_Pictographic}️?/u)?.[0];

export function pickBubble(s:HeadState):Bubble|undefined{
  if(s.scared)return {kind:'alert'};
  if(s.emote)return {kind:'emote',text:s.emote};
  if(s.wantsTalk)return {kind:'talk',important:true};
  if(s.need?.length)return {kind:'need',item:s.need[0]};
  if(s.missing?.length)return s.missing.includes('need:bag')?{kind:'full'}:s.missing.every(i=>i.startsWith('need:'))?{kind:'need',item:s.missing[0]}:{kind:'missing',items:s.missing.slice(0,3)};
  if(s.escaped)return {kind:'escaped'};
  // Small talk shows for a moment over the work ring.
  if(s.work&&!s.daily?.talk)return {kind:'work',...s.work};
  if(s.daily){
    if(s.daily.kind==='sleep')return {kind:'sleep'};
    const face=s.daily.kind==='text'?emojiOf(s.daily.text??''):undefined;
    return face?{kind:'emoji',text:face}:{kind:'dots'};
  }
  return undefined;
}
