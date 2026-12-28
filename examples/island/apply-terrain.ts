/** Paths and tall grass the player can paint from the Construir menu. The map's own terrain
 *  (grass, sand, rivers, sea) is fixed: brushes only lay a removable layer over its grass. */
import type {Workspace} from '../../packages/core/authoring.ts';
export function addIslandTerrain(economy:NonNullable<Workspace['project']['economy']>){
  economy.terrain??=[];
  for(const brush of [
    {id:'piso-caminho',name:'Caminho',material:'ilha:caminho',tab:'estruturas' as const,on:['ilha:grama'],cost:[{item:'pedra',count:1}]},
    {id:'piso-grama-alta',name:'Grama alta',material:'ilha:grama-alta',tab:'decoracao' as const,on:['ilha:grama'],cost:[]}
  ])if(!economy.terrain.some(t=>t.id===brush.id))economy.terrain.push(brush);
}
