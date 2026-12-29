/** The island's warehouse (3×2). Pictures in ./construction-art (art.json carries the PNGs as data). */
import art from './construction-art/art.json' with {type:'json'};
import type {Building} from '../../packages/core/construction.ts';
export const legacyWarehouseSprite:string=art.legacy;
export const warehouseSiteSprite:string=art.site;
export const constructionPack=art.pack;
export const warehouseBuilding:Building={id:'armazem',name:'Armazém',icon:'🏚️',category:'producao',w:3,h:2,
  cost:[{item:'madeira',count:10},{item:'pedra',count:6}],hours:1,builders:3,siteImage:warehouseSiteSprite,pack:'construcao',prop:'armazem',opens:'warehouse'};

/** Upgrade only the known built-in placeholder. Custom warehouses and art are not overwritten. */
export function upgradeConstructionArt(project:import('../../packages/core/model.ts').Project):boolean{
  let changed=false;
  const pack=project.packs?.find(p=>p.id===constructionPack.id),prop=pack?.props.find(p=>p.id===warehouseBuilding.prop);
  const image=pack?.images.find(i=>i.id===prop?.image);
  if(image?.src===legacyWarehouseSprite&&pack?.tileSize===48&&prop?.w===3&&prop.h===3&&prop.x===0&&prop.y===0&&image.columns===3&&image.rows===3){
    image.src=constructionPack.images[0].src;changed=true;
  }
  for(const building of project.economy?.buildings??[])if(building.id===warehouseBuilding.id&&building.pack===warehouseBuilding.pack&&building.prop===warehouseBuilding.prop&&building.w===3&&building.h===2&&!building.siteImage){
    building.siteImage=warehouseSiteSprite;changed=true;
  }
  return changed;
}
