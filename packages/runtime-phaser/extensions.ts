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
    /** Emotion balloon that follows a head on screen. */
    async emote(symbol:string,anchor:()=>{x:number;y:number}|undefined,ms:number,signal?:AbortSignal){
      const node=document.createElement('div');node.textContent=symbol;
      node.style.cssText='position:fixed;transform:translate(-50%,-100%);background:#fff;border:2px solid #211d3a;border-radius:14px;padding:2px 8px;font-size:22px;line-height:1.3';
      host().append(node);let at=0;
      const move=()=>{const p=anchor();node.hidden=!p;if(p){node.style.left=p.x+'px';node.style.top=p.y+'px';}at=requestAnimationFrame(move);};move();
      node.animate([{scale:0},{scale:1.2},{scale:1}],{duration:220});
      try{await wait(ms,signal);}finally{cancelAnimationFrame(at);node.remove();}
    },
    image(id:string,source:string,position:'center'|'top'|'bottom'|'left'|'right',width:number){
      if(!/^(data:image\/|\/(?!\/)|\.\/)/.test(source))throw Error('Imagem precisa ser um data URL ou um caminho do projeto.');
      this.clearImage(id);
      const img=document.createElement('img');img.dataset.image=id;img.src=source;img.alt='';
      const place={center:'left:50%;top:50%;translate:-50% -50%',top:'left:50%;top:4%;translate:-50%',bottom:'left:50%;bottom:4%;translate:-50%',left:'left:3%;top:50%;translate:0 -50%',right:'right:3%;top:50%;translate:0 -50%'}[position];
      img.style.cssText=`position:absolute;${place};width:${width*100}%;max-height:100%;object-fit:contain`;
      host().append(img);
    },
    clearImage(id?:string){root?.querySelectorAll<HTMLElement>('[data-image]').forEach(e=>{if(!id||e.dataset.image===id)e.remove();});},
    cutscene(enabled:boolean){
      if(!enabled){const old=bars;bars=undefined;if(old){old.style.borderBlockWidth='0';setTimeout(()=>old.remove(),460);}return;}
      if(bars)return;
      bars=document.createElement('div');bars.className='cutscene-bars';
      bars.style.cssText='position:absolute;inset:0;border-block:0 solid #000;transition:border-block-width .45s ease;pointer-events:none';host().append(bars);
      requestAnimationFrame(()=>{if(bars)bars.style.borderBlockWidth='clamp(14px,4.5%,36px)';});
    },
    dispose(){cancelAnimationFrame(frame);root?.remove();root=bars=undefined;}
  };
}
