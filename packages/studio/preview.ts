/** Logic preview: real dialogues; camera and effects are listed, not rendered. */
import {TriggerDispatcher,regionTriggers} from '../core/triggers.ts';
import {previewPort} from './preview-port.ts';
import type {Region} from '../core/model.ts';
import {EventRunner} from '../core/events.ts';
import {DialogueView} from '../runtime-phaser/dialogue.ts';
import type {DraftRecipe} from '../core/event-editor.ts';
const dialogue=new DialogueView();
let runner=new EventRunner();
export const resetEventState=()=>{runner=new EventRunner();};
export const eventRunning=()=>runner.active;
export const cancelEvent=()=>runner.cancel();
const port=(log:(line:string)=>void)=>previewPort({showDialogue:(s,t)=>dialogue.show(s,t),chooseDialogue:(s,t,c)=>dialogue.choose(s,t,c)},log);
const logState=(log:(line:string)=>void)=>log('estado: '+(runner.snapshot().values.map(v=>`${v.key}=${v.value}`).join(', ')||'vazio'));
export async function playEvent(id:string,library:readonly DraftRecipe[],entityIds:readonly string[],log:(line:string)=>void){
  const root=library.find(r=>r.id===id);if(!root)throw Error('Evento não encontrado: '+id);
  await runner.run(root,port(log),entityIds,library.filter(r=>r!==root));
  logState(log);
}
/** Region entry goes through the same TriggerDispatcher as the game runtime. */
export async function playRegion(regionId:string,entityId:string,regions:readonly Region[],library:readonly DraftRecipe[],entityIds:readonly string[],log:(line:string)=>void){
  const dispatcher=new TriggerDispatcher(regionTriggers(regions),library,entityIds);
  const result=await dispatcher.dispatch({type:'region.enter',regionId,entityId},runner,port(log));
  if(result.executed.length)logState(log);
}
