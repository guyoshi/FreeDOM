/** Logic preview: real dialogues; camera and effects are listed, not rendered. */
import {TriggerDispatcher,regionTriggers} from '../core/triggers.ts';
import {previewPort} from './preview-port.ts';
import type {PreviewStage} from './preview-port.ts';
import type {Region} from '../core/model.ts';
import {EventRunner} from '../core/events.ts';
import type {EventState,EventPort} from '../core/events.ts';
import {DialogueView} from '../runtime-phaser/dialogue.ts';
import type {DraftRecipe} from '../core/event-editor.ts';
import {toaster} from '../runtime-phaser/toast.ts';
import {applyTheme} from '../runtime-phaser/ui.ts';
import {uiOf,messagesOf,speakerOf,iconOf} from '../core/ui.ts';
import type {Ui} from '../core/ui.ts';
import '../runtime-phaser/ui.css';
import {history} from './store.ts';
import {activeLanguage} from '../core/localization-screen.ts';
import {textCatalog,textTranslator} from '../core/localization.ts';
import {setEngineTexts} from '../core/strings.ts';
/** A frase autoral na língua escolhida no projeto (falas lidas da tabela, queda para o português). */
const say=()=>{
  const project=history.current.project;
  return textTranslator(project.localization,activeLanguage(project),textCatalog(project,history.current.recipes));
};
const dialogue=new DialogueView();
let runner=new EventRunner();
export const resetEventState=()=>{runner=new EventRunner();};
export const eventRunning=()=>runner.active;
export const cancelEvent=()=>runner.cancel();
export const eventRunner=()=>runner;
export const restoreEventState=(saved?:EventState)=>{runner=new EventRunner(saved);};
const toasts=toaster(document.body);
/** Applies the project's message settings, so every preview looks like the game. */
type Anchor=(entityId:string|undefined,speaker:string)=>{x:number;y:number}|undefined;
/** The open test screen says where its characters are, so balloons point at them. */
export const stage:{head?:Anchor;actions?:PreviewStage;finish?:()=>void}={};
export function previewMessages(anchor:Anchor|undefined=stage.head,ui:Ui=uiOf(history.current.project)){
  const m=messagesOf(ui),element=document.getElementById('dialogue')!;
  // The engine's own windows read the project's language from here (core/strings.ts).
  setEngineTexts(history.current.project.localization,activeLanguage(history.current.project));
  applyTheme(element,ui.theme);applyTheme(toasts.root,ui.theme);toasts.configure(m);
  dialogue.configure({messages:m,anchor,speaker:(entityId,name,expression)=>speakerOf(history.current.project,entityId,name,expression),icon:id=>iconOf(history.current.project,id)});
  return {dialogue,toasts};
}
const port=(log:(line:string)=>void):EventPort=>{
  previewMessages();
  // Every spoken line (and the speaker's name) comes from the project's localization table.
  const translate=say();
  const made=previewPort({showDialogue:(s,t,signal,who,variant)=>dialogue.show(translate(s),translate(t),signal,who,variant),chooseDialogue:(s,t,c,signal,who,variant)=>dialogue.choose(translate(s),translate(t),c.map(x=>({...x,text:translate(x.text)})),signal,who,variant),
    showPopup:(t,x,b,signal)=>dialogue.popup(t,x,b,signal),confirmPopup:(t,x,y,n,signal)=>dialogue.confirm(t,x,y,n,signal),showToast:(t,s)=>toasts.show(t,s),showNotification:notice=>toasts.notices.enqueue(notice)},log,{askInput:(t,x,kind,limits,signal)=>dialogue.ask(t,x,{kind,...limits},signal),...stage.actions});
  return {...made,finish:()=>stage.finish?.()};
};
const logState=(log:(line:string)=>void)=>log('estado: '+(runner.snapshot().values.map(v=>`${v.key}=${v.value}`).join(', ')||'vazio'));
export async function playEvent(id:string,library:readonly DraftRecipe[],entityIds:readonly string[],log:(line:string)=>void,owner?:string){
  const root=library.find(r=>r.id===id);if(!root)throw Error('Evento não encontrado: '+id);
  await runner.run(root,port(log),entityIds,library.filter(r=>r!==root),{owner});
  logState(log);
}
/** Region entry goes through the same TriggerDispatcher as the game runtime. */
export async function playRegion(regionId:string,entityId:string,regions:readonly Region[],library:readonly DraftRecipe[],entityIds:readonly string[],log:(line:string)=>void){
  const dispatcher=new TriggerDispatcher(regionTriggers(regions),library,entityIds);
  const result=await dispatcher.dispatch({type:'region.enter',regionId,entityId},runner,port(log));
  if(result.executed.length)logState(log);
}
