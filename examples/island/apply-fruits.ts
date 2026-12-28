/** Island content installer. Existing trees keep their IDs, size, anchor and collision. */
import {readFileSync,writeFileSync,copyFileSync,renameSync,mkdirSync,unlinkSync,constants,existsSync} from 'node:fs';
import {resolve,dirname,basename,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {validateWorkspace} from '../../packages/core/authoring.ts';
import {rulesSchema,interactionSchema} from '../../packages/core/rules.ts';
import {withTagRules} from '../../packages/core/tags.ts';
import {addIslandWoodcutting} from './apply-woodcutting.ts';
import {addIslandFishArt,installFishFiles} from './apply-fish-art.ts';
import {fishItems} from '../../packages/core/fish-sprite.ts';
import type {PropDef,TilesetPack} from '../../packages/core/tileset-pack.ts';
import type {Economy} from '../../packages/core/storage.ts';
const source=fileURLToPath(new URL('./fruit-art/',import.meta.url));
const art=JSON.parse(readFileSync(join(source,'art.json'),'utf8')) as Record<string,{verde:string;madura:string;tree:string}>;
const manifest=JSON.parse(readFileSync(join(source,'manifest.json'),'utf8')) as {files:string[]};
const species=[
  {id:'maca',name:'Maçã',tree:'macieira',label:'Macieira',icon:'🍎',food:900},
  {id:'coco',name:'Coco',tree:'coqueiro',label:'Coqueiro',icon:'🥥',food:1050},
  {id:'laranja',name:'Laranja',tree:'laranjeira',label:'Laranjeira',icon:'🍊',food:850},
  {id:'pera',name:'Pera',tree:'pereira',label:'Pereira',icon:'🍐',food:900},
  {id:'manga',name:'Manga',tree:'mangueira',label:'Mangueira',icon:'🥭',food:1100},
  {id:'ameixa',name:'Ameixa',tree:'ameixeira',label:'Ameixeira',icon:'🍑',food:700}
];
export const FISH_WEIGHTS=[35,20,15,12,10,8];
export function addIslandFruits(input:unknown){
  let w=validateWorkspace(structuredClone(input));
  if(!w.project.packs?.some(p=>p.id==='corte-ilha'))w=addIslandWoodcutting(w);
  w=addIslandFishArt(w);
  const p=w.project,e=p.economy!,food=w.rules.needs?.food??w.rules.attributes.find(a=>a.id==='food')?.id;
  // Do not invent a needs system in content; the island's needs must be installed.
  const limit=w.rules.attributes.find(a=>a.id===food)?.max;
  if(!food||!limit)throw Error('Ative primeiro o sistema de fome dos personagens.');
  const edible=(n:number)=>[{attribute:food,delta:Math.max(1,Math.round(n*limit/6000))}];
  const upsert=(item:Economy['items'][number])=>{
    const old=e.items.find(i=>i.id===item.id);
    if(!old){e.items.push(item);return;}
    old.image=item.image;old.eat=item.eat;
  };
  w.rules.freeBagFood=true;
  w.rules.fishing=fishItems.map((f,i)=>({item:f.id,weight:FISH_WEIGHTS[i]}));
  for(const [i,f] of fishItems.entries()){
    const item=e.items.find(x=>x.id===f.id)!;item.eat=edible([1200,1550,1400,1500,1900,1000][i]);
  }
  for(const item of e.items){
    const foodPoints:Record<string,number>={fish:1200,berry:750,morango:850,carrot:1100,tomato:900,lettuce:650,corn:1000};
    if(foodPoints[item.id])item.eat=edible(foodPoints[item.id]);
    if(['wheat','potato'].includes(item.id)||item.category==='seed')delete item.eat;
  }
  p.packs??=[];
  let orchard=p.packs.find(q=>q.id==='pomar-ilha');
  if(!orchard){orchard={format:'freedom-tileset',version:1,id:'pomar-ilha',name:'Pomar da ilha',tileSize:48,character:{width:32,height:48},images:[],materials:[],props:[]};p.packs.push(orchard);}
  const cut=withTagRules(w.rules).objectTypes.find(t=>t.id==='tag-cortavel')!.interactions.find(i=>i.id==='cortavel')!;
  const put=(pack:TilesetPack,d:PropDef,s:typeof species[number])=>{
    const imgId='pomar-'+s.id,im=pack.images.find(x=>x.id===imgId);
    if(!im)pack.images.push({id:imgId,src:art[s.id].tree,columns:2,rows:3});
    else if(im.src!==art[s.id].tree)throw Error('Arte de árvore já personalizada: '+s.tree);
    // All island adult trees use 2×3 sprites at 48 px per tile. Preserve map placement and footprint.
    if(d.w!==2||d.h!==3||pack.tileSize!==48)throw Error('Escala de árvore diferente da esperada: '+pack.id+':'+d.id);
    Object.assign(d,{image:imgId,x:0,y:0,frames:1,fps:0,interactionType:'tag-pomar-'+s.id});
    const spots=s.id==='coco'?[[.42,.48],[.55,.50],[.62,.55],[.35,.55]]:s.id==='pera'?[[.43,.39],[.57,.50],[.39,.60],[.56,.64]]:s.id==='manga'?[[.30,.54],[.63,.53],[.44,.63],[.69,.67]]:s.id==='ameixa'?[[.40,.49],[.60,.53],[.36,.63],[.59,.66]]:[[.32,.46],[.64,.48],[.42,.60],[.66,.63]];
    d.fruit={item:s.id,green:art[s.id].verde,ripe:art[s.id].madura,size:.22,growTicks:20,ripenTicks:42,slots:spots.map(([x,y],i)=>({x,y,delay:i*20}))};
  };
  for(const s of species){
    upsert({id:s.id,name:s.name,icon:s.icon,category:'crop',image:art[s.id].madura,eat:edible(s.food)});
    const typeId='tag-pomar-'+s.id,harvest=interactionSchema.parse({id:'colher-fruta',label:'Colher',work:6,skill:'colher',fruitHarvest:true,givesTo:'agent',workVisual:{reaction:'shake'}});
    const type=w.rules.objectTypes.find(t=>t.id===typeId);
    if(type){type.interactions=type.interactions.filter(a=>!['cortavel','colher-fruta'].includes(a.id));type.interactions.push(structuredClone(cut),harvest);}
    else w.rules.objectTypes.push({id:typeId,label:s.label,interactions:[structuredClone(cut),harvest]});
    let found=false;
    for(const pack of p.packs)for(const d of pack.props)if(d.id===s.tree||d.id===s.tree+'-v2'){put(pack,d,s);found||=pack.id!=='cultivo-inicial';}
    if(!found){const d:PropDef={id:s.tree,name:s.label,image:'pomar-'+s.id,x:0,y:0,w:2,h:3,footprint:{w:1,h:1},over:false,solid:true,collision:'base',frames:1,fps:0,category:'árvore',tags:['cortavel']};put(orchard,d,s);orchard.props.push(d);}
  }
  // Existing projects with every tree in a pack may not need an additional palette.
  if(!orchard.images.length)p.packs=p.packs.filter(q=>q!==orchard);
  w.rules=rulesSchema.parse(w.rules);return validateWorkspace(w);
}
function installFiles(dir:string){
  const dest=join(dir,'assets','frutas'),files=[...manifest.files,'manifest.json'];
  for(const f of files){const target=join(dest,f);if(existsSync(target)&&!readFileSync(target).equals(readFileSync(join(source,f))))throw Error('Arte já personalizada: '+target);}
  for(const f of files){const target=join(dest,f);mkdirSync(dirname(target),{recursive:true});if(!existsSync(target))copyFileSync(join(source,f),target,constants.COPYFILE_EXCL);}
  installFishFiles(dir);return dest;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{
    const path=process.argv[2];if(!path)throw Error('Selecione seu arquivo .freedom.json.');
    const input=JSON.parse(readFileSync(path,'utf8')),updated=addIslandFruits(input);
    if(process.argv[3]!=='--write')console.log('Prévia validada: 6 frutos e peixes, maturação, colheita e alimentação autônoma. Nenhum arquivo alterado.');
    else if(JSON.stringify(input)===JSON.stringify(updated)){installFiles(dirname(path));console.log('Pomar já configurado.');}
    else{
      const backups=join(dirname(path),'backups');mkdirSync(backups,{recursive:true});
      const stamp=new Date().toISOString().replace(/[:.]/g,'-'),backup=join(backups,basename(path)+'.antes-frutas-'+stamp+'.json'),temp=join(backups,basename(path)+'.frutas-'+stamp+'.tmp');
      copyFileSync(path,backup,constants.COPYFILE_EXCL);const dest=installFiles(dirname(path));
      try{writeFileSync(temp,JSON.stringify(updated,null,2)+'\n',{flag:'wx'});renameSync(temp,path);}
      catch(error){try{unlinkSync(temp);}catch{}throw error;}
      console.log('Pomar configurado: '+dest+' | Backup: '+backup);
    }
  }catch(error){console.error(error instanceof Error?error.message:String(error));process.exitCode=1;}
}
