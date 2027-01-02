/** Editor of one character model: sheet, walk cycles, feet, speed. Every change is a core command. */
import {editCharacters} from '../core/character-editor.ts';
import type {CharacterCommand} from '../core/character-editor.ts';
import {layouts,poseFrames,poseOf,directionLabels,directions,motionLabels,motions,voices} from '../core/characters.ts';
import type {Character,EntryMode,Layout,Motion,Sprite} from '../core/characters.ts';
import {h,iconButton,select} from './dom.ts';
import {imageOf} from './canvas.ts';
import {history} from './store.ts';
import {nextId} from './scene-view.ts';
import {behaviorFields} from './cast-view.ts';
import {swapSprite} from './sprite-import.ts';
import type {App} from './main.ts';
let layout:Layout='rpgmaker',columns=4,rows=4,state:Motion='idle';
export const runCharacters=(app:App,...commands:CharacterCommand[])=>app.commit(d=>{d.project=editCharacters(d.project,commands);});
function readImage(file:File):Promise<{image:string;width:number;height:number}>{
  return new Promise((resolve,reject)=>{
    if(!/^image\/(png|webp)$/.test(file.type))return reject(Error('Use uma imagem PNG ou WebP.'));
    if(file.size>2_000_000)return reject(Error('Imagem acima de 2 MB.'));
    const reader=new FileReader();
    reader.onerror=()=>reject(Error('Não foi possível ler a imagem.'));
    reader.onload=()=>{const image=String(reader.result),img=new Image();img.onload=()=>resolve({image,width:img.naturalWidth,height:img.naturalHeight});img.onerror=()=>reject(Error('Imagem inválida.'));img.src=image;};
    reader.readAsDataURL(file);
  });
}
/** Portraits are shown small, so they are stored small. */
async function portraitFrom(file:File):Promise<string>{
  const source=await readImage(file),img=new Image();img.src=source.image;await img.decode();
  const size=Math.min(256,Math.max(source.width,source.height)),k=size/Math.max(source.width,source.height);
  const canvas=h('canvas',{width:Math.round(source.width*k),height:Math.round(source.height*k)});
  canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/png');
}
/** A generated 3×4 placeholder, so movement can be tried before real art exists. */
function placeholder(shirt:string){
  const canvas=h('canvas',{width:96,height:192}),g=canvas.getContext('2d')!;
  const box=(color:string,x:number,y:number,w:number,hh:number)=>{g.fillStyle=color;g.fillRect(x,y,w,hh);};
  directions.forEach((dir,row)=>{for(let col=0;col<3;col++){
    const x=col*32,y=row*48,step=col===1?0:col===0?1:-1,bob=step?1:0;
    box('#211d3a',x+10,y+37-(step>0?3:0),5,10);box('#211d3a',x+17,y+37-(step<0?3:0),5,10);
    box(shirt,x+8,y+23+bob,16,16);
    box('#ffd9b0',x+5,y+25+bob+step,3,10);box('#ffd9b0',x+24,y+25+bob-step,3,10);
    box('#ffd9b0',x+7,y+5+bob,18,18);box('#6b3f2a',x+6,y+3+bob,20,7);
    if(dir==='up')box('#6b3f2a',x+7,y+10+bob,18,10);
    else for(const eye of dir==='down'?[11,19]:dir==='left'?[9]:[21])box('#211d3a',x+eye,y+13+bob,2,4);
  }});
  return {image:canvas.toDataURL('image/png'),width:96,height:192};
}
/** The four sides of one state running side by side; stops by itself when the panel is redrawn. */
function preview(model:Character,sprite:Sprite,motion:Motion){
  const size=Math.max(...sprite.frames.map(f=>Math.max(f.w,f.h))),zoom=Math.max(1,Math.floor(96/size));
  const cell=size*zoom,canvas=h('canvas',{width:cell*4,height:cell,ariaLabel:'Prévia de '+motionLabels[motion]}),g=canvas.getContext('2d')!;
  const draw=(time:number)=>{
    const img=imageOf(sprite);
    g.clearRect(0,0,canvas.width,canvas.height);g.imageSmoothingEnabled=false;
    directions.forEach((dir,i)=>{
      const pose=poseOf(sprite,motion,dir);if(!pose||!img.complete||!img.naturalWidth)return;
      const order=poseFrames(pose),f=sprite.frames[order[Math.floor(time/1000*pose.clip.fps)%order.length]];
      g.save();g.translate(i*cell+cell/2,cell);if(pose.flip)g.scale(-1,1);
      g.drawImage(img,f.x,f.y,f.w,f.h,-f.w*zoom/2,-f.h*zoom,f.w*zoom,f.h*zoom);g.restore();
    });
    if(canvas.isConnected)requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  return h('div',{},canvas,h('p',{className:'muted'},`${motionLabels[motion]} · baixo · esquerda · direita · cima`));
}
function numbered(sprite:Sprite){
  const canvas=h('canvas',{width:sprite.width,height:sprite.height}),img=imageOf(sprite);
  const paint=()=>{
    const g=canvas.getContext('2d')!;g.imageSmoothingEnabled=false;g.clearRect(0,0,sprite.width,sprite.height);g.drawImage(img,0,0);
    g.font='9px monospace';g.textBaseline='top';g.strokeStyle='#ffffff40';
    sprite.frames.forEach((f,i)=>{g.strokeRect(f.x+.5,f.y+.5,f.w,f.h);g.fillStyle='#000a';g.fillRect(f.x,f.y,String(i).length*6+2,10);g.fillStyle='#fff';g.fillText(String(i),f.x+1,f.y);});
  };
  if(img.complete)paint();img.addEventListener('load',paint);
  return h('div',{className:'sheetbox'},canvas);
}
export function characterDetail(app:App,model:Character,used:number,removed:()=>void,duplicated:(id:string)=>void):HTMLElement{
  const id=model.id,sprite=model.sprite;
  const put=(patch:Partial<Character>)=>runCharacters(app,{type:'character.put',character:{...model,...patch}});
  const sheet=(source:{image:string;width:number;height:number},how:Layout)=>runCharacters(app,{type:'character.sheet',id,...source,layout:how,columns,rows});
  const file=(accept:string,multiple:boolean,use:(files:File[])=>Promise<void>)=>{
    const input=h('input',{type:'file',accept,multiple,hidden:true});
    input.onchange=async()=>{const files=Array.from(input.files??[]);input.value='';if(files.length)try{app.message('');await use(files);}catch(e){app.message(e);}};
    return input;
  };
  const image=file('image/png,image/webp',false,async([f])=>{sheet(await readImage(f),layout);});
  const studio=file('image/png,application/json,.json',true,async files=>{
    const png=files.find(f=>f.type==='image/png'),json=files.find(f=>f.name.endsWith('.json'));
    if(!png||!json)throw Error('Selecione juntos o sheet.png e o sprites.json.');
    runCharacters(app,{type:'character.atlas',id,...await readImage(png),studio:JSON.parse(await json.text())});
  });
  const num=(label:string,value:number,min:number,max:number,step:number,change:(v:number)=>void)=>
    h('label',{},label,h('input',{type:'number',className:'short',value:String(value),min:String(min),max:String(max),step:String(step),onchange:e=>change(Number((e.target as HTMLInputElement).value))}));
  const normal=file('image/png,image/webp',false,async([f])=>{const map=await readImage(f);runCharacters(app,{type:'character.normal',id,...map});});
  const clips=sprite&&h('details',{},h('summary',{},'Quadros de cada estado (parado, andando, trabalhando…)'),numbered(sprite),
    h('div',{className:'row control'},h('span',{},'Estado'),
      select(motions.map(m=>[m,motionLabels[m]+(sprite.animations.some(a=>a.id.startsWith(m+'-'))?'':' (vazio)')] as [string,string]),state,v=>{state=v as Motion;app.render();}),
      select([['','entrada padrão'],['rest','começa de pé (quadro do descanso)'],['first','começa do primeiro quadro']] as [string,string][],
        sprite.entry?.[state]??'',v=>runCharacters(app,{type:'character.entry',id,motion:state,mode:(v||null) as EntryMode|null}))),
    ...directions.map(dir=>{
      const key=state+'-'+dir,clip=sprite.animations.find(a=>a.id===key);
      const change=(frames:string,fps:number)=>{const list=frames.split(/[,\s]+/).filter(Boolean).map(Number);if(list.length)runCharacters(app,{type:'character.clip',id,clip:{id:key,frames:list,fps}});};
      const text=clip?.frames.join(', ')??'';
      return h('div',{className:'row control'},h('span',{},`${motionLabels[state]} · ${directionLabels[dir]}`),
        h('input',{value:text,placeholder:'automático',ariaLabel:'Quadros '+key,onchange:e=>change((e.target as HTMLInputElement).value,clip?.fps??8)}),
        h('input',{type:'number',className:'short',value:String(clip?.fps??8),min:'1',max:'60',ariaLabel:'Quadros por segundo '+key,onchange:e=>change(text,Number((e.target as HTMLInputElement).value))}));
    }),
    sprite.animations.some(a=>a.id.startsWith(state+'-'))
      ?h('div',{className:'row'},iconButton('trash',`Tirar ${motionLabels[state]} do sprite`,()=>runCharacters(app,...directions.map(dir=>({type:'character.clip.remove' as const,id,clipId:state+'-'+dir})))))
      :null);
  const without=(...keys:(keyof Character)[])=>{const next={...model};for(const k of keys)delete next[k];runCharacters(app,{type:'character.put',character:next});};
  const portrait=file('image/png,image/webp',false,async([f])=>{put({portrait:await portraitFrom(f)});});
  let adding='';
  const face=file('image/png,image/webp',false,async([f])=>{put({expressions:[...(model.expressions??[]).filter(e=>e.id!==adding),{id:adding,image:await portraitFrom(f)}]});});
  const thumb=(src:string)=>h('img',{src,width:56,height:56,alt:'',className:'portrait-thumb'});
  const field=(label:string,...control:(Node|null)[])=>h('div',{className:'field'},h('span',{},label),...control);
  const identity=h('div',{className:'card grow'},h('h3',{},'Identidade'),
    field('Nome',h('input',{value:model.name,ariaLabel:'Nome',onchange:e=>{const name=(e.target as HTMLInputElement).value.trim();if(name)put({name});}})),
    field('Foto no diálogo',model.portrait?thumb(model.portrait):h('small',{className:'muted'},sprite?'usa a cabeça do sprite':'usa a inicial'),
      iconButton('import','Trocar',()=>portrait.click(),{},true),model.portrait?iconButton('trash','Remover retrato',()=>without('portrait')):null),
    field('Voz das falas',select([['','a do estilo'],...voices.map((v,i)=>[v,['sem som','suave','blip','retrô','máquina de escrever'][i]] as [string,string])],model.voice??'',v=>v?put({voice:v as Character['voice']}):without('voice'))),
    field('Cor do nome',h('input',{type:'color',value:model.nameColor??'#ffc94d',ariaLabel:'Cor do nome',onchange:e=>put({nameColor:(e.target as HTMLInputElement).value})}),
      model.nameColor?h('button',{type:'button',textContent:'do tema',onclick:()=>without('nameColor')}):null),
    field('Expressões',...(model.expressions??[]).map(e=>h('button',{type:'button',className:'face',title:'Remover '+e.id,onclick:()=>put({expressions:model.expressions!.filter(x=>x!==e)})},thumb(e.image),h('small',{},e.id))),
      iconButton('new','Expressão',()=>{const name=prompt('Nome da expressão (ex.: feliz, triste)')?.trim().toLowerCase();if(!name)return;
        if(!/^[a-z][a-z0-9_-]*$/.test(name))return app.message('Use só letras sem acento, números, - e _.');adding=name;face.click();},{},true)),
    portrait,face);
  const look=h('div',{className:'card'},h('h3',{},'Aparência e animações'),
    sprite?preview(model,sprite,state):h('p',{className:'muted'},'Sem imagem: aparece como um círculo.'),
    h('div',{className:'row'},iconButton('import','Trocar sprite',()=>swapSprite(model,made=>put({sprite:made})),{className:'go'},true),
      iconButton('person','Boneco provisório',()=>sheet(placeholder(['#4f86e0','#e0584f','#4fb06a','#b06ae0'][(Number(id.replace(/\D/g,''))||0)%4]),'rpgmaker'),{},true)),
    h('details',{},h('summary',{},'Imagem e quadros (avançado)'),
      h('div',{className:'row'},iconButton('import','Escolher imagem sem conferir',()=>image.click(),{},true),iconButton('art','Ferramenta completa de recorte',()=>app.go('sprites'),{},true)),
      field('Formato da spritesheet',select((Object.keys(layouts) as Layout[]).map(k=>[k,layouts[k].label] as const),layout,v=>{layout=v as Layout;app.render();})),
      layout==='custom'?h('div',{className:'row'},num('Colunas',columns,1,32,1,v=>{columns=v;}),num('Linhas',rows,1,32,1,v=>{rows=v;})):null,
      h('div',{className:'row'},iconButton('art','Trazer do Estúdio de sprites',()=>studio.click(),{},true)),
      sprite?num('Ponto dos pés (0 = topo, 1 = base)',sprite.anchor.y,0,1,0.01,y=>put({sprite:{...sprite,anchor:{x:sprite.anchor.x,y}}})):null,
      sprite?h('div',{className:'row'},h('span',{className:'muted'},sprite.normal?'Normal map vinculado.':'Sem normal map (reage pouco à luz).'),
        iconButton('import','Normal map',()=>normal.click(),{},true),
        sprite.normal?iconButton('trash','Remover normal map',()=>runCharacters(app,{type:'character.normal',id,image:null}),{},true):null):null,
      clips||null),
    image,studio,normal);
  const moves=h('div',{className:'card moves'},h('h3',{},'Movimento padrão (cada mapa pode mudar)'),
    ...behaviorFields(model.behavior,behavior=>behavior&&behavior.type!=='fixed'?put({behavior}):without('behavior')),
    num('Velocidade (blocos por segundo)',model.speed,1,10,0.5,speed=>put({speed})),
    num('Tamanho (1 = pixels do mapa)',model.scale,0.25,8,0.25,scale=>put({scale})));
  return h('div',{className:'sheet'},
    h('div',{className:'sheet-head'},h('h1',{},model.name),
      iconButton('new','Duplicar',()=>{const copy=nextId('modelo',(history.current.project.characters??[]).map(m=>m.id));
        duplicated(copy);runCharacters(app,{type:'character.put',character:{...structuredClone(model),id:copy,name:model.name+' (cópia)'}});},{},true),
      iconButton('trash','Excluir',()=>{
        if(confirm(`Excluir "${model.name}"? ${used} personagem(ns) voltam a ser círculos.`)){removed();runCharacters(app,{type:'character.remove',id});}
      },{},true)),
    identity,look,moves);
}
