/** Text tags for dialogues, the same ones the Animals project uses. Unknown tags stay as text. */
export type Fx='highlight'|'shake';
/** One letter, or a picture that takes the place of one: `icon` is the id written in [icon=id]. */
export type Char={c:string;fx?:Fx;icon?:string};
export type Page={chars:Char[];waits:Record<number,number>;speeds:Record<number,number>};
export function parseMarkup(text:string):Page[]{
  const pages:Page[]=[];let page:Page={chars:[],waits:{},speeds:{}},fx:Fx|undefined;
  const push=(value:string)=>{for(const c of value)page.chars.push(fx?{c,fx}:{c});};
  for(const part of text.split(/(\[[^\[\]]*\])/)){
    const tag=/^\[([a-z/]+)(?:=([a-z0-9._-]+))?\]$/i.exec(part),name=tag?.[1].toLowerCase(),value=Number(tag?.[2]);
    if(name==='page'||name==='p'){pages.push(page);page={chars:[],waits:{},speeds:{}};fx=undefined;}
    else if(name==='wait'&&!(tag?.[2]&&!(value>=0)))page.waits[page.chars.length]=Math.min(10,value>=0?value:.5);
    else if(name==='speed'&&value>0)page.speeds[page.chars.length]=Math.min(200,value);
    else if(name==='highlight'||name==='shake')fx=name;
    else if(name==='/highlight'||name==='/shake')fx=undefined;
    else if(name==='icon'&&tag?.[2])page.chars.push({c:'\ufffc',icon:tag[2],...fx&&{fx}});
    else if(part)push(part);
  }
  pages.push(page);
  return pages;
}
/** Second at which each letter appears; punctuation adds a short breath. */
export function revealDelays(page:Page,speed:number):number[]{
  if(!speed)return page.chars.map(()=>0);
  let time=0,cps=speed;
  return page.chars.map((char,i)=>{
    cps=page.speeds[i]??cps;
    const previous=i&&page.chars[i-1].c,breath=previous&&'.!?…'.includes(previous)&&char.c===' '?.18:previous===','?.08:0;
    time+=(page.waits[i]??0)+breath+1/cps;
    return time;
  });
}
