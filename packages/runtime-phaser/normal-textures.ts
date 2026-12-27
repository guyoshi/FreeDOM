import Phaser from 'phaser';
import {normalManifestSchema} from '../core/effects.ts';
/** Use source layout unchanged; Phaser pairs diffuse and normal in its native loader. */
export function preloadNormalTextures(scene:Phaser.Scene,manifest:unknown){for(const t of normalManifestSchema.parse(manifest).textures)if(!scene.textures.exists(t.id))scene.load.image(t.id,[t.diffuse,t.normal]);}
export function attachNormal(scene:Phaser.Scene,key:string,normal:HTMLCanvasElement|HTMLImageElement){
 const texture=scene.textures.get(key),source=texture.getSourceImage() as HTMLCanvasElement|HTMLImageElement;
 if(source.width!==normal.width||source.height!==normal.height)throw Error('Imagem difusa e normal devem ter dimensões idênticas.');
 texture.setDataSource(normal);
}
