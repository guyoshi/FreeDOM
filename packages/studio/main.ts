import {validateWorkspace} from '../core/authoring.ts';
import {validateProject} from '../core/model.ts';
import {rulesSchema} from '../core/rules.ts';
import {history,persist,example,checkRecipes} from './store.ts';
import type {Doc} from './store.ts';
import {sceneView} from './scene-view.ts';
import {simView,stopSimulation} from './sim-view.ts';
import {eventsView} from './events-view.ts';
const views={scene:sceneView,sim:simView,events:eventsView};
let tab:keyof typeof views='scene';
export type App={render():void;commit(change:(d:Doc)=>void):void;message(value:unknown):void};
const by=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const app:App={
  message(value){by('message').textContent=value instanceof Error?value.message:String(value);},
  render(){
    stopSimulation();
    by('view').replaceChildren(...views[tab](app));
    by<HTMLButtonElement>('undo').disabled=!history.canUndo;by<HTMLButtonElement>('redo').disabled=!history.canRedo;
    for(const b of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tab]')))b.ariaPressed=String(b.dataset.tab===tab);
  },
  commit(change){
    try{
      const next=history.current;change(next);validateProject(next.project);
      if(history.commit(next)&&!persist())app.message('Não foi possível salvar no navegador; exporte os arquivos.');
    }catch(e){app.message(e);}
    app.render();
  }
};
for(const b of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tab]')))b.onclick=()=>{tab=b.dataset.tab as keyof typeof views;app.message('');app.render();};
by('undo').onclick=()=>{history.undo();persist();app.render();};
by('redo').onclick=()=>{history.redo();persist();app.render();};
by('restore').onclick=()=>{if(confirm('Substituir mapa, regras e eventos pelo exemplo? Dá para desfazer.'))app.commit(d=>Object.assign(d,example()));};
for(const b of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-export]')))b.onclick=()=>{
  const kind=b.dataset.export as keyof Doc|'workspace';
  let value:unknown;try{value=kind==='workspace'?validateWorkspace({schemaVersion:1,...history.current}):history.current[kind];}catch(e){app.message(e);return;}
  const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download=kind==='recipes'?'events.json':kind+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
const file=by<HTMLInputElement>('file');
by('import').onclick=()=>file.click();
// The kind of file is recognised by its shape; invalid files change nothing.
file.onchange=async()=>{
  const f=file.files?.[0];file.value='';if(!f)return;
  try{
    const value=JSON.parse(await f.text());
    app.message('');
    app.commit(d=>{
      if(value?.project&&value?.modules){const w=validateWorkspace(value);Object.assign(d,{project:w.project,rules:w.rules,recipes:checkRecipes(w.recipes),modules:w.modules});}
      else if(Array.isArray(value))d.recipes=checkRecipes(value);
      else if(value?.scene){validateProject(value);d.project=value;}
      else d.rules=rulesSchema.parse(value);
      app.message(`${f.name} importado. Use Desfazer para voltar.`);
    });
  }catch(e){app.message(e);}
};
app.render();
