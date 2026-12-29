/** A new game dressed with the island's art: what many tests are written against. The engine itself ships without it. */
import {newGame as blankGame} from '../../packages/core/new-game.ts';
import type {TemplateId} from '../../packages/core/new-game.ts';
import {validateWorkspace} from '../../packages/core/authoring.ts';
import type {TilesetPack} from '../../packages/core/tileset-pack.ts';
import pack from './ilha-pack.json' with {type:'json'};
export {slug,gameTemplates} from '../../packages/core/new-game.ts';
export const ILHA_PACK=pack as unknown as TilesetPack;
export function newGame(template:TemplateId,title:string,width=20,height=14,mobile=false){
  const w=blankGame(template,title,width,height,mobile),scene=w.project.scene;
  w.project.packs=[structuredClone(ILHA_PACK)];delete w.project.tilesets;
  scene.tiles=scene.tiles.map(()=>'');scene.materials=scene.tiles.map(()=>'ilha:grama');
  return validateWorkspace(w);
}
