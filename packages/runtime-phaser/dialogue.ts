import type {DialogueChoice,DialogueVariant} from '../core/events.ts';
import {confirmIcons,defaultLook,defaultMessages,lookOf} from '../core/ui.ts';
import type {Look,Messages,Speaker,TextIcon} from '../core/ui.ts';
import {letterSound} from './letter-sound.ts';
import {iconNode,knowsIcon} from './icon-resolver.ts';
import {playerPrefs} from './prefs.ts';
import {parseMarkup,revealDelays} from '../core/markup.ts';
import type {Char} from '../core/markup.ts';
import {t as tx} from '../core/strings.ts';
export type DialogueOptions={
  /** The project's look and named styles. */
  messages:Messages;
  speaker?:(entityId:string|undefined,speaker:string,expression?:string)=>Speaker;
  /** The picture for [icon=id]; without one the tag stays written, so the mistake is seen. */
  icon?:(id:string)=>TextIcon|undefined;
  /** Where the speaker's head is on screen, when a balloon can be anchored. */
  anchor?:(entityId:string|undefined,speaker:string)=>{x:number;y:number;below?:number}|undefined;
};
type Button={id:string;text:string;role?:'continue'|'cancel'|'choice'};
type Request={title:string;line:string;buttons:Button[];kind:'talk'|'popup';required:boolean;signal?:AbortSignal;entityId?:string;input?:AskOptions;variant?:DialogueVariant};
export type AskOptions={kind:'text'|'number';min?:number;max?:number;maxLength:number};
/** Single presentation component for dialogues and popups. No scene-specific markup. */
const stillMotion=()=>!playerPrefs().motion||typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
export class DialogueView{
  private dialog=document.getElementById('dialogue') as HTMLDialogElement;
  private options:DialogueOptions={messages:{...defaultMessages,speed:0,style:'box',face:'none'}};
  /** A spoken balloon whose line just finished, held open for the next line. */
  private pending?:{timer:ReturnType<typeof setTimeout>;claim:()=>void;expire:()=>Promise<void>};
  configure(options:DialogueOptions){this.options=options;}
  show(speaker:string,line:string,signal?:AbortSignal,entityId?:string,variant?:DialogueVariant):Promise<void>{
    return this.present({title:speaker,line,buttons:[{id:'',text:'',role:'continue'}],kind:'talk',required:false,signal,entityId,variant}).then(()=>{});
  }
  choose(speaker:string,line:string,choices:readonly DialogueChoice[],signal?:AbortSignal,entityId?:string,variant?:DialogueVariant):Promise<string>{
    return this.present({title:speaker,line,buttons:choices.map(c=>({id:c.id,text:c.text,role:'choice'})),kind:'talk',required:true,signal,entityId,variant});
  }
  popup(title:string,line:string,label:string,signal?:AbortSignal):Promise<void>{
    return this.present({title,line,buttons:[{id:'',text:label,role:'continue'}],kind:'popup',required:false,signal}).then(()=>{});
  }
  /** A popup with a field; resolves with what was typed. */
  ask(title:string,line:string,input:AskOptions,signal?:AbortSignal):Promise<string>{
    return this.present({title,line,buttons:[{id:'',text:'OK',role:'choice'}],kind:'popup',required:true,signal,input});
  }
  confirm(title:string,line:string,yes:string,no:string,signal?:AbortSignal):Promise<boolean>{
    return this.present({title,line,buttons:[{id:'yes',text:yes,role:'choice'},{id:'no',text:no,role:'cancel'}],kind:'popup',required:true,signal}).then(id=>id==='yes');
  }
  private present(req:Request):Promise<string>{
    if(req.signal?.aborted)return Promise.reject(req.signal.reason);
    const pending=this.pending;
    if(pending){
      this.pending=undefined;clearTimeout(pending.timer);
      /* The next spoken line straight away reuses the balloon still open:
         only its contents are swapped, with no crumple between lines.
         Anything else waits for the balloon's final crumple first. */
      if(this.dialog.open&&this.ballooned(req)){pending.claim();return this.open(req,true);}
      return pending.expire().then(()=>this.present(req));
    }
    return this.open(req,false);
  }
  /** Whether this request will be a speech balloon anchored to its speaker. */
  private ballooned({kind,title,entityId,variant}:Request){
    return kind==='talk'&&lookOf(this.options.messages,variant?.look).style==='balloon'&&!!this.options.anchor?.(entityId,title);
  }
  private open({title,line,buttons,kind,required,signal,entityId,input,variant}:Request,reused:boolean):Promise<string>{
    const d=this.dialog;if(d.open&&!reused)return Promise.reject(Error('Dialogue already open'));
    document.getElementById('speaker')!.textContent=title;
    const text=document.getElementById('line')!,typed=document.createElement('span'),rest=document.createElement('span');
    // The unwritten part keeps its space, so the box does not grow while typing.
    rest.style.visibility='hidden';rest.setAttribute('aria-hidden','true');text.replaceChildren(typed,rest);
    const actions=document.getElementById('dialogue-actions')!;actions.replaceChildren();
    // Popups keep the theme; only spoken lines take the project's dialogue look.
    const talk=kind==='talk',look=talk?lookOf(this.options.messages,variant?.look):{...defaultLook,speed:0,face:'none' as const};
    const who=talk?this.options.speaker?.(entityId,title,variant?.expression):undefined,sound=who?.voice??look.sound;
    const pages=parseMarkup(line),speed=look.speed*{slow:.5,normal:1,instant:0}[playerPrefs().textSpeed];
    d.classList.add('ui-message');d.classList.toggle('ui-popup',kind==='popup');
    d.classList.toggle('ui-no-motion',stillMotion());
    const anchored=talk&&look.style==='balloon'&&!!this.options.anchor?.(entityId,title);
    const undress=talk?dress(d,look,who,title,anchored):()=>{};
    return new Promise((resolve,reject)=>{
      let selected:string|undefined,typing=false,closing=false,page=0,shown=0,typeFrame=0,placeFrame=0,started:number|undefined,times:number[]=[];
      let resolveClosed:()=>void=()=>{};const closed=new Promise<void>(r=>resolveClosed=r);
      const pictures:Record<number,HTMLElement>[]=pages.map(()=>({}));
      // One span per run of equal effect, written part and still hidden part.
      const write=(n:number)=>{
        const chars=pages[page].chars,render=(target:HTMLElement,from:number,to:number)=>{
          const nodes:HTMLElement[]=[];
          for(let i=from;i<to;i++){
            // The same element moves from the hidden part to the written one, so pictures never blink.
            if(chars[i].icon){nodes.push(pictures[page][i]??=textIcon(chars[i],this.options.icon));continue;}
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
        if(n>shown&&pages[page].chars[n-1]?.c.trim())letterSound(sound);shown=n;
        if(n>=times.length)finish();else{write(n);typeFrame=requestAnimationFrame(tick);}
      };
      const start=()=>{
        typing=speed>0;started=undefined;shown=0;times=revealDelays(pages[page],speed);
        write(typing?0:pages[page].chars.length);settle();
        if(typing)typeFrame=requestAnimationFrame(tick);
      };
      const closeBalloon=()=>{
        if(closing)return;closing=true;
        if(!d.classList.contains('ui-balloon')||stillMotion()){d.close();return;}
        d.classList.add('ui-balloon-out');setTimeout(()=>d.close(),240);
      };
      /* A finished spoken balloon stays open a beat: the next line straight
         away swaps into this same balloon (name, text, buttons, anchor),
         with no squash between lines; if no line follows, this was the
         last one and the balloon crumples back down into the speaker.
         Boxes and popups close as they always did. */
      const done=()=>{
        if(closing)return;
        if(kind!=='talk'||!d.classList.contains('ui-balloon')){closeBalloon();return;}
        closing=true;
        resolve(selected??'');
        const expire=()=>{
          d.classList.remove('ui-balloon-stay');
          if(stillMotion()||!d.open){if(d.open)d.close();return closed;}
          d.classList.add('ui-balloon-out');setTimeout(()=>d.close(),240);return closed;
        };
        const timer=setTimeout(()=>{if(this.pending?.timer===timer)this.pending=undefined;void expire();},0);
        this.pending={timer,expire,claim:()=>{detach();d.classList.add('ui-balloon-stay');}};
      };
      // A click or confirm key completes the text, then turns the page; only then it reaches the buttons.
      const skip=(e:Event)=>{
        if(closing){e.preventDefault();e.stopPropagation();return;}
        if(typing)finish();
        else if(page<pages.length-1){page++;start();}
        else if(!required){selected='';done();}
        else return;
        e.preventDefault();e.stopPropagation();
      };
      const place=()=>{
        const at=talk&&look.style==='balloon'?this.options.anchor?.(entityId,title):undefined;
        if(talk&&!at){
          // A box goes where the style says; "auto" stays away from the speaker.
          const head=look.boxPosition==='auto'?this.options.anchor?.(entityId,title):undefined;
          const side=look.boxPosition==='auto'?(head&&head.y>innerHeight/2?'top':'bottom'):look.boxPosition;
          d.classList.toggle('ui-box-top',side==='top');d.classList.toggle('ui-box-bottom',side==='bottom');
        }
        d.classList.toggle('ui-balloon',!!at);
        if(at){
          // The balloon is zoomed with the HUD, so its own coordinates are divided by the same factor.
          const s=Number(getComputedStyle(d).zoom)||1,w=d.offsetWidth*s,h=d.offsetHeight*s,left=Math.max(8,Math.min(innerWidth-w-8,at.x-w/2)),below=at.y-h-44<8;
          d.style.left=left/s+'px';d.style.top=(below?Math.min(innerHeight-h-8,(at.below??at.y+64)+12):at.y-h-44)/s+'px';
          d.classList.toggle('ui-below',below);d.style.setProperty('--tail',Math.max(20,Math.min(w/s-20,(at.x-left)/s))+'px');
        }else{d.style.left=d.style.top='';}
        placeFrame=requestAnimationFrame(place);
      };
      /* Takes this line off the balloon without closing it, so the next
         line can swap into the same open balloon. */
      const detach=()=>{
        cancelAnimationFrame(typeFrame);cancelAnimationFrame(placeFrame);
        d.removeEventListener('cancel',cancel);d.removeEventListener('close',close);d.removeEventListener('click',skip,true);signal?.removeEventListener('abort',abort);
        undress();d.classList.remove('ui-typing','ui-more','ui-balloon-out');
      };
      const cleanup=()=>{
        detach();
        d.classList.remove('ui-balloon','ui-balloon-stay','ui-no-motion','ui-below','ui-popup','ui-message','ui-box-top','ui-box-bottom');d.style.left=d.style.top='';actions.replaceChildren();
      };
      const close=()=>{cleanup();resolveClosed();if(selected===undefined&&required)reject(Error('Choice cancelled'));else resolve(selected??'');};
      const abort=()=>{if(this.pending){clearTimeout(this.pending.timer);this.pending=undefined;}cleanup();d.close();resolveClosed();reject(signal?.reason);};
      const cancel=(e:Event)=>{e.preventDefault();if(!required){selected='';done();}};
      let field:HTMLInputElement|undefined;
      if(input){
        field=document.createElement('input');field.type=input.kind;field.required=true;field.maxLength=input.maxLength;field.setAttribute('aria-label',title);
        if(input.min!==undefined)field.min=String(input.min);if(input.max!==undefined)field.max=String(input.max);
        field.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();actions.querySelector('button')?.click();}};
        actions.append(field);
      }
      for(const {id,text:label,role} of buttons){
        const b=document.createElement('button');b.type='button';b.append(...labelNodes(label,this.options.icon));if(role==='continue'){b.replaceChildren(iconNode(confirmIcons[look.confirm],{variant:'control',size:18,label:tx('fala.continuar')}));b.className='ui-continue-icon';b.setAttribute('aria-label',tx('fala.continuar'));b.title=tx('fala.continuar');}else b.className='ui-choice-box';
        b.onclick=()=>{if(closing||field&&!field.reportValidity())return;selected=field?field.value:id;done();};
        if(role==='continue')b.id='continue';else b.dataset.choice=id;
        if(role==='cancel')b.dataset.cancel='';
        actions.append(b);
      }
      signal?.addEventListener('abort',abort,{once:true});
      // While the text is being written, any click or confirm key only completes it.
      d.addEventListener('click',skip,true);
      d.addEventListener('close',close,{once:true});d.addEventListener('cancel',cancel);
      /* A reused balloon is already open: no reopening, no rising again. */
      if(!reused)d.showModal();start();place();field?.focus();
    });
  }
}
/** A picture as tall as the text around it, named for screen readers. */
function textIcon(char:Char,find:DialogueOptions['icon']):HTMLElement{
  const found=find?.(char.icon!),fx=char.fx?' ui-fx-'+char.fx:'';
  if(found?.image){const i=document.createElement('img');i.className='ui-icon'+fx;i.src=found.image;i.alt=i.title=found.name;i.draggable=false;return i;}
  /* An item with only a token, or a semantic id the project's catalogue or the
     kit knows, draws through the shared resolver. A truly unknown id stays
     written, so the authoring mistake is seen. Free speech is never rewritten. */
  if(found?.icon)return iconNode(found.icon,{className:'ui-icon-emoji'+fx,label:found.name});
  if(char.icon&&knowsIcon(char.icon))return iconNode(char.icon,{className:'ui-icon-emoji'+fx,label:char.icon});
  const s=document.createElement('span');s.className=fx;s.textContent=`[icon=${char.icon}]`;
  return s;
}
/** Answers take pictures too, but no other tag. */
function labelNodes(label:string,find:DialogueOptions['icon']):(Node|string)[]{
  return label.split(/(\[icon=[a-z0-9_-]+\])/).filter(Boolean).map(part=>{const id=/^\[icon=([a-z0-9_-]+)\]$/.exec(part)?.[1];return id?textIcon({c:'',icon:id},find):part;});
}
const fonts:Record<Look['font'],string>={theme:'',system:'system-ui,sans-serif',serif:'Georgia,serif',mono:'ui-monospace,Consolas,monospace',
  round:'ui-rounded,"Nunito","Segoe UI",system-ui,sans-serif',hand:'"Comic Sans MS","Chalkboard SE",cursive'};
