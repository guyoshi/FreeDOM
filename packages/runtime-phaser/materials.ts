/** Per-object shaders and effect masks built from Phaser's own filters. */
import Phaser from 'phaser';
import type {EffectMask,MaterialKind,MaterialMask} from '../core/effects.ts';
import {customFilter} from './shaders.ts';
type Target=Phaser.GameObjects.GameObject&{enableFilters():unknown;filters:{internal:Phaser.GameObjects.Components.FilterList}|null;filterCamera:Phaser.Cameras.Scene2D.Camera};
type FilterList=Phaser.GameObjects.Components.FilterList;
function halfMask(scene:Phaser.Scene,side:Exclude<MaterialMask,'full'>){
 const key='freedom:mask:'+side;
 if(!scene.textures.exists(key)){
  const texture=scene.textures.createCanvas(key,64,64)!,g=texture.context;g.fillStyle='#fff';
  g.fillRect(side==='right'?32:0,side==='bottom'?32:0,side==='left'||side==='right'?32:64,side==='top'||side==='bottom'?32:64);texture.refresh();
 }
 return key;
}
function add(list:FilterList,camera:Phaser.Cameras.Scene2D.Camera,scene:Phaser.Scene,kind:Exclude<MaterialKind,'none'>,strength:number){
 switch(kind){
  case 'glow':return list.addGlow(0xffd27f,strength*6);
  case 'grayscale':{const f=list.addColorMatrix();f.colorMatrix.grayscale(strength);return f;}
  case 'sepia':{const f=list.addColorMatrix();f.colorMatrix.sepia();f.colorMatrix.alpha=strength;return f;}
  case 'blur':return list.addBlur(0,2,2,strength*2);
  case 'pixelate':return list.addPixelate(strength*8);
  default:return list.add(customFilter(scene,camera,kind,strength));
 }
}
/** Returns a function that removes what was added. One managed material per object. */
export function applyMaterial(scene:Phaser.Scene,object:Phaser.GameObjects.GameObject,kind:Exclude<MaterialKind,'none'>,strength:number,mask:MaterialMask='full'){
 const target=object as Target;target.enableFilters();
 const list=target.filters!.internal;
 if(mask==='full'){const f=add(list,target.filterCamera,scene,kind,strength);return ()=>{if(target.scene)list.remove(f);};}
 const key=halfMask(scene,mask),split=list.addParallelFilters();
 add(split.top,target.filterCamera,scene,kind,strength);split.top.addMask(key);split.bottom.addMask(key,true);
 split.blend.blendMode=Phaser.BlendModes.NORMAL;split.blend.amount=1;
 return ()=>{if(target.scene)list.remove(split);};
}
/** Limits camera filters to an area of the map: filtered inside, untouched outside. */
export function maskedFilter(scene:Phaser.Scene,list:FilterList,mask:EffectMask,build:(into:FilterList)=>void){
 const shape=scene.make.graphics({x:0,y:0},false);shape.fillStyle(0xffffff);
 if(mask.shape==='rect')shape.fillRect(mask.x,mask.y,mask.width,mask.height);
 else shape.fillEllipse(mask.x+mask.width/2,mask.y+mask.height/2,mask.width,mask.height);
 const camera=scene.cameras.main,split=list.addParallelFilters();
 build(split.top);
 split.top.addMask(shape,!!mask.invert,camera);split.bottom.addMask(shape,!mask.invert,camera);
 split.blend.blendMode=Phaser.BlendModes.NORMAL;split.blend.amount=1;
 return {filter:split,dispose:()=>shape.destroy()};
}
