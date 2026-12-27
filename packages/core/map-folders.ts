/** Folders that organise maps in the editor. A folder is a path such as "Vila/Casas";
 * it never changes map ids, links or what the game does. Pure data operations. */
import type {Project,Scene} from './model.ts';

const all=(p:Project):Scene[]=>[p.scene,...p.maps??[]];
export const cleanFolder=(name:string)=>name.split('/').map(part=>part.trim()).filter(Boolean).join('/').slice(0,200);
export const parentFolder=(path:string)=>path.split('/').slice(0,-1).join('/');
const within=(path:string,folder:string)=>path===folder||path.startsWith(folder+'/');

/** Every folder, including empty ones and the parents of nested ones. */
export function folderList(project:Project):string[]{
  const out=new Set<string>();
  for(const path of [...project.mapFolders??[],...all(project).map(m=>m.folder??'')]){
    const parts=path?path.split('/'):[];
    for(let i=1;i<=parts.length;i++)out.add(parts.slice(0,i).join('/'));
  }
  return [...out].sort((a,b)=>a.localeCompare(b,'pt',{numeric:true}));
}
export function addFolder(project:Project,path:string){
  if(path&&!folderList(project).includes(path))project.mapFolders=[...project.mapFolders??[],path];
}
export function moveMap(project:Project,id:string,folder:string){
  const map=all(project).find(m=>m.id===id);if(!map)return;
  const from=map.folder;
  if(folder)map.folder=folder;else delete map.folder;
  if(from)addFolder(project,from); // the folder it leaves stays, even if empty
}
/** Renames a folder and everything inside it; "to" empty sends the content to the parent. */
export function renameFolder(project:Project,from:string,to:string){
  const up=parentFolder(from);
  const next=(path:string)=>!within(path,from)?path:to?to+path.slice(from.length):[up,path.slice(from.length+1)].filter(Boolean).join('/');
  for(const map of all(project)){const folder=next(map.folder??'');if(folder)map.folder=folder;else delete map.folder;}
  project.mapFolders=[...new Set((project.mapFolders??[]).map(next).filter(Boolean))];
}
