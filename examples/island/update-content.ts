/** Authoring update for island content. Explicit preview/apply shared by Studio and CLI. */
import {validateWorkspace} from '../../packages/core/authoring.ts';
import {upgradeConstructionArt} from '../../packages/core/construction-art.ts';
import {canConfigureFishCooking,configureFishCooking} from './fish-cooking.ts';
export function previewIslandUpdate(input:unknown){
  const before=validateWorkspace(input),after=structuredClone(before);
  const construction=upgradeConstructionArt(after.project);
  const fish=canConfigureFishCooking(after.project,after.rules);
  if(fish)configureFishCooking(after.project,after.rules);
  const workspace=validateWorkspace(after);
  const changed=JSON.stringify(before)!==JSON.stringify(workspace);
  return {workspace,changed,construction,fish};
}