/** Applies one line's look to the dialogue element; returns what takes it off again.
 *  A spoken balloon is the standard white UI balloon: the project's panel,
 *  text and border colours and the speaker's name colour do not dress it. */
function dress(d:HTMLElement,look:Look,who:Speaker|undefined,title:string,balloon=false){
  const speaker=document.getElementById('speaker')!,vars=['--ui-panel','--ui-text','--ui-border'],before=vars.map(v=>d.style.getPropertyValue(v));
  if(!balloon)[look.background,look.textColor,look.borderColor].forEach((c,i)=>{if(c)d.style.setProperty(vars[i],c);});
  d.style.fontFamily=fonts[look.font];d.style.fontSize=look.fontSize+'px';
  speaker.hidden=!look.showName;speaker.style.color=balloon?'':who?.nameColor??'';
  const classes=['ui-anim-'+look.animation,...(look.italic?['ui-italic']:[]),...(look.dashed?['ui-dashed']:[]),...(look.face==='none'?[]:['ui-face-'+look.face])];
  d.classList.add(...classes);
  let face:HTMLElement|undefined;
  if(look.face!=='none'){
    face=document.createElement('div');face.className='ui-face';face.setAttribute('aria-hidden','true');
    if(who?.portrait)face.style.backgroundImage=`url("${who.portrait}")`;
    else if(who?.sheet){
      const {image,width,height,x,y,size}=who.sheet,part=(at:number,total:number)=>total>size?at/(total-size)*100+'%':'0';
      face.classList.add('ui-face-sheet');face.style.backgroundImage=`url("${image}")`;
      face.style.backgroundSize=`${width/size*100}% ${height/size*100}%`;face.style.backgroundPosition=`${part(x,width)} ${part(y,height)}`;
    }else{face.classList.add('ui-face-empty');face.textContent=title.slice(0,1).toUpperCase();}
    d.prepend(face);
  }
  return ()=>{
    face?.remove();d.classList.remove(...classes);vars.forEach((v,i)=>d.style.setProperty(v,before[i]));
    d.style.fontFamily=d.style.fontSize='';speaker.hidden=false;speaker.style.color='';
  };
}
