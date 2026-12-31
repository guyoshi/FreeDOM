/** One small name tag over a thing on the map: the pointed one after the dwell, the picked one
 *  at once. There is only ever one, so two names never disagree on screen.
 *  The DOM keeps it crisp at any zoom, like the piles over the heads. */
import './name-tag.css';
export type NameTag={
  /** Puts the tag above a place of the parent, in pixels; no name hides it. */
  show(name:string|undefined,x:number,y:number):void;
  hide():void;
  /** The name on screen right now, or nothing. */
  shown():string;
  dispose():void;
};
export function createNameTag(parent:HTMLElement):NameTag{
  const el=document.createElement('div');el.className='name-tag';el.hidden=true;parent.append(el);
  let text='';
  return {
    show(name,x,y){
      const clean=(name??'').trim();
      if(!clean){el.hidden=true;return;}
      if(text!==clean){text=clean;el.textContent=clean;}
      el.hidden=false;el.style.left=Math.round(x)+'px';el.style.top=Math.round(y)+'px';
    },
    hide(){el.hidden=true;},
    shown:()=>el.hidden?'':text,
    dispose(){el.remove();}
  };
}
