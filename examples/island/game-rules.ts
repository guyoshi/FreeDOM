/** The island's own rules that the engine asks of a game: house prices and what counts as a flower. */
import type {Project} from '../../packages/core/model.ts';
import rules from './game-rules.json' with {type:'json'};
/** Fills only what the project does not say yet, so edited values are kept. */
export function configureGameRules(project:Project){
  const settings=project.settings;
  if(!settings)return false;
  let added=false;
  if(!settings.houses){settings.houses=structuredClone(rules.houses);added=true;}
  if(settings.limits&&!settings.limits.flowerProps){settings.limits.flowerProps=[...rules.flowerProps];added=true;}
  return added;
}
