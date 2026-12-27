import Phaser from 'phaser';
import {validateAnimations} from '../core/sprite-animation.ts';
/** Register a Studio-exported atlas after scene.load.image(textureKey, sheetPath). */
export function registerSpriteAnimations(scene:Phaser.Scene,textureKey:string,asset:unknown){
 const raw=asset as {manifest?:unknown;animations?:unknown};
 const data=validateAnimations(raw.manifest,raw.animations);
 if(!scene.textures.exists(textureKey))throw Error('Load sprite atlas first: '+textureKey);
 const texture=scene.textures.get(textureKey);
 const source=texture.getSourceImage();
 const frameNames=data.manifest.frames.map((f,i)=>{
  const rect=f.atlasRect;if(rect.x+rect.w>source.width||rect.y+rect.h>source.height)throw Error('Frame outside texture');
  return 'freedom-frame-'+i;
 });
 for(let i=0;i<frameNames.length;i++){
  const r=data.manifest.frames[i].atlasRect,name=frameNames[i];
  if(!texture.has(name))texture.add(name,0,r.x,r.y,r.w,r.h);
 }
 const clips=new Map(data.animations.map(c=>{
  const key=textureKey+':'+c.id;
  if(!scene.anims.exists(key))scene.anims.create({key,frames:c.frames.map(i=>({key:textureKey,frame:frameNames[i]})),frameRate:c.fps,repeat:c.loop?-1:0});
  return [c.id,{...c,key}] as const;
 }));
 return {play(sprite:Phaser.GameObjects.Sprite,id:string){const clip=clips.get(id);if(!clip)throw Error('Unknown animation: '+id);sprite.setOrigin(clip.anchor.x,clip.anchor.y);sprite.play(clip.key,true);}};
}
