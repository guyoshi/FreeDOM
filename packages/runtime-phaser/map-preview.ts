import Phaser from 'phaser';
import type {Scene as MapData} from '../core/model.ts';
import {parseRef} from '../core/tileset.ts';
import {Effects} from './effects.ts';
import {attachNormal} from './normal-textures.ts';
import {LAYER} from './layers.ts';
import type {Tileset} from '../core/tileset.ts';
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
/** Fixed visible-tile pool per layer, O(viewport area), independent of map area. Stamps are pooled by visibility too. */
export class TileViewport{
 private pools:Phaser.GameObjects.Image[][]=[[],[],[]];
 private props=new Map<string,Phaser.GameObjects.Image[]>();
 private last='';
 constructor(private scene:Phaser.Scene,private effects:Effects,readonly map:MapData,private tilesets:readonly Tileset[]=[]){tileTexture(scene);this.refresh();}
 get allocated(){return this.pools[0].length;}
 get layerImages(){return this.pools.map(p=>p.filter(i=>i.visible).length);}
 get stamps(){return this.props.size;}
 /** Images of one stamp, for per-object materials. */
 stamp(id:string){return this.props.get(id)??[];}
 private image(){return this.effects.lightable(this.scene.add.image(0,0,tileKey));}
 refresh(){
  const c=this.scene.cameras.main,t=this.map.tileSize,z=c.zoom;
  // Phaser scroll is around camera center when zoom !=1; center convention.
  const left=c.scrollX+c.width/2-c.width/(2*z),top=c.scrollY+c.height/2-c.height/(2*z);
  const x=Math.max(0,Math.floor(left/t)-1),y=Math.max(0,Math.floor(top/t)-1);
  const x1=Math.min(this.map.width,Math.ceil((left+c.width/z)/t)+1),y1=Math.min(this.map.height,Math.ceil((top+c.height/z)/t)+1);
  const key=[x,y,x1,y1].join(':');if(key===this.last)return;this.last=key;
  const sets=new Map(this.tilesets.map(s=>[s.id,s]));
  [this.map.tiles,this.map.details,this.map.above].forEach((layer,order)=>{
   const pool=this.pools[order];let i=0;
   if(layer)for(let cy=y;cy<y1;cy++)for(let cx=x;cx<x1;cx++){
    if(i>=16000)break; // minimum 8px viewport tiles chosen by preview camera.
    const ref=layer[cy*this.map.width+cx];if(order&&!ref)continue;
    const r=parseRef(ref),img=pool[i]??this.image();if(!pool[i])pool.push(img);
    if(r&&this.scene.textures.exists(r.tileset))img.setTexture(r.tileset,r.index).clearTint();else img.setTexture(tileKey).setTint(palette[ref]??0x777777);
    const over=order===2||(r&&sets.get(r.tileset)?.tiles[String(r.index)]?.over);
    img.setPosition((cx+.5)*t,(cy+.5)*t).setDisplaySize(t,t).setDepth(over?LAYER.over+order:order-10).setVisible(true);i++;
   }
   for(;i<pool.length;i++)pool[i].setVisible(false);
  });
  const seen=new Set<string>();
  for(const p of this.map.props??[]){
   const set=sets.get(p.tileset);
   if(!set||!this.scene.textures.exists(p.tileset)||p.x>=x1||p.y>=y1||p.x+p.w<=x||p.y+p.h<=y)continue;
   seen.add(p.id);if(this.props.has(p.id))continue;
   const parts:Phaser.GameObjects.Image[]=[];
   for(let dy=0;dy<p.h;dy++)for(let dx=0;dx<p.w;dx++)parts.push(this.image().setTexture(p.tileset,p.index+dy*set.columns+dx).setPosition((p.x+dx+.5)*t,(p.y+dy+.5)*t).setDisplaySize(t,t).setDepth((p.y+p.base)*t));
   this.props.set(p.id,parts);
  }
  for(const [id,parts] of this.props)if(!seen.has(id)){parts.forEach(i=>i.destroy());this.props.delete(id);}
 }
}
