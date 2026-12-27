import {history,scene,maps,entityIds} from './store.ts';
import {validateRecipe} from '../core/events.ts';
import {validateWorkspace} from '../core/authoring.ts';
import {editMap} from '../core/scene-editor.ts';
import type {DraftRecipe} from '../core/event-editor.ts';
import {h} from './dom.ts';
import type {App} from './main.ts';
let listener:((event:MessageEvent)=>void)|undefined;
export function stopEffectsView(){if(listener)window.removeEventListener('message',listener);listener=undefined;}
export function effectsView(app:App):Node[]{
 const mapId=scene(history.current.project).id;
 const iframe=h('iframe',{src:'/effects.html?studio=1',title:'Efeitos no cenário atual'});iframe.style.cssText='width:100%;height:1000px;border:0;border-radius:8px;grid-column:1/-1;';
 listener=e=>{
  if(e.origin!==location.origin||e.source!==iframe.contentWindow)return;
  if(e.data?.type==='freedom:fx-ready'){const doc=history.current,map=maps(doc.project).find(m=>m.id===mapId)!;iframe.contentWindow?.postMessage({type:'freedom:fx-project',project:{...doc.project,scene:map,maps:maps(doc.project).filter(m=>m.id!==mapId)},initialRecipe:doc.recipes.find(r=>r.id===map.startEffectsId)},location.origin);}
  if(e.data?.type==='freedom:fx-save')try{
   const r=e.data.recipe as DraftRecipe,doc=history.current;
   validateRecipe(r,entityIds(doc.project),doc.recipes.filter(x=>x.id!==r.id));
   if(doc.recipes.some(x=>x.id===r.id)&&!confirm('Substituir a receita '+r.id+'?'))return;
   const recipes=[...doc.recipes.filter(x=>x.id!==r.id),r],project=e.data.startup===true?editMap(doc.project,mapId,[{type:'scene.effects.set',recipeId:r.id}]):doc.project;validateWorkspace({schemaVersion:1,...doc,project,recipes});
   app.commit(d=>{d.recipes=recipes;d.project=project;});app.message('Receita salva na biblioteca. Desfazer disponível.');
  }catch(error){app.message(error);}
 };
 window.addEventListener('message',listener);return [iframe];
}
