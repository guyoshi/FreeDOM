/** "Trocar sprite": pick an image, see it walking, fix what is wrong, use it. */
import {layouts,slice,directions,clipFor} from '../core/characters.ts';
import type {Character,Layout,Sprite,Motion} from '../core/characters.ts';
import {guessLayout,removeFlatBackground,sheetWarnings,directionNames} from '../core/sprite-check.ts';
import {h,button,select} from './dom.ts';
import {iconNode} from '../runtime-phaser/icon-resolver.ts';
type Sheet={name:string;original:ImageData};
export function swapSprite(model:Character,use:(sprite:Sprite)=>void){
  const dialog=h('dialog',{className:'sprite-swap'});
  let sheet:Sheet|null=null,layout:Layout='rpgmaker',columns=4,rows=4,clean=true,speed=1,feet=1,sprite:Sprite|null=null,img:HTMLImageElement|null=null,warnings:string[]=[],error='';
  const input=h('input',{type:'file',accept:'image/png,image/webp',hidden:true});
  const stage=h('canvas',{width:512,height:256,className:'sprite-stage',ariaLabel:'Prévia andando e parado'});
  const body=h('div',{className:'sprite-body'});
  const build=async()=>{
    sprite=null;warnings=[];error='';
    if(sheet){
      try{
        const {width,height}=sheet.original,pixels=new ImageData(new Uint8ClampedArray(sheet.original.data),width,height);
        if(clean)removeFlatBackground(pixels.data,width,height);
        const canvas=h('canvas',{width,height});canvas.getContext('2d')!.putImageData(pixels,0,0);
        const made=slice(layout,canvas.toDataURL('image/png'),width,height,columns,rows);
        made.anchor={x:.5,y:feet};
        warnings=sheetWarnings(made,pixels.data);
        const picture=new Image();picture.src=made.image;await picture.decode();
        sprite=made;img=picture;
      }catch(e){error=e instanceof Error?e.message:String(e);}
    }else if(model.sprite){
      sprite=structuredClone(model.sprite);feet=sprite.anchor.y;img=new Image();img.src=sprite.image;
    }
    draw();
  };
  input.onchange=async()=>{
    const file=input.files?.[0];input.value='';if(!file)return;
    try{
      if(file.size>2_000_000)throw Error('Imagem acima de 2 MB.');
      const bitmap=await createImageBitmap(file),canvas=h('canvas',{width:bitmap.width,height:bitmap.height}),g=canvas.getContext('2d')!;
      g.drawImage(bitmap,0,0);
      sheet={name:file.name,original:g.getImageData(0,0,bitmap.width,bitmap.height)};
      layout=guessLayout(bitmap.width,bitmap.height);feet=layout==='lpc'?.95:1;
      await build();
    }catch(e){error=e instanceof Error?e.message:String(e);draw();}
  };
  const ask=()=>{
    const text=`Corrija o sprite do personagem "${model.name}" (modelo ${model.id}) na FreeDOM${sheet?', arquivo '+sheet.name:''}. ${warnings.length?'Problemas: '+warnings.join(' '):'Descreva aqui o que está errado: '}`;
    void navigator.clipboard.writeText(text).then(()=>{note.textContent='Pedido copiado. Cole na conversa com a IA.';},()=>{note.textContent=text;});
  };
  const note=h('p',{className:'muted'});
  const range=(label:string,value:number,min:number,max:number,step:number,change:(v:number)=>void)=>
    h('label',{},h('span',{},label),h('input',{type:'range',min:String(min),max:String(max),step:String(step),value:String(value),oninput:e=>change(Number((e.target as HTMLInputElement).value))}));
  function draw(){
    const number=(value:number,change:(v:number)=>void)=>h('input',{type:'number',min:'1',max:'32',value:String(value),className:'short',onchange:e=>{change(Number((e.target as HTMLInputElement).value));void build();}});
    body.replaceChildren(
      h('div',{className:'row'},button(sheet?'Trocar imagem':'Importar imagem',()=>input.click(),{className:'go'}),sheet?h('span',{className:'muted'},sheet.name):null),
      ...(sheet?[h('div',{className:'row'},
        h('label',{},'Formato',select((Object.keys(layouts) as Layout[]).map(k=>[k,layouts[k].label] as const),layout,v=>{layout=v as Layout;void build();})),
        layout==='custom'?h('label',{},'Colunas × linhas',number(columns,v=>{columns=v;}),number(rows,v=>{rows=v;})):null,
        h('label',{},h('input',{type:'checkbox',checked:clean,onchange:e=>{clean=(e.target as HTMLInputElement).checked;void build();}}),'Remover fundo liso'))]:[]),
      sprite?h('div',{},stage,h('p',{className:'muted'},'Em cima andando, embaixo parado: '+directions.map(d=>directionNames[d]).join(' · '))):h('p',{className:'muted'},'Escolha uma folha de sprites (PNG ou WebP).'),
      sprite?h('div',{className:'row'},range('Velocidade da animação',speed,.5,2,.25,v=>{speed=v;}),range('Posição dos pés',feet,.7,1,.01,v=>{feet=v;if(sprite)sprite.anchor.y=v;})):h('div'),
      error?h('p',{className:'error'},error):h('div',{},...warnings.map(w=>h('p',{className:'error'},iconNode('⚠',{size:14,label:'Aviso'}),' '+w)),sheet&&sprite&&!warnings.length?h('p',{className:'ok'},'Nenhum problema encontrado.'):null),
      h('div',{className:'row'},button('Usar este sprite',()=>{
        const made=sprite!;made.animations=made.animations.map(a=>a.id.startsWith('walk')?{...a,fps:Math.min(60,Math.max(1,a.fps*speed))}:a);
        dialog.close();use(made);},{className:'go',disabled:!sprite}),
        button('Pedir para a IA corrigir',ask),button('Cancelar',()=>dialog.close())),
      note);
  }
  const animate=(time:number)=>{
    if(!dialog.isConnected)return;
    const g=stage.getContext('2d')!;g.clearRect(0,0,512,256);g.imageSmoothingEnabled=false;
    if(sprite&&img?.complete&&img.naturalWidth){
      const size=Math.max(...sprite.frames.map(f=>Math.max(f.w,f.h))),zoom=size<=112?Math.max(1,Math.floor(112/size)):112/size;
      (['walk','idle'] as Motion[]).forEach((motion,row)=>directions.forEach((dir,i)=>{
        const found=clipFor(sprite!,motion,dir);if(!found)return;
        const f=sprite!.frames[found.clip.frames[Math.floor(time/1000*found.clip.fps*(motion==='walk'?speed:1))%found.clip.frames.length]];
        const x=i*128+64,floor=row*128+120;
        g.fillStyle='#ffc94d66';g.fillRect(x-24,floor,48,2);
        g.save();g.translate(x,floor);if(found.flip)g.scale(-1,1);
        g.drawImage(img!,f.x,f.y,f.w,f.h,-f.w*zoom*sprite!.anchor.x,-f.h*zoom*sprite!.anchor.y,f.w*zoom,f.h*zoom);g.restore();
      }));
    }
    requestAnimationFrame(animate);
  };
  dialog.append(h('h3',{},'Sprite de '+model.name),body,input);
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);dialog.showModal();
  requestAnimationFrame(animate);
  void build();
}
