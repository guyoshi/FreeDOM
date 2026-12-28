/** Left panel section: the image shown behind the holes of a map. */
import {h,iconButton} from './dom.ts';
import type {Scene} from '../core/model.ts';

/** Shrinks the picture to at most 1920x1080 so the project and autosave stay light. */
async function toDataUrl(file:File){
  const bitmap=await createImageBitmap(file),k=Math.min(1,1920/bitmap.width,1080/bitmap.height);
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*k));canvas.height=Math.max(1,Math.round(bitmap.height*k));
  canvas.getContext('2d')!.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
  return canvas.toDataURL('image/webp',.85);
}

export function backgroundPanel(s:Scene,run:(command:{type:'scene.background';image:string})=>unknown):Node[]{
  const input=h('input',{type:'file',accept:'image/png,image/jpeg,image/webp',hidden:true});
  input.onchange=async()=>{
    const file=input.files?.[0];if(!file)return;
    try{run({type:'scene.background',image:await toDataUrl(file)});}
    catch{alert('Não foi possível ler essa imagem.');}
  };
  return [h('h3',{},'Imagem de fundo'),
    h('p',{},s.background?'Aparece onde não há chão.':'Sem imagem: buracos ficam pretos.'),
    input,
    iconButton('art',s.background?'Trocar imagem':'Escolher imagem',()=>input.click(),{},true),
    ...(s.background?[iconButton('trash','Remover imagem',()=>run({type:'scene.background',image:''}),{},true)]:[])];
}
