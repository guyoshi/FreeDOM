import type {DialogueChoice} from '../core/events.ts';
/** Single presentation component for all dialogue recipes. No scene-specific markup. */
export class DialogueView{
  private dialog=document.getElementById('dialogue') as HTMLDialogElement;
  show(speaker:string,line:string):Promise<void>{return this.present(speaker,line,[]).then(()=>{});}
  choose(speaker:string,line:string,choices:readonly DialogueChoice[]):Promise<string>{return this.present(speaker,line,choices);}
  private present(speaker:string,line:string,choices:readonly DialogueChoice[]):Promise<string>{
    const d=this.dialog;if(d.open)return Promise.reject(Error('Dialogue already open'));
    document.getElementById('speaker')!.textContent=speaker;
    document.getElementById('line')!.textContent=line;
    const actions=document.getElementById('dialogue-actions')!;actions.replaceChildren();
    return new Promise((resolve,reject)=>{
      let selected:string|undefined;
      const close=()=>{d.removeEventListener('cancel',cancel);actions.replaceChildren();if(selected===undefined&&choices.length)reject(Error('Choice cancelled'));else resolve(selected??'');};
      const cancel=(e:Event)=>{if(choices.length)e.preventDefault();};
      const add=(id:string,text:string)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=()=>{selected=id;d.close();};if(!choices.length)b.id='continue';else b.dataset.choice=id;actions.append(b);};
      if(choices.length)for(const choice of choices)add(choice.id,choice.text);else add('','Continuar');
      d.addEventListener('close',close,{once:true});d.addEventListener('cancel',cancel);d.showModal();
    });
  }
}
