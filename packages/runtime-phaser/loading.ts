/** System loading screen of the player: shown until assets, map and startup effects are ready. */
export function loadingScreen(root:HTMLElement){
  const bar=root.querySelector<HTMLElement>('i b')!,status=root.querySelector<HTMLElement>('p')!;
  let done=false;
  return {
    get done(){return done;},
    step(text:string,progress:number){if(done)return;status.textContent=text;bar.style.width=Math.round(progress*100)+'%';},
    /** Stays on screen with the reason, so a broken project is never a silent black screen. */
    fail(error:unknown){root.classList.add('failed');status.textContent='Não foi possível iniciar: '+(error instanceof Error?error.message:String(error));},
    finish(){if(done||root.classList.contains('failed'))return;done=true;this.hide();},
    hide(){bar.style.width='100%';root.classList.add('done');setTimeout(()=>{root.hidden=true;root.remove();},500);}
  };
}
