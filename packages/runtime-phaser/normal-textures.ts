import Phaser from 'phaser';
import {normalManifestSchema} from '../core/effects.ts';
import {flattenNormal} from '../core/relief.ts';
/** Use source layout unchanged; Phaser pairs diffuse and normal in its native loader. */
export function preloadNormalTextures(scene:Phaser.Scene,manifest:unknown){for(const t of normalManifestSchema.parse(manifest).textures)if(!scene.textures.exists(t.id))scene.load.image(t.id,[t.diffuse,t.normal]);}
export function attachNormal(scene:Phaser.Scene,key:string,normal:HTMLCanvasElement|HTMLImageElement){
 const texture=scene.textures.get(key),source=texture.getSourceImage() as HTMLCanvasElement|HTMLImageElement;
 if(source.width!==normal.width||source.height!==normal.height)throw Error('Imagem difusa e normal devem ter dimensões idênticas.');
 texture.setDataSource(normal);
}
/** One flattened copy per normal map and strength: the relief force of a material or family is the
 *  map's slope scaled down, never another piece of art. 1 returns the map itself. */
const flattened=new WeakMap<HTMLImageElement|HTMLCanvasElement,Map<number,HTMLCanvasElement>>();
export function reliefNormal(normal:HTMLImageElement|HTMLCanvasElement,intensity:number){
  if(Math.abs(intensity-1)<.02)return normal as HTMLCanvasElement;
  const key=Math.round(Math.max(0,Math.min(3,intensity))*20);
  let byKey=flattened.get(normal);if(!byKey)flattened.set(normal,byKey=new Map());
  const kept=byKey.get(key);if(kept)return kept;
  const canvas=document.createElement('canvas');canvas.width=normal.width;canvas.height=normal.height;
  const g=canvas.getContext('2d')!;g.drawImage(normal as CanvasImageSource,0,0);
  const data=g.getImageData(0,0,canvas.width,canvas.height),px=data.data;
  for(let i=0;i<px.length;i+=4){const [r,gg,b]=flattenNormal(px[i]!,px[i+1]!,px[i+2]!,key/20);px[i]=r;px[i+1]=gg;px[i+2]=b;px[i+3]=255;}
  g.putImageData(data,0,0);byKey.set(key,canvas);return canvas;
}
