/** Before another project takes the place of the open one. A linked file already holds everything, and the
 *  untouched starting island has nothing to lose; anything else asks first. */
import {h} from './dom.ts';
import {history,example,backupNow} from './store.ts';
import {flushProjectFileSave,projectFileState,saveProjectFileAs,unlinkProjectFile} from './project-file.ts';
import {validateWorkspace} from '../core/authoring.ts';

function ask():Promise<'save'|'discard'|'cancel'>{
  return new Promise(resolve=>{
    let answer:'save'|'discard'|'cancel'='cancel';
    const pick=(value:typeof answer,label:string,className='')=>h('button',{type:'button',className,onclick:()=>{answer=value;d.close();}},label);
    const d=h('dialog',{},h('h3',{},'Salvar este projeto antes?'),
      h('p',{},`“${history.current.project.title}” só está guardado neste navegador.`),
      h('div',{className:'row'},pick('save','Salvar','go'),pick('discard','Não salvar'),pick('cancel','Cancelar')));
    d.onclose=()=>{d.remove();resolve(answer);};document.body.append(d);d.showModal();
  });
}
/** True when it is fine to go on. `replacing` also lets go of the linked file, so it is not overwritten. */
export async function leaveProject(replacing:boolean):Promise<'go'|'saved'|'stay'>{
  await flushProjectFileSave();
  const status=projectFileState().status,safe=status==='linked'||status==='saving';
  let result:'go'|'saved'='go';
  if(!safe&&JSON.stringify(history.current)!==JSON.stringify(example())){
    const answer=await ask();
    if(answer==='cancel')return 'stay';
    if(answer==='save'){
      const text=JSON.stringify(validateWorkspace({schemaVersion:1,...history.current}),null,2)+'\n';
      try{if(!await saveProjectFileAs(history.current.project.id+'.freedom.json',text))return 'stay';}catch{return 'stay';}
      result='saved';
    }
  }
  backupNow();
  if(replacing)await unlinkProjectFile();
  return result;
}
