/** DOM-free preview adapter: dialogues are delegated, camera and effects are only listed. */
import type {EventPort} from '../core/events.ts';
export type PreviewDialogue=Pick<EventPort,'showDialogue'|'chooseDialogue'|'showPopup'|'confirmPopup'|'showToast'>;
export function previewPort(dialogue:PreviewDialogue,log:(line:string)=>void):EventPort{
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
    setAmbientLight:c=>note('luz ambiente '+c),burstParticles:(e,n)=>note(`${n} partículas em ${e}`)
  };
}
