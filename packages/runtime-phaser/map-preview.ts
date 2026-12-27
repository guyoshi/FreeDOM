import Phaser from 'phaser';
import type {Scene as MapData} from '../core/model.ts';
import {parseRef} from '../core/tileset.ts';
import {Effects} from './effects.ts';
import {attachNormal} from './normal-textures.ts';
const palette:Record<string,number>={water:0x397d91,sand:0xd9c38b,grass:0x86b579,path:0xbba676,tree:0x34694a,stone:0x8b9293};
const tileKey='freedom:preview:tile';
function tileTexture(scene:Phaser.Scene){
 if(scene.textures.exists(tileKey))return;
 const texture=scene.textures.createCanvas(tileKey,32,32)!;const ctx=texture.context;
 ctx.fillStyle='#fff';ctx.fillRect(0,0,32,32);ctx.strokeStyle='#ddd';ctx.strokeRect(.5,.5,31,31);texture.refresh();
 if(scene.game.renderer.type===Phaser.WEBGL){
  const n=document.createElement('canvas');n.width=n.height=32;const g=n.getContext('2d')!,pixels=g.createImageData(32,32);
  // A tiny original bevel normal texture; real art pairs use preloadNormalTextures.
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){const i=(y*32+x)*4;pixels.data[i]=x<2?80:x>29?176:128;pixels.data[i+1]=y<2?176:y>29?80:128;pixels.data[i+2]=245;pixels.data[i+3]=255;}
  g.putImageData(pixels,0,0);attachNormal(scene,tileKey,n);
 }
}
/** Fixed visible-tile pool, O(viewport area), independent of map area. */
export class TileViewport{
 private tiles:Phaser.GameObjects.Image[]=[];
 private last='';
 constructor(private scene:Phaser.Scene,private effects:Effects,readonly map:MapData){tileTexture(scene);this.refresh();}
 get allocated(){return this.tiles.length;}
 refresh(){
  const c=this.scene.cameras.main,t=this.map.tileSize,z=c.zoom;
  // Phaser scroll is around camera center when zoom !=1; center convention.
  const left=c.scrollX+c.width/2-c.width/(2*z),top=c.scrollY+c.height/2-c.height/(2*z);
  const x=Math.max(0,Math.floor(left/t)-1),y=Math.max(0,Math.floor(top/t)-1);
  const x1=Math.min(this.map.width,Math.ceil((left+c.width/z)/t)+1),y1=Math.min(this.map.height,Math.ceil((top+c.height/z)/t)+1);
  const key=[x,y,x1,y1].join(':');if(key===this.last)return;this.last=key;
  let i=0;
  for(let cy=y;cy<y1;cy++)for(let cx=x;cx<x1;cx++){
   if(i>=16000)break; // minimum 8px viewport tiles chosen by preview camera.
   const img=this.tiles[i]??this.effects.lightable(this.scene.add.image(0,0,tileKey).setDepth(-10));if(!this.tiles[i])this.tiles.push(img);
   const ref=this.map.tiles[cy*this.map.width+cx],r=parseRef(ref);
   if(r&&this.scene.textures.exists(r.tileset))img.setTexture(r.tileset,r.index).clearTint();else img.setTexture(tileKey).setTint(palette[ref]??0x777777);
   img.setPosition((cx+.5)*t,(cy+.5)*t).setDisplaySize(t,t).setVisible(true);i++;
  }
  for(;i<this.tiles.length;i++)this.tiles[i].setVisible(false);
 }
}
