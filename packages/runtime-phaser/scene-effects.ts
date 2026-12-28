import {findRecipe} from '../core/builtin-effects.ts';
import {EventRunner} from '../core/events.ts';
import type {EventPort,EventRecipe} from '../core/events.ts';
import type {Scene} from '../core/model.ts';
/** Apply the authored startup recipe through the central runner (after assets are loaded and input unlocked). */
export async function playSceneEffects(scene:Scene,library:readonly EventRecipe[],port:EventPort){
 if(!scene.startEffectsId)return;
 const root=findRecipe(library,scene.startEffectsId);if(!root)throw Error('Missing scene effects recipe '+scene.startEffectsId);
 await new EventRunner().run(root,port,scene.entities.map(e=>e.id),library.filter(r=>r!==root));
}
