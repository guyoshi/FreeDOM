/** Removing a tileset from a project: what uses it, and erasing those uses. */
import type {Project} from './model.ts';
import {parseRef} from './tileset.ts';
import {BASE_TILESET_ID} from './base-tileset.ts';
import {ILHA_BASE_ID} from './island-base-pack.ts';
/** Tilesets that ship with FreeDOM and stay in the project. */
export const isDefaultTileset=(id:string)=>id===BASE_TILESET_ID||id===ILHA_BASE_ID;
/** Painted cells and placed objects of every map that use the pack or PNG page. With erase, clears them. */
export function tilesetUses(project:Project,id:string,erase=false):number{
  let count=0;
  const clear=(layer:string[]|undefined,uses:(ref:string)=>boolean)=>layer?.forEach((ref,i)=>{if(ref&&uses(ref)){count++;if(erase)layer[i]='';}});
  const page=(ref:string)=>parseRef(ref)?.tileset===id,pack=(ref:string)=>ref.startsWith(id+':');
  for(const m of [project.scene,...project.maps??[]]){
    for(const layer of [m.tiles,m.details,m.above,...(m.customLayers??[]).map(l=>l.tiles)])clear(layer,page);
    for(const layer of [m.materials,m.overlays])clear(layer,pack);
    const placed=(m.packProps??[]).filter(p=>p.pack===id).length+(m.props??[]).filter(p=>p.tileset===id).length;
    count+=placed;
    if(erase&&placed){
      if(m.packProps)m.packProps=m.packProps.filter(p=>p.pack!==id);
      if(m.props)m.props=m.props.filter(p=>p.tileset!==id);
    }
  }
  return count;
}
export function removeTileset(project:Project,id:string){
  if(isDefaultTileset(id))throw Error('Esse tileset é o padrão da FreeDOM e não pode ser removido.');
  tilesetUses(project,id,true);
  if(project.packs)project.packs=project.packs.filter(p=>p.id!==id);
  if(project.tilesets)project.tilesets=project.tilesets.filter(t=>t.id!==id);
}
