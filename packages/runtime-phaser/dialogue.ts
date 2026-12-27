import type {DialogueChoice} from '../core/events.ts';
/** Single presentation component for all dialogue recipes. No scene-specific markup. */
export class DialogueView{
  private dialog=document.getElementById('dialogue') as HTMLDialogElement;
  show(speaker:string,line:string,signal?:AbortSignal):Promise<void>{return this.present(speaker,line,[],signal).then(()=>{});}
  choose(speaker:string,line:string,choices:readonly DialogueChoice[],signal?:AbortSignal):Promise<string>{return this.present(speaker,line,choices,signal);}
  private present(speaker:string,line:string,choices:readonly DialogueChoice[],signal?:AbortSignal):Promise<string>{
    if(signal?.aborted)return Promise.reject(signal.reason);
    const d=this.dialog;if(d.open)return Promise.reject(Error('Dialogue already open'));
    document.getElementById('speaker')!.textContent=speaker;
    document.getElementById('line')!.textContent=line;
    const actions=document.getElementById('dialogue-actions')!;actions.replaceChildren();
    return new Promise((resolve,reject)=>{
      let selected:string|undefined;
      const cleanup=()=>{d.removeEventListener('cancel',cancel);d.removeEventListener('close',close);signal?.removeEventListener('abort',abort);actions.replaceChildren();};
      const close=()=>{cleanup();if(selected===undefined&&choices.length)reject(Error('Choice cancelled'));else resolve(selected??'');};
      const abort=()=>{cleanup();d.close();reject(signal?.reason);};
      const cancel=(e:Event)=>{if(choices.length)e.preventDefault();};
      const add=(id:string,text:string)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=()=>{selected=id;d.close();};if(!choices.length)b.id='continue';else b.dataset.choice=id;actions.append(b);};
      if(choices.length)for(const choice of choices)add(choice.id,choice.text);else add('','Continuar');
      signal?.addEventListener('abort',abort,{once:true});
      d.addEventListener('close',close,{once:true});d.addEventListener('cancel',cancel);d.showModal();
    });
  }
}
