import Phaser from 'phaser';
/** Starts a real registered Phaser Scene. After commit the transition finishes even on cancel. */
export function transitionScene(source:Phaser.Scene,targetId:string,duration:number,style:'crossfade'|'fade',signal?:AbortSignal,data?:object):Promise<void>{
 signal?.throwIfAborted();
 const target=source.game.scene.getScene(targetId);
 if(!target||target===source||target.sys.isActive()||target.sys.isTransitioning())throw Error('Cena de destino indisponível: '+targetId);
 return new Promise((resolve,reject)=>{
  const src=source.cameras.main,srcAlpha=src.alpha;
  let dstAlpha=1;
  const ended=()=>{src.setAlpha(srcAlpha);target.cameras.main?.setAlpha(dstAlpha);resolve();};
  target.events.once(Phaser.Scenes.Events.TRANSITION_COMPLETE,ended);
  try{
   const ok=source.scene.transition({target:targetId,duration,data,moveAbove:true,allowInput:false,
    onStart:()=>{const cam=target.cameras.main;if(cam){dstAlpha=cam.alpha;cam.setAlpha(0);}},
    onUpdate:(p:number)=>{const cam=target.cameras.main;if(cam){cam.setAlpha(dstAlpha*(style==='fade'?Math.max(0,2*p-1):p));}if(style==='fade')src.setAlpha(srcAlpha*Math.max(0,1-2*p));}
   });
   if(!ok)throw Error('Não foi possível iniciar a transição.');
  }catch(e){target.events.off(Phaser.Scenes.Events.TRANSITION_COMPLETE,ended);src.setAlpha(srcAlpha);reject(e);}
 });
}
