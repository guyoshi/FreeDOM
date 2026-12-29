/** The single pile over each character: "+N" on top, then one balloon or ring. The name
 *  sits below the feet, so it never pushes the balloon up, and the star beside the body.
 *  It is DOM, so it keeps the same size on screen at any zoom. */
import './head-layer.css';

export type HeadArt={icon:string;image?:string};
export type HeadBubble={icons?:readonly HeadArt[];badge?:'?'|'!'|'✕'|'';dots?:boolean;alert?:boolean;progress?:number};
export type Head={id:string;/** Screen position inside the parent: centre, top of the head and feet. */ x:number;top:number;feet:number;cell:number;
  name?:string;bubble?:HeadBubble;gains:readonly {key:string;text:string;art:HeadArt}[];star?:string};

const make=(tag:string,cls:string,text?:string)=>{const e=document.createElement(tag);e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const art=(a:HeadArt)=>{if(!a.image)return make('span','hl-emoji',a.icon);const i=make('img','') as HTMLImageElement;i.src=a.image;i.alt='';return i;};

export function createHeadLayer(parent:HTMLElement,onStar:(id:string)=>void){
  const root=make('div','hl');parent.append(root);
  type Unit={el:HTMLElement;stack:HTMLElement;gains:HTMLElement;bubble:HTMLElement;name:HTMLElement;star?:HTMLButtonElement;sign:{bubble:string;gains:string}};
  const units=new Map<string,Unit>();
  const unit=(id:string)=>{
    let u=units.get(id);if(u)return u;
    const el=make('div','hl-unit'),stack=make('div','hl-stack'),gains=make('div','hl-gains'),bubble=make('div','hl-bubble'),name=make('div','hl-name');
    bubble.hidden=true;name.hidden=true;
    el.dataset.who=id;stack.append(gains,bubble);el.append(stack,name);root.append(el);
    units.set(id,u={el,stack,gains,bubble,name,sign:{bubble:'',gains:''}});return u;
  };
  return {
    update(heads:readonly Head[],scale:number){
      root.style.setProperty('--hs',String(scale));
      const seen=new Set<string>();
      for(const h of heads){
        seen.add(h.id);const u=unit(h.id),raw=h.bubble,b=raw&&(raw.dots||raw.alert||raw.icons?.length||raw.badge!==undefined||raw.progress!==undefined)?raw:undefined;
        u.el.style.transform=`translate(${Math.round(h.x)}px,${Math.round(h.top)}px)`;
        u.name.hidden=!h.name;if(h.name&&u.name.textContent!==h.name)u.name.textContent=h.name;
        u.name.style.top=(h.feet-h.top+4)+'px';
        const sign=b?JSON.stringify({...b,progress:b.progress===undefined?undefined:true}):'';
        if(sign!==u.sign.bubble){
          u.sign.bubble=sign;u.bubble.hidden=!b;
          if(b){
            u.bubble.className='hl-bubble'+(b.progress!==undefined?' ring':'')+(b.alert?' alert':'');
            u.bubble.replaceChildren(...b.dots?[make('i',''),make('i',''),make('i','')]:b.alert?[make('b','','!')]:(b.icons??[]).map(art),...b.badge!==undefined?[make('span','hl-badge'+(b.badge?'':' dot'),b.badge)]:[]);
          }
        }
        if(b?.progress!==undefined)u.bubble.style.setProperty('--p',String(b.progress));
        const gains=h.gains.map(g=>g.key+g.text).join();
        if(gains!==u.sign.gains){u.sign.gains=gains;u.gains.replaceChildren(...h.gains.map(g=>{const line=make('div','hl-gain',g.text);line.append(art(g.art));return line;}));}
        if(h.star&&!u.star){u.star=make('button','hl-star','⭐') as HTMLButtonElement;u.star.type='button';u.star.onclick=()=>onStar(h.id);u.el.append(u.star);}
        if(u.star){
          u.star.hidden=!h.star;if(h.star)u.star.ariaLabel=u.star.title=h.star;
          u.star.style.left=h.cell*.5+12*scale+'px';u.star.style.top=(h.feet-h.top)*.55+'px';
        }
      }
      for(const [id,u] of units)if(!seen.has(id)){u.el.remove();units.delete(id);}
    },
    hide(value:boolean){root.hidden=value;}
  };
}
