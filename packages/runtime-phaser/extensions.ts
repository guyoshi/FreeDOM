/// <reference types="vite/client" />
/** Loads every custom effect in packages/extensions and gives each one a layer over the game view. */
import {resolveParams} from '../extensions/types.ts';
import type {Extension,ExtensionParams} from '../extensions/types.ts';
const files=import.meta.glob<{default?:Extension}>('../extensions/*.ts',{eager:true});
export const extensions=Object.values(files).map(f=>f.default).filter((e):e is Extension=>!!e);
export function screenEffects(view:()=>Element){
  let root:HTMLElement|undefined,bars:HTMLElement|undefined,frame=0;
  // The layer follows the view, which may move or resize.
  const follow=()=>{
    if(!root)return;
    // Only the part of the view its container actually shows, so nothing spills over the editor.
    const element=view(),box=element.getBoundingClientRect(),clip=element.parentElement?.getBoundingClientRect()??box;
    const left=Math.max(box.left,clip.left),top=Math.max(box.top,clip.top);
    Object.assign(root.style,{left:left+'px',top:top+'px',width:Math.max(0,Math.min(box.right,clip.right)-left)+'px',height:Math.max(0,Math.min(box.bottom,clip.bottom)-top)+'px'});
    frame=requestAnimationFrame(follow);
  };
  const host=()=>{
    if(!root){root=document.createElement('div');root.className='screen-effects';root.style.cssText='position:fixed;pointer-events:none;overflow:hidden;z-index:5';document.body.append(root);follow();}
    return root;
  };
  const wait=(ms:number,signal?:AbortSignal)=>new Promise<void>((resolve,reject)=>{
    signal?.throwIfAborted();
    const stop=()=>{clearTimeout(timer);reject(signal!.reason);},timer=setTimeout(()=>{signal?.removeEventListener('abort',stop);resolve();},ms);
    signal?.addEventListener('abort',stop,{once:true});
  });
  return {
    async run(name:string,params:ExtensionParams,signal?:AbortSignal){
      const found=extensions.find(e=>e.name===name);if(!found)throw Error('Efeito sob medida não encontrado: '+name);
      const resolved=resolveParams(found,params),layer=document.createElement('div');
      layer.dataset.effect=name;layer.style.cssText='position:absolute;inset:0';host().append(layer);
      try{await found.run({layer,params:resolved,signal,wait:ms=>wait(ms,signal)});}
      catch(e){layer.remove();throw e;}
    },
    clear(){root?.querySelectorAll('[data-effect]').forEach(e=>e.remove());},
    cutscene(enabled:boolean){
      if(!enabled){bars?.remove();bars=undefined;return;}
      if(bars)return;
      bars=document.createElement('div');bars.className='cutscene-bars';
      bars.style.cssText='position:absolute;inset:0;border-block:clamp(20px,9%,70px) solid #000';host().append(bars);
    },
    dispose(){cancelAnimationFrame(frame);root?.remove();root=bars=undefined;}
  };
}
