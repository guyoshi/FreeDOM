/** Authoring content for the island's starter shelters; no residency or movement rules here. */
import type {Project} from '../../../packages/core/model.ts';
import {sceneSchema} from '../../../packages/core/model.ts';
import {parsePack} from '../../../packages/core/tileset-pack.ts';
import {tilesetSchema} from '../../../packages/core/tileset.ts';
import {economySchema} from '../../../packages/core/storage.ts';
import content from './content.json' with {type:'json'};

export function configureShelters(project:Project):boolean{
  const economy=project.economy;
  if(!economy?.shop||!project.packs?.some(p=>p.id==='ilha'))return false;
  let changed=false;
  const pack=parsePack(content.pack);
  if(!project.packs.some(p=>p.id===pack.id)){project.packs.push(pack);changed=true;}
  // Existing custom assets and authored rooms always win by ID.
  for(const raw of content.tilesets){
    const tileset=tilesetSchema.parse(raw);
    if(!(project.tilesets??[]).some(t=>t.id===tileset.id)){(project.tilesets??=[]).push(tileset);changed=true;}
  }
  for(const raw of content.scenes){
    const scene=sceneSchema.parse(raw);
    if(![project.scene,...project.maps??[]].some(m=>m.id===scene.id)){
      (project.maps??=[]).push(scene);changed=true;
    }
  }
  for(const input of content.items){
    if(!economy.items.some(i=>i.id===input.id)){economy.items.push(economySchema.shape.items.element.parse(input));changed=true;}
  }
  for(const offer of content.offers){
    if(!economy.shop.offers.some(o=>o.item===offer.item)){economy.shop.offers.push(structuredClone(offer));changed=true;}
  }
  return changed;
}
