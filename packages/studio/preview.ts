/** Logic preview: real dialogues; camera and effects are listed, not rendered. */
import type {EventPort} from '../core/events.ts';
import {EventRunner} from '../core/events.ts';
import {DialogueView} from '../runtime-phaser/dialogue.ts';
import type {DraftRecipe} from '../core/event-editor.ts';
const dialogue=new DialogueView();
let runner=new EventRunner();
export const resetEventState=()=>{runner=new EventRunner();};
export const eventRunning=()=>runner.active;
export async function playEvent(id:string,library:readonly DraftRecipe[],entityIds:readonly string[],log:(line:string)=>void){
  const root=library.find(r=>r.id===id);if(!root)throw Error('Evento não encontrado: '+id);
  const note=async(text:string)=>log(text);
  const port:EventPort={
    showDialogue:(s,t)=>dialogue.show(s,t),chooseDialogue:(s,t,c)=>dialogue.choose(s,t,c),
    focusCamera:(e,z)=>note(`câmera: foco em ${e}, zoom ${z}`),resetCamera:()=>note('câmera: normal'),
    wait:ms=>new Promise(resolve=>setTimeout(resolve,ms)),shakeCamera:()=>note('câmera: tremor'),
    flashCamera:(_,c)=>note('flash '+c),fadeCamera:(d,_,c)=>note(`fade ${d} ${c}`),
    setAmbientLight:c=>note('luz ambiente '+c),burstParticles:(e,n)=>note(`${n} partículas em ${e}`)
  };
  await runner.run(root,port,entityIds,library.filter(r=>r!==root));
  log('estado: '+(runner.snapshot().values.map(v=>`${v.key}=${v.value}`).join(', ')||'vazio'));
}
