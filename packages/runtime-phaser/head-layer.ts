/** The single pile over each character: "+N" on top, then one balloon or ring. The name
 *  sits below the feet, so it never pushes the balloon up, with the level-up star at its left.
 *  It is DOM, so it keeps the same size on screen at any zoom.
 *  A balloon rises out of the head uncrumpling when it first appears and
 *  crumples back down when it finally goes; swapping straight to the next
 *  balloon only replaces the contents of the one already open. While open it
 *  breathes with a slow, small pulse (hl-pulse in the CSS), each resident
 *  offset by a negative delay hashed from their id so nobody pulses in chorus. */
import './head-layer.css';
import {icon,icons} from './ui-kit.ts';
import {iconNode,iconVersion} from './icon-resolver.ts';

/** `kit` names a UI-kit icon (drawn in `kitColor`); it wins over image and emoji. */
export type HeadArt={icon:string;image?:string;kit?:keyof typeof icons;kitColor?:string};
export type HeadBubble={icons?:readonly HeadArt[];badge?:'?'|'!'|'✕'|'';dots?:boolean;alert?:boolean;progress?:number;
  /** A whole phrase in the standard white balloon, dark letters: the cold line. */ text?:string};
export type Head={id:string;/** Screen position inside the parent: centre, top of the head and feet. */ x:number;top:number;feet:number;cell:number;
  name?:string;discovery?:boolean;bubble?:HeadBubble;gains:readonly {key:string;text:string;art:HeadArt}[];star?:string};

/** How long a balloon takes to crumple away when nothing follows it. */
export const BALLOON_OUT_MS=240;
const still=()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
/* Where in the 2.8s pulse cycle this resident starts: a stable hash of the id
   as a negative delay, so the same person always breathes at their own phase. */
const pulseDelay=(id:string)=>{let h=0;for(let i=0;i<id.length;i++)h=(h*31+id.charCodeAt(i))>>>0;return `-${(h%2800)/1000}s`;};

const make=(tag:string,cls:string,text?:string)=>{const e=document.createElement(tag);e.className=cls;if(text!==undefined)e.textContent=text;return e;};
/* Real item art first, then the shared resolver (project catalogue, embedded
   picture, kit, emoji). A kit named by the caller still wins, as before. */
const art=(a:HeadArt)=>{if(a.kit)return icon(a.kit,32,a.kitColor);if(!a.image)return iconNode(a.icon,{size:32,className:'hl-emoji'});const i=make('img','') as HTMLImageElement;i.src=a.image;i.alt='';return i;};

export function createHeadLayer(parent:HTMLElement,onStar:(id:string)=>void){
  const root=make('div','hl');parent.append(root);
  type Unit={el:HTMLElement;stack:HTMLElement;gains:HTMLElement;bubble:HTMLElement;name:HTMLElement;label:HTMLElement;star?:HTMLButtonElement;
    sign:{bubble:string;gains:string};shown:string;want:{sign:string;bubble?:HeadBubble};timer?:ReturnType<typeof setTimeout>};
  const units=new Map<string,Unit>();
  const unit=(id:string)=>{
    let u=units.get(id);if(u)return u;
    const el=make('div','hl-unit'),stack=make('div','hl-stack'),gains=make('div','hl-gains'),bubble=make('div','hl-bubble'),name=make('div','hl-name'),label=make('span','');name.append(label);
    bubble.hidden=true;name.hidden=true;bubble.style.setProperty('--hl-pulse-delay',pulseDelay(id));
    el.dataset.who=id;stack.append(gains,bubble);el.append(stack,name);root.append(el);
    units.set(id,u={el,stack,gains,bubble,name,label,sign:{bubble:'',gains:''},shown:'',want:{sign:''}});return u;
  };
  /* `animate` only for the first opening: a straight swap into the balloon
     already open replaces its contents with no crumple either way. */
  const show=(u:Unit,sign:string,b:HeadBubble|undefined,animate=true)=>{
    u.shown=sign;u.bubble.hidden=!b;u.bubble.classList.remove('leaving');
    if(!b)return;
    u.bubble.className='hl-bubble'+(b.progress!==undefined?' ring':'')+(b.alert?' alert':'')+(b.text?' words':'');
    u.bubble.replaceChildren(...b.text?[make('span','hl-words',b.text)]:b.dots?[make('i',''),make('i',''),make('i','')]:b.alert?[make('b','','!')]:(b.icons??[]).map(art),...b.badge!==undefined?[make('span','hl-badge'+(b.badge?'':' dot'),b.badge)]:[]);
    if(animate&&!still()){void u.bubble.offsetWidth;u.bubble.classList.add('rising');}
  };
  const settle=(u:Unit)=>{
    u.timer=undefined;
    /* The old balloon finished crumpling away, so whatever is wanted now
       is a first opening again. */
    if(u.want.sign!==u.shown)show(u,u.want.sign,u.want.bubble);
  };
  return {
    update(heads:readonly Head[],scale:number){
      root.style.setProperty('--hs',String(scale));
      const seen=new Set<string>();
      for(const h of heads){
        seen.add(h.id);const u=unit(h.id),raw=h.bubble,b=raw&&(raw.dots||raw.alert||raw.text||raw.icons?.length||raw.badge!==undefined||raw.progress!==undefined)?raw:undefined;
        u.el.classList.toggle('hl-discovery',!!h.discovery);
        u.el.style.transform=`translate(${Math.round(h.x)}px,${Math.round(h.top)}px)`;
        u.name.hidden=!h.name;if(h.name&&u.label.textContent!==h.name)u.label.textContent=h.name;
        u.name.style.top=(h.feet-h.top+4)+'px';
        const sign=b?JSON.stringify({...b,progress:b.progress===undefined?undefined:true,icons:iconVersion()}):'';
        u.want={sign,bubble:b};
        if(sign===u.shown&&u.timer){
          /* Wanted again mid-crumple: it simply stays, no squash back. */
          clearTimeout(u.timer);u.timer=undefined;u.bubble.classList.remove('leaving','rising');
        }
        if(sign!==u.shown){
          if(!sign&&u.shown&&!still()){
            /* Nothing follows: the balloon crumples back down into the head,
               once; later frames leave the crumple to finish. */
            if(!u.timer){
              u.bubble.classList.remove('rising');u.bubble.classList.add('leaving');
              u.timer=setTimeout(()=>settle(u),BALLOON_OUT_MS);
            }
          }else{
            if(u.timer){clearTimeout(u.timer);u.timer=undefined;}
            /* First opening rises; a straight swap only replaces contents. */
            show(u,sign,b,!u.shown);
          }
        }
        if(b?.progress!==undefined)u.bubble.style.setProperty('--p',String(b.progress));
        const gains=h.gains.map(g=>g.key+g.text).join()+':'+iconVersion();
        if(gains!==u.sign.gains){u.sign.gains=gains;u.gains.replaceChildren(...h.gains.map(g=>{const line=make('div','hl-gain',g.text);line.append(art(g.art));return line;}));}
        if(h.star&&!u.star){u.star=make('button','hl-star') as HTMLButtonElement;u.star.append(icon('star',18));u.star.type='button';u.star.onclick=()=>onStar(h.id);u.name.prepend(u.star);}
        if(u.star){u.star.hidden=!h.star;if(h.star)u.star.ariaLabel=u.star.title=h.star;}
      }
      for(const [id,u] of units)if(!seen.has(id)){if(u.timer)clearTimeout(u.timer);u.el.remove();units.delete(id);}
    },
    hide(value:boolean){root.hidden=value;}
  };
}
