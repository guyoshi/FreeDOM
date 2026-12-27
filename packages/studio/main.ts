import {validateWorkspace} from '../core/authoring.ts';
import {validateProject} from '../core/model.ts';
import {rulesSchema} from '../core/rules.ts';
import {history,persist,example,checkRecipes} from './store.ts';
import type {Doc} from './store.ts';
import {sceneView} from './scene-view.ts';
import {simView,stopSimulation} from './sim-view.ts';
import {eventsView} from './events-view.ts';
import {effectsView,stopEffectsView} from './effects-embed.ts';
import {castView} from './cast-view.ts';
import {systemsView} from './systems-view.ts';
import {artView} from './art-view.ts';
import {uiView} from './ui-view.ts';
import {startView} from './start-view.ts';
import {onImageLoad} from './canvas.ts';
import {h,iconButton} from './dom.ts';
const views={start:startView,scene:sceneView,cast:castView,events:eventsView,systems:systemsView,art:artView,screens:uiView,play:simView,effects:effectsView};
export type Tab=keyof typeof views;
let tab:Tab='scene';
export type App={render():void;commit(change:(d:Doc)=>void):boolean;message(value:unknown):void;go(tab:Tab):void;repaint?:()=>void};
const by=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const app:App={
  message(value){by('message').textContent=value instanceof Error?value.message:String(value);},
  go(next){tab=next;app.message('');app.render();},
  render(){
    stopSimulation();stopEffectsView();app.repaint=undefined;
    // Keep the scroll position of side panels across redraws of the same tab.
    const scrolls=Array.from(by('view').querySelectorAll('.panel'),x=>x.scrollTop);
    by('view').className='view-'+tab;
    by('view').replaceChildren(...views[tab](app));
    by('view').querySelectorAll('.panel').forEach((x,i)=>{x.scrollTop=scrolls[i]??0;});
    by('game-title').textContent=history.current.project.title;
    by<HTMLButtonElement>('undo').disabled=!history.canUndo;by<HTMLButtonElement>('redo').disabled=!history.canRedo;
    for(const b of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tab]')))b.setAttribute('aria-pressed',String(b.dataset.tab===tab));
  },
  commit(change){
    let ok=false;
    try{
      const next=history.current;change(next);validateProject(next.project);next.rules=rulesSchema.parse(next.rules);
      ok=true;
      if(history.commit(next)&&!persist())app.message('Não foi possível salvar no navegador; exporte o projeto.');
    }catch(e){app.message(e);}
    app.render();return ok;
  }
};
onImageLoad(()=>app.repaint?.());
function download(name:string,value:unknown){
  const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'}));
  const a=h('a',{href:url,download:name});a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const file=by<HTMLInputElement>('file');
const tabs:[Tab,string,string][]=[['scene','map','Mundo'],['cast','people','Personagens e objetos'],['events','book','História'],['systems','gear','Sistemas'],['screens','screens','Telas'],['art','art','Arte e som'],['effects','light','Efeitos no cenário']];
by('tabs').append(...tabs.map(([id,i,label])=>{const b=iconButton(i,label,()=>app.go(id),{},true);b.dataset.tab=id;return b;}));
const test=iconButton('play','Testar jogo',()=>app.go('play'),{className:'go'},true);test.dataset.tab='play';
by('actions').append(
  iconButton('home','Início e novo jogo',()=>app.go('start')),
  iconButton('undo','Desfazer',()=>{history.undo();persist();app.render();},{id:'undo'}),
  iconButton('redo','Refazer',()=>{history.redo();persist();app.render();},{id:'redo'}),
  iconButton('import','Importar JSON',()=>file.click()),
  iconButton('export','Exportar projeto completo',()=>{try{download(history.current.project.id+'.freedom.json',validateWorkspace({schemaVersion:1,...history.current}));}catch(e){app.message(e);}}),
  test);
/** Accepts a full project, a map, a rules file or an event library; invalid files change nothing. */
export function importValue(value:any,name:string){
  app.commit(d=>{
    if(value?.project&&value?.modules){const w=validateWorkspace(value);Object.assign(d,{project:w.project,rules:w.rules,recipes:checkRecipes(w.recipes),modules:w.modules});}
    else if(Array.isArray(value))d.recipes=checkRecipes(value);
    else if(value?.scene){validateProject(value);d.project=value;}
    else d.rules=rulesSchema.parse(value);
    app.message(`${name} importado. Use Desfazer para voltar.`);
  });
}
file.onchange=async()=>{
  const f=file.files?.[0];file.value='';if(!f)return;
  try{app.message('');importValue(JSON.parse(await f.text()),f.name);}catch(e){app.message(e);}
};
export const restoreExample=()=>app.commit(d=>Object.assign(d,example()));
app.render();
