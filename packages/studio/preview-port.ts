/** DOM-free preview adapter: dialogues are delegated, camera and effects are only listed. */
import type {EventPort} from '../core/events.ts';
export type PreviewDialogue=Pick<EventPort,'showDialogue'|'chooseDialogue'|'showPopup'|'confirmPopup'|'showToast'>;
/** What a screen that draws the map can do for real; otherwise it is only listed. */
export type PreviewStage=Pick<EventPort,'moveTo'|'moveRoute'|'faceActor'|'jumpActor'|'teleportActor'|'transferPlayer'|'setCutscene'|'runExtension'|'clearExtensions'>;
export function previewPort(dialogue:PreviewDialogue,log:(line:string)=>void,stage:PreviewStage={}):EventPort{
  const note=async(text:string)=>log(text);
  return {
    showDialogue:dialogue.showDialogue,chooseDialogue:dialogue.chooseDialogue,
    showPopup:dialogue.showPopup??((title,text)=>note(`popup: ${title} — ${text}`)),
    confirmPopup:dialogue.confirmPopup??(async(title,text)=>{await note(`confirmação: ${title} — ${text} (respondido: sim)`);return true;}),
    showToast:dialogue.showToast??((text,style)=>log(`alerta ${style}: ${text}`)),
    focusCamera:(e,z)=>note(`câmera: foco em ${e}, zoom ${z}`),resetCamera:()=>note('câmera: normal'),
    followCamera:(e,z)=>note(`câmera: seguindo ${e}, zoom ${z}`),stopCameraFollow:()=>note('câmera: parou de seguir'),
    wait:ms=>new Promise(resolve=>setTimeout(resolve,ms)),shakeCamera:()=>note('câmera: tremor'),
    flashCamera:(_,c)=>note('flash '+c),fadeCamera:(d,_,c)=>note(`fade ${d} ${c}`),
    applyEffect:e=>note(JSON.stringify(e)),
    moveTo:(e,x,y)=>note(`${e} anda até ${x},${y}`),moveRoute:(e,steps)=>note(`${e} segue rota: ${steps.join(', ')}`),
    faceActor:(e,d)=>note(`${e} vira para ${d}`),jumpActor:e=>note(e+' pula'),teleportActor:(e,x,y)=>note(`${e} aparece em ${x},${y}`),
    transferPlayer:(m,x,y)=>note(`vai para o mapa ${m} em ${x},${y}`),setCutscene:on=>note('cutscene: '+(on?'ligada':'desligada')),
    runExtension:name=>note('efeito sob medida: '+name),clearExtensions:()=>note('efeitos sob medida removidos'),
    ...stage,
    setAmbientLight:c=>note('luz ambiente '+c),burstParticles:(e,n)=>note(`${n} partículas em ${e}`)
  };
}
