/** Authoring update for island content. Explicit preview/apply shared by Studio and CLI. */
import {validateWorkspace} from '../../packages/core/authoring.ts';
import {upgradeConstructionArt} from './construction-art.ts';
import {canConfigureFishCooking,configureFishCooking} from './fish-cooking.ts';
import {parsePack} from '../../packages/core/tileset-pack.ts';
import fences from './fence-art/tileset.json' with {type:'json'};
import {configureShelters} from './shelters/configure.ts';
import {configureGameRules} from './game-rules.ts';
export function previewIslandUpdate(input:unknown){
  const before=validateWorkspace(input),after=structuredClone(before);
  const construction=upgradeConstructionArt(after.project);
  const fish=canConfigureFishCooking(after.project,after.rules);
  if(fish)configureFishCooking(after.project,after.rules);
  // Art-only addition: preserve any authored pack or in-progress fence system.
  const fenceArt=!!after.project.packs?.some(p=>p.id==='ilha')&&!after.project.packs.some(p=>p.id===fences.id);
  if(fenceArt)after.project.packs!.push(parsePack(fences));
  const shelters=configureShelters(after.project);
  const gameRules=configureGameRules(after.project);
  const workspace=validateWorkspace(after);
  const changed=JSON.stringify(before)!==JSON.stringify(workspace);
  return {workspace,changed,construction,fish,fenceArt,shelters,gameRules};
}
