/** Character sprites in Phaser: textures, animations (Phaser's own system) and smooth movement between cells. */
import Phaser from 'phaser';
import {registerSpriteAnimations} from './sprite-animations.ts';
import {attachNormal} from './normal-textures.ts';
import {clipFor} from '../core/characters.ts';
import type {Character,Facing,Motion} from '../core/characters.ts';
const keyOf=(c:Character)=>'character:'+c.id;
const normalOf=(c:Character)=>'character-normal:'+c.id;
export function loadCharacters(scene:Phaser.Scene,models:readonly Character[]){
  for(const c of models){
    if(c.sprite&&!scene.textures.exists(keyOf(c)))scene.load.image(keyOf(c),c.sprite.image);
    if(c.sprite?.normal&&!scene.textures.exists(normalOf(c)))scene.load.image(normalOf(c),c.sprite.normal);
  }
}
export type CharacterSprite={sprite:Phaser.GameObjects.Sprite;/** Pixels from the feet to the top of the frame. */ height:number;show(motion:Motion,facing:Facing):void};
export function createCharacter(scene:Phaser.Scene,c:Character,feetY:number):CharacterSprite|undefined{
  const data=c.sprite,key=keyOf(c);if(!data||!scene.textures.exists(key))return;
  if(data.normal&&scene.game.renderer.type===Phaser.WEBGL&&scene.textures.exists(normalOf(c))&&!scene.textures.get(key).dataSource.length)
    attachNormal(scene,key,scene.textures.get(normalOf(c)).getSourceImage() as HTMLImageElement);
  const animations=registerSpriteAnimations(scene,key,{
    manifest:{schemaVersion:1,frameWidth:data.frames[0].w,frameHeight:data.frames[0].h,anchor:data.anchor,frames:data.frames.map((atlasRect,sourceIndex)=>({sourceIndex,atlasRect}))},
    // Fallback clips (a side without its own animation) are registered too.
    animations:(['idle','walk'] as const).flatMap(m=>(['down','left','right','up'] as const).map(d=>{
      const found=clipFor(data,m,d);return {id:m+'-'+d,frames:found?.clip.frames??[0],fps:found?.clip.fps??1,loop:true,anchor:data.anchor};
    }))
  });
  const sprite=scene.add.sprite(0,feetY,key).setScale(c.scale);
  let shown='';
  return {sprite,height:data.frames[0].h*data.anchor.y*c.scale,show(motion,facing){
    const name=motion+'-'+facing;if(name===shown)return;shown=name;
    animations.play(sprite,name);sprite.setFlipX(clipFor(data,motion,facing)?.flip??false);
  }};
}
