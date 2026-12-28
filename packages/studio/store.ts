/** The single editable document of the Studio, with undo and local autosave. */
import projectExample from '../../examples/island/project.json';
import rulesExample from '../../examples/island/rules.json';
import welcome from '../../examples/island/welcome-event.json';
import choice from '../../examples/island/choice-event.json';
import library from '../../examples/island/event-library.json';
import region from '../../examples/island/region-event.json';
import starter from '../../examples/island/default-project.json';
import {previewIslandUpdate} from '../../examples/island/update-content.ts';
import {validateProject,characterIds,projectSchema} from '../core/model.ts';
import type {Project} from '../core/model.ts';
import {rulesSchema} from '../core/rules.ts';
import type {Rules} from '../core/rules.ts';
import {defaultModuleSelection,moduleSelectionSchema} from '../core/authoring.ts';
import type {Workspace} from '../core/authoring.ts';
import {History} from '../core/history.ts';
import type {DraftRecipe} from '../core/event-editor.ts';
import {Autosave} from './autosave.ts';
import {ensureBaseTileset} from '../core/base-tileset.ts';
import type {SaveState} from './autosave.ts';
export type Doc={project:Project;rules:Rules;recipes:DraftRecipe[];modules:Workspace['modules']};
const KEY='freedom:studio:v1';
/** What the Studio opens before the creator has a project of their own: a small island with Ilha_Base. */
export const example=():Doc=>parseDoc(JSON.stringify(previewIslandUpdate(starter).workspace));
export function checkRecipes(value:unknown):DraftRecipe[]{
  if(!Array.isArray(value)||!value.every(r=>r&&typeof r.id==='string'&&Array.isArray(r.steps)&&r.steps.every((s:unknown)=>s&&typeof(s as {action:unknown}).action==='string')))throw Error('Biblioteca de eventos inválida');
  return value;
}
function parseDoc(raw:string):Doc{
  const saved=JSON.parse(raw);
  validateProject(saved.project);
  return {project:ensureBaseTileset(saved.project),rules:rulesSchema.parse(saved.rules),recipes:checkRecipes(saved.recipes),modules:moduleSelectionSchema.parse(saved.modules??defaultModuleSelection())};
}
const autosave=new Autosave<Doc>(localStorage,KEY,parseDoc,doc=>JSON.stringify(doc));
/** The first sample map (12x9, old base tiles) no longer exists: an autosave of it gives way to the new island. */
function retireOldSample(){
  try{
    const raw=localStorage.getItem(KEY);if(!raw)return;
    const p=JSON.parse(raw).project,old=projectExample;
    if(p.id!==old.id||p.maps?.length||p.scene.materials?.some(Boolean)||p.scene.width!==old.scene.width||p.scene.height!==old.scene.height)return;
    localStorage.setItem(KEY+':antigo',raw);
    for(const k of [KEY,KEY+':backup',KEY+':meta'])(localStorage as Storage).removeItem(k);
  }catch{/* unreadable saves are handled by the autosave itself */}
}
retireOldSample();
export const history=new History<Doc>(autosave.load(example));
/** Map being edited; falls back to the starting map when it no longer exists. */
let mapId='';
export const maps=(p:Project)=>[p.scene,...p.maps??[]];
export const scene=(p:Project=history.current.project)=>maps(p).find(m=>m.id===mapId)??p.scene;
export const openMap=(id:string)=>{mapId=id;};
export const entityIds=(p:Project)=>characterIds(p);
export const saveState=():SaveState=>autosave.saveState;
export function persist(){return autosave.save(history.current);}
/** Snapshot the current document before import/new-game/restore replaces it. */
export function backupNow(){return autosave.backup(history.current);}
