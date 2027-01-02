/** Turns keyboard, gamepad, mouse and touch into action presses. Plain browser APIs, no Phaser. */
import type {Controls} from '../core/input.ts';
import {actionsFor,padButton} from '../core/input.ts';
import {playerPrefs} from './prefs.ts';
import {t as tx} from '../core/strings.ts';
const AXIS=.5;
/** Which kind of device was used last, on <body data-device>: controller button hints only show for 'pad'. */
export function useDevice(kind:'pad'|'keys'){if(typeof document!=='undefined'&&document.body.dataset.device!==kind)document.body.dataset.device=kind;}
function padCodes():Set<string>{
  const codes=new Set<string>();
  for(const pad of navigator.getGamepads?.()??[]){
    if(!pad)continue;
    pad.buttons.forEach((b,i)=>{if(b.pressed)codes.add('pad:b'+padButton(pad.id,i));});
    const swap=playerPrefs().swapSticks;
    pad.axes.forEach((v,i)=>{if(Math.abs(v)>AXIS&&i<4)codes.add(`pad:a${swap?(i+2)%4:i}${v<0?'-':'+'}`);});
  }
  return codes;
}
export type InputOptions={press:(action:string)=>void;release?:(action:string)=>void;
  /** Element that receives bound mouse buttons. */
  mouse?:HTMLElement;
  /** Keys typed inside these elements stay with the page. */
  ignore?:string};
export class Input{
  private held=new Set<string>();private counts=new Map<string,number>();private pads=new Set<string>();private frame=0;private off=new AbortController();
  private controls:Controls;private options:InputOptions;
  constructor(controls:Controls,options:InputOptions){
    this.controls=controls;this.options=options;
    const signal=this.off.signal,ignore=options.ignore??'input,select,textarea';
    addEventListener('keydown',()=>useDevice('keys'),{signal,capture:true});
    for(const type of ['pointerdown','pointermove'] as const)addEventListener(type,e=>{if(e.isTrusted&&(type==='pointerdown'||e.movementX||e.movementY))useDevice('keys');},{signal,capture:true});
    addEventListener('keydown',e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||(e.target as HTMLElement).closest?.(ignore))return;
      const code='key:'+e.code;
      if(!actionsFor(this.controls,code).length)return;
      e.preventDefault();if(!e.repeat)this.set(code,true);
    },{signal});
    addEventListener('keyup',e=>this.set('key:'+e.code,false),{signal});
    addEventListener('blur',()=>this.clear(),{signal});
    options.mouse?.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')this.set('mouse:'+e.button,true);},{signal});
    addEventListener('pointerup',e=>this.set('mouse:'+e.button,false),{signal});
    options.mouse?.addEventListener('contextmenu',e=>e.preventDefault(),{signal});
    // Browsers only report a gamepad after one of its buttons is pressed; it has to be polled.
    const poll=()=>{
      const now=padCodes();
      for(const c of now)if(!this.pads.has(c)){useDevice('pad');this.set(c,true);}
      for(const c of this.pads)if(!now.has(c))this.set(c,false);
      this.pads=now;this.frame=requestAnimationFrame(poll);
    };
    this.pads=padCodes();poll();
  }
  isDown(action:string){return (this.counts.get(action)??0)>0;}
  /** Also used by the on-screen buttons. */
  set(code:string,down:boolean){
    if(this.held.has(code)===down)return;
    if(down)this.held.add(code);else this.held.delete(code);
    for(const action of actionsFor(this.controls,code)){
      const before=this.counts.get(action)??0,after=Math.max(0,before+(down?1:-1));
      this.counts.set(action,after);
      if(!before&&after)this.options.press(action);
      if(before&&!after)this.options.release?.(action);
    }
  }
  clear(){for(const code of [...this.held])this.set(code,false);}
  dispose(){this.off.abort();cancelAnimationFrame(this.frame);this.held.clear();this.counts.clear();}
}
/** Gamepad/keyboard navigation inside an open dialog. Returns false when the dialog is closed or the action is not navigation. */
export function dialogInput(dialog:HTMLDialogElement,action:string):boolean{
  if(!dialog.open)return false;
  const list=Array.from(dialog.querySelectorAll<HTMLElement>('button,a')),at=list.indexOf(document.activeElement as HTMLElement);
  if(action==='up'||action==='left')list[(at<=0?list.length:at)-1]?.focus();
  else if(action==='down'||action==='right')list[(at+1)%list.length]?.focus();
  else if(action==='interact')(list[at]??list[0])?.click();
  else return false;
  return true;
}
/** Virtual stick for the direction bindings and one button per action bound to the screen. */
export function touchPad(parent:HTMLElement,controls:Controls,input:Input):HTMLElement{
  const root=document.createElement('div');root.className='touchpad';
  const stick=document.createElement('div');stick.className='stick';stick.setAttribute('aria-label',tx('controle.analogico'));
  const knob=document.createElement('i');stick.append(knob);
  let pointer:number|undefined,current:string[]=[];
  // Up to two directions at once give the diagonals.
  const aim=(dirs:string[])=>{for(const d of current)if(!dirs.includes(d))input.set('touch:'+d,false);for(const d of dirs)if(!current.includes(d))input.set('touch:'+d,true);current=dirs;};
  const track=(e:PointerEvent)=>{
    if(e.pointerId!==pointer)return;
    const r=stick.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*2-1,y=(e.clientY-r.top)/r.height*2-1,length=Math.hypot(x,y);
    knob.style.transform=`translate(${x/Math.max(1,length)*34}px,${y/Math.max(1,length)*34}px)`;
    const side=.38*length;
    aim(length<.3?[]:[...(x<-side?['left']:x>side?['right']:[]),...(y<-side?['up']:y>side?['down']:[])]);
  };
  const end=(e:PointerEvent)=>{if(e.pointerId!==pointer)return;pointer=undefined;knob.style.transform='';aim([]);};
  stick.onpointerdown=e=>{pointer=e.pointerId;stick.setPointerCapture(e.pointerId);track(e);};
  stick.onpointermove=track;stick.onpointerup=end;stick.onpointercancel=end;
  const buttons=document.createElement('div');buttons.className='touch-buttons';
  for(const action of controls.actions)for(const code of action.bindings){
    if(!code.startsWith('touch:')||['touch:up','touch:down','touch:left','touch:right'].includes(code))continue;
    const b=document.createElement('button');b.type='button';b.textContent=action.name;
    b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);input.set(code,true);};
    b.onpointerup=b.onpointercancel=()=>input.set(code,false);
    buttons.append(b);
  }
  root.append(stick,buttons);parent.append(root);return root;
}
/** Waits for the next key or gamepad button/stick; mouse buttons are reported by `area`. Returns a disposer. */
export function capture(area:HTMLElement,done:(code:string|null)=>void):()=>void{
  const off=new AbortController();let frame=0,before=padCodes();
  const stop=()=>{off.abort();cancelAnimationFrame(frame);};
  const finish=(code:string|null)=>{stop();done(code);};
  addEventListener('keydown',e=>{e.preventDefault();e.stopPropagation();finish(e.code==='Escape'?null:'key:'+e.code);},{signal:off.signal,capture:true});
  area.addEventListener('pointerdown',e=>{e.preventDefault();finish('mouse:'+e.button);},{signal:off.signal});
  area.addEventListener('contextmenu',e=>e.preventDefault(),{signal:off.signal});
  const poll=()=>{
    const now=padCodes();
    for(const c of now)if(!before.has(c))return finish(c);
    before=now;frame=requestAnimationFrame(poll);
  };
  poll();return stop;
}
