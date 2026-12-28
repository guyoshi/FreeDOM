/** Paths and tall grass the player can paint from the Construir menu. The map's own terrain
 *  (grass, sand, rivers, sea) is fixed: brushes only lay a removable layer over it. */
import {BRIDGE_SHEET} from './bridge-art.ts';
import type {Workspace} from '../../packages/core/authoring.ts';
export function addIslandTerrain(economy:NonNullable<Workspace['project']['economy']>,packs:Workspace['project']['packs']){
  const island=packs?.find(p=>p.id==='ilha');
  if(island&&!island.materials.some(m=>m.id==='ponte')){
    island.images.push({id:'ponte',src:BRIDGE_SHEET,columns:2,rows:1});
    island.materials.push({id:'ponte',name:'Ponte',image:'ponte',priority:40,variants:0,frames:1,fps:0,blocked:false,slow:false,void:false,deck:true,overlay:true,soft:false,category:'caminho'});
  }
  economy.terrain??=[];
  for(const brush of [
    {id:'piso-caminho',name:'Caminho',material:'ilha:caminho',tab:'estruturas' as const,on:['ilha:grama','ilha:areia'],cost:[{item:'pedra',count:1}]},
    {id:'piso-ponte',name:'Ponte',material:'ilha:ponte',tab:'estruturas' as const,on:['ilha:rio'],cost:[{item:'madeira',count:2}]},
    {id:'piso-grama-alta',name:'Grama alta',material:'ilha:grama-alta',tab:'decoracao' as const,on:['ilha:grama'],cost:[]}
  ])if(!economy.terrain.some(t=>t.id===brush.id))economy.terrain.push(brush);
}
