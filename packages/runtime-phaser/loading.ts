import {t as tx} from '../core/strings.ts';
/** System loading screen of the player: shown until assets, map and startup effects are ready.
 *  Entered and left through a smooth white screen, like every loading
 *  screen: white at birth fading off, white again before the reveal. */
export function loadingScreen(root:HTMLElement){
  const veil=document.createElement('div');veil.setAttribute('aria-hidden','true');
  veil.style.cssText='position:absolute;inset:0;background:#fff;opacity:1;pointer-events:none;transition:opacity .6s ease';
  if(getComputedStyle(root).position==='static')root.style.position='relative';
  root.append(veil);requestAnimationFrame(()=>requestAnimationFrame(()=>{veil.style.opacity='0';}));
  const bar=root.querySelector<HTMLElement>('i b')!,status=root.querySelector<HTMLElement>('p')!;
  let done=false;
  return {
    get done(){return done;},
    step(text:string,progress:number){if(done)return;status.textContent=text;bar.style.width=Math.round(progress*100)+'%';},
    /** Stays on screen with the reason, so a broken project is never a silent black screen. */
    fail(error:unknown){veil.style.opacity='0';root.classList.add('failed');status.textContent=tx('carregando.nao_foi_possivel_iniciar')+(error instanceof Error?error.message:String(error));},
    finish(){if(done||root.classList.contains('failed'))return;done=true;this.hide();},
    hide(){bar.style.width='100%';veil.style.opacity='1';
      setTimeout(()=>{root.style.transition='opacity .65s ease';root.classList.add('done');root.style.opacity='0';
        setTimeout(()=>{root.hidden=true;root.remove();},700);},600);}
  };
}
