import type {DialogueChoice} from '../core/events.ts';
import {parseMarkup,revealDelays} from '../core/markup.ts';
export type DialogueOptions={
  /** Letters per second; 0 writes the whole text at once. */
  speed:number;style:'balloon'|'box';
  /** Where the speaker's head is on screen, when a balloon can be anchored. */
  anchor?:(entityId:string|undefined,speaker:string)=>{x:number;y:number;below?:number}|undefined;
};
type Button={id:string;text:string;role?:'continue'|'cancel'|'choice'};
type Request={title:string;line:string;buttons:Button[];kind:'talk'|'popup';required:boolean;signal?:AbortSignal;entityId?:string};
/** Single presentation component for dialogues and popups. No scene-specific markup. */
export class DialogueView{
  private dialog=document.getElementById('dialogue') as HTMLDialogElement;
  private options:DialogueOptions={speed:0,style:'box'};
  configure(options:DialogueOptions){this.options=options;}
  show(speaker:string,line:string,signal?:AbortSignal,entityId?:string):Promise<void>{
    return this.present({title:speaker,line,buttons:[{id:'',text:'▼',role:'continue'}],kind:'talk',required:false,signal,entityId}).then(()=>{});
  }
  choose(speaker:string,line:string,choices:readonly DialogueChoice[],signal?:AbortSignal,entityId?:string):Promise<string>{
    return this.present({title:speaker,line,buttons:choices.map(c=>({id:c.id,text:c.text,role:'choice'})),kind:'talk',required:true,signal,entityId});
  }
  popup(title:string,line:string,label:string,signal?:AbortSignal):Promise<void>{
    return this.present({title,line,buttons:[{id:'',text:label,role:'continue'}],kind:'popup',required:false,signal}).then(()=>{});
  }
  confirm(title:string,line:string,yes:string,no:string,signal?:AbortSignal):Promise<boolean>{
    return this.present({title,line,buttons:[{id:'yes',text:yes,role:'choice'},{id:'no',text:no,role:'cancel'}],kind:'popup',required:true,signal}).then(id=>id==='yes');
  }
  private present({title,line,buttons,kind,required,signal,entityId}:Request):Promise<string>{
    if(signal?.aborted)return Promise.reject(signal.reason);
    const d=this.dialog;if(d.open)return Promise.reject(Error('Dialogue already open'));
    document.getElementById('speaker')!.textContent=title;
    const text=document.getElementById('line')!,typed=document.createElement('span'),rest=document.createElement('span');
    // The unwritten part keeps its space, so the box does not grow while typing.
    rest.style.visibility='hidden';rest.setAttribute('aria-hidden','true');text.replaceChildren(typed,rest);
    const actions=document.getElementById('dialogue-actions')!;actions.replaceChildren();
    const pages=parseMarkup(line),speed=kind==='talk'?this.options.speed:0;
    d.classList.add('ui-message');d.classList.toggle('ui-popup',kind==='popup');
    return new Promise((resolve,reject)=>{
      let selected:string|undefined,typing=false,page=0,typeFrame=0,placeFrame=0,started:number|undefined,times:number[]=[];
      // One span per run of equal effect, written part and still hidden part.
      const write=(n:number)=>{
        const chars=pages[page].chars,render=(target:HTMLElement,from:number,to:number)=>{
          const nodes:HTMLSpanElement[]=[];
          for(let i=from;i<to;i++){
            const fx=chars[i].fx??'',last=nodes[nodes.length-1];
            if(last&&last.dataset.fx===fx)last.textContent+=chars[i].c;
            else{const span=document.createElement('span');span.dataset.fx=fx;if(fx)span.className='ui-fx-'+fx;span.textContent=chars[i].c;nodes.push(span);}
          }
          target.replaceChildren(...nodes);
        };
        render(typed,0,n);render(rest,n,chars.length);
      };
      // Buttons only appear on the last page, once it is fully written.
      const settle=()=>{d.classList.toggle('ui-typing',typing||page<pages.length-1);d.classList.toggle('ui-more',!typing&&page<pages.length-1);};
      const finish=()=>{typing=false;cancelAnimationFrame(typeFrame);write(pages[page].chars.length);settle();};
      const tick=(now:number)=>{
        started??=now;const elapsed=(now-started)/1000;let n=0;while(n<times.length&&times[n]<=elapsed)n++;
        if(n>=times.length)finish();else{write(n);typeFrame=requestAnimationFrame(tick);}
      };
      const start=()=>{
        typing=speed>0;started=undefined;times=revealDelays(pages[page],speed);
        write(typing?0:pages[page].chars.length);settle();
        if(typing)typeFrame=requestAnimationFrame(tick);
      };
      // A click or confirm key completes the text, then turns the page; only then it reaches the buttons.
      const skip=(e:Event)=>{
        if(typing)finish();
        else if(page<pages.length-1){page++;start();}
        else if(!required){selected='';d.close();}
        else return;
        e.preventDefault();e.stopPropagation();
      };
      const place=()=>{
        const at=kind==='talk'&&this.options.style==='balloon'?this.options.anchor?.(entityId,title):undefined;
        d.classList.toggle('ui-balloon',!!at);
        if(at){
          // The balloon is zoomed with the HUD, so its own coordinates are divided by the same factor.
          const s=Number(getComputedStyle(d).zoom)||1,w=d.offsetWidth*s,h=d.offsetHeight*s,left=Math.max(8,Math.min(innerWidth-w-8,at.x-w/2)),below=at.y-h-16<8;
          d.style.left=left/s+'px';d.style.top=(below?Math.min(innerHeight-h-8,(at.below??at.y+64)+12):at.y-h-16)/s+'px';
          d.classList.toggle('ui-below',below);d.style.setProperty('--tail',Math.max(20,Math.min(w/s-20,(at.x-left)/s))+'px');
        }else{d.style.left=d.style.top='';}
        placeFrame=requestAnimationFrame(place);
      };
      const cleanup=()=>{
        cancelAnimationFrame(typeFrame);cancelAnimationFrame(placeFrame);
        d.removeEventListener('cancel',cancel);d.removeEventListener('close',close);d.removeEventListener('click',skip,true);signal?.removeEventListener('abort',abort);
        d.classList.remove('ui-typing','ui-more','ui-balloon','ui-below','ui-popup','ui-message');d.style.left=d.style.top='';actions.replaceChildren();
      };
      const close=()=>{cleanup();if(selected===undefined&&required)reject(Error('Choice cancelled'));else resolve(selected??'');};
      const abort=()=>{cleanup();d.close();reject(signal?.reason);};
      const cancel=(e:Event)=>{if(required)e.preventDefault();};
      for(const {id,text:label,role} of buttons){
        const b=document.createElement('button');b.type='button';b.textContent=label;if(role==='continue'){b.className='ui-continue-icon';b.setAttribute('aria-label','Continuar');b.title='Continuar';}else b.className='ui-choice-box';
        b.onclick=()=>{selected=id;d.close();};
        if(role==='continue')b.id='continue';else b.dataset.choice=id;
        if(role==='cancel')b.dataset.cancel='';
        actions.append(b);
      }
      signal?.addEventListener('abort',abort,{once:true});
      // While the text is being written, any click or confirm key only completes it.
      d.addEventListener('click',skip,true);
      d.addEventListener('close',close,{once:true});d.addEventListener('cancel',cancel);
      d.showModal();start();place();
    });
  }
}
