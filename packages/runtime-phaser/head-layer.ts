/** The single pile over each character: "+N" on top, then one balloon or ring. The name
 *  sits below the feet, so it never pushes the balloon up, with the level-up star at its left.
 *  It is DOM, so it keeps the same size on screen at any zoom.
 *  Every balloon rises out of the head uncrumpling and crumples back down
 *  before it goes — or before the next one takes its place. */
import './head-layer.css';

export type HeadArt={icon:string;image?:string};
export type HeadBubble={icons?:readonly HeadArt[];badge?:'?'|'!'|'✕'|'';dots?:boolean;alert?:boolean;progress?:number};
export type Head={id:string;/** Screen position inside the parent: centre, top of the head and feet. */ x:number;top:number;feet:number;cell:number;
  name?:string;bubble?:HeadBubble;gains:readonly {key:string;text:string;art:HeadArt}[];star?:string};

/** How long a balloon takes to crumple away before the next may rise. */
export const BALLOON_OUT_MS=240;
const still=()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;

const make=(tag:string,cls:string,text?:string)=>{const e=document.createElement(tag);e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const art=(a:HeadArt)=>{if(!a.image)return make('span','hl-emoji',a.icon);const i=make('img','') as HTMLImageElement;i.src=a.image;i.alt='';return i;};

export function createHeadLayer(parent:HTMLElement,onStar:(id:string)=>void){
  const root=make('div','hl');parent.append(root);
  type Unit={el:HTMLElement;stack:HTMLElement;gains:HTMLElement;bubble:HTMLElement;name:HTMLElement;label:HTMLElement;star?:HTMLButtonElement;
    sign:{bubble:string;gains:string};shown:string;want:{sign:string;bubble?:HeadBubble};timer?:ReturnType<typeof setTimeout>};
  const units=new Map<string,Unit>();
  const unit=(id:string)=>{
    let u=units.get(id);if(u)return u;
    const el=make('div','hl-unit'),stack=make('div','hl-stack'),gains=make('div','hl-gains'),bubble=make('div','hl-bubble'),name=make('div','hl-name'),label=make('span','');name.append(label);
    bubble.hidden=true;name.hidden=true;
    el.dataset.who=id;stack.append(gains,bubble);el.append(stack,name);root.append(el);
    units.set(id,u={el,stack,gains,bubble,name,label,sign:{bubble:'',gains:''},shown:'',want:{sign:''}});return u;
  };
  const show=(u:Unit,sign:string,b:HeadBubble|undefined)=>{
    u.shown=sign;u.bubble.hidden=!b;u.bubble.classList.remove('leaving');
    if(!b)return;
    u.bubble.className='hl-bubble'+(b.progress!==undefined?' ring':'')+(b.alert?' alert':'');
    u.bubble.replaceChildren(...b.dots?[make('i',''),make('i',''),make('i','')]:b.alert?[make('b','','!')]:(b.icons??[]).map(art),...b.badge!==undefined?[make('span','hl-badge'+(b.badge?'':' dot'),b.badge)]:[]);
    /* Restart the uncrumple even when the new balloon reuses the element. */
    u.bubble.classList.remove('rising');void u.bubble.offsetWidth;u.bubble.classList.add('rising');
  };
  const settle=(u:Unit)=>{
    u.timer=undefined;
    if(u.want.sign!==u.shown)show(u,u.want.sign,u.want.bubble);
  };
  return {
    update(heads:readonly Head[],scale:number){
      root.style.setProperty('--hs',String(scale));
      const seen=new Set<string>();
      for(const h of heads){
        seen.add(h.id);const u=unit(h.id),raw=h.bubble,b=raw&&(raw.dots||raw.alert||raw.icons?.length||raw.badge!==undefined||raw.progress!==undefined)?raw:undefined;
        u.el.style.transform=`translate(${Math.round(h.x)}px,${Math.round(h.top)}px)`;
        u.name.hidden=!h.name;if(h.name&&u.label.textContent!==h.name)u.label.textContent=h.name;
        u.name.style.top=(h.feet-h.top+4)+'px';
        const sign=b?JSON.stringify({...b,progress:b.progress===undefined?undefined:true}):'';
        u.want={sign,bubble:b};
        if(sign===u.shown&&u.timer){
          /* Wanted again mid-crumple: it uncrumples back instead of vanishing. */
          clearTimeout(u.timer);u.timer=undefined;u.bubble.classList.remove('leaving');
          u.bubble.classList.remove('rising');void u.bubble.offsetWidth;u.bubble.classList.add('rising');
        }
        if(sign!==u.shown&&!u.timer){
          if(!u.shown||still())show(u,sign,b);
          else{
            /* The old balloon crumples first; only then the next rises. */
            u.bubble.classList.remove('rising');u.bubble.classList.add('leaving');
            u.timer=setTimeout(()=>settle(u),BALLOON_OUT_MS);
          }
        }
        if(b?.progress!==undefined)u.bubble.style.setProperty('--p',String(b.progress));
        const gains=h.gains.map(g=>g.key+g.text).join();
        if(gains!==u.sign.gains){u.sign.gains=gains;u.gains.replaceChildren(...h.gains.map(g=>{const line=make('div','hl-gain',g.text);line.append(art(g.art));return line;}));}
        if(h.star&&!u.star){u.star=make('button','hl-star','⭐') as HTMLButtonElement;u.star.type='button';u.star.onclick=()=>onStar(h.id);u.name.prepend(u.star);}
        if(u.star){u.star.hidden=!h.star;if(h.star)u.star.ariaLabel=u.star.title=h.star;}
      }
      for(const [id,u] of units)if(!seen.has(id)){if(u.timer)clearTimeout(u.timer);u.el.remove();units.delete(id);}
    },
    hide(value:boolean){root.hidden=value;}
  };
}
