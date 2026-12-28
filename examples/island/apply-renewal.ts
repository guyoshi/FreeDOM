/** Island content: quarry rocks come back after a few days and the tide leaves wood and pebbles on
 * the beach every morning. Which and how often is data here; the rule lives in core/renewal.ts.
 * node examples/island/apply-renewal.ts <projeto> [--write] */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {dirname,join,basename} from 'node:path';
import {validateWorkspace} from '../../packages/core/authoring.ts';

const art=JSON.parse(readFileSync(new URL('./tide-art.json',import.meta.url),'utf8')) as {image:string;trash:string};
export function applyRenewal(file:any):any{
  const project=file.project,ground='ilha:areia';
  let pack=project.packs.find((p:any)=>p.id==='mare');
  if(!pack)project.packs.push(pack={format:'freedom-tileset',version:1,id:'mare',name:'Trazido pela maré',tileSize:48,character:{width:32,height:48},images:[],materials:[],props:[]});
  for(const [image,src,list] of [['mare',art.image,['galho:Galho na praia','seixo:Seixos']],['mare-lixo',art.trash,['garrafa:Garrafa na praia','lata:Lata enferrujada']]] as [string,string,string[]][]){
    if(!pack.images.some((i:any)=>i.id===image))pack.images.push({id:image,src,columns:2,rows:1});
    list.forEach((text,x)=>{const [id,name]=text.split(':');if(!pack.props.some((p:any)=>p.id===id))pack.props.push({id,name,image,x,y:0,w:1,h:1,footprint:{w:1,h:1},over:false,ground:true,solid:false,collision:'none',frames:1,fps:0,interactionType:'tag-'+id,category:'natureza'});});
  }
  const pickUp=(id:string,label:string,item='',count=0)=>{
    if(file.rules.objectTypes.some((t:any)=>t.id===id))return;
    file.rules.objectTypes.push({id,label,interactions:[{id:'recolher',label:'Recolher',work:4,requires:[],gives:item?[{item,count}]:[],givesTo:'agent',effects:[],cooldown:0,removes:true}]});
  };
  pickUp('tag-galho','Galho na praia','madeira',2);pickUp('tag-seixo','Seixos','pedra',2);
  /* Litter only dirties the beach: picking it up cleans it, until there is recycling. */
  pickUp('tag-garrafa','Garrafa na praia');pickUp('tag-lata','Lata enferrujada');
  project.settings={...project.settings,renewal:{
    regrow:[{props:['trabalho-ilha:rocha-comum'],days:3},{props:['trabalho-ilha:rocha-rara'],days:6}],
    drops:[{prop:'mare:galho',on:ground,perDay:6,max:18},{prop:'mare:seixo',on:ground,perDay:6,max:18},
      {prop:'mare:garrafa',on:ground,perDay:2,max:4,chance:30},{prop:'mare:lata',on:ground,perDay:2,max:4,chance:30}]}};
  return file;
}
if(process.argv[1]?.endsWith('apply-renewal.ts')){
  const path=process.argv[2];if(!path)throw Error('Informe o arquivo do projeto.');
  const before=readFileSync(path,'utf8'),after=applyRenewal(JSON.parse(before));
  validateWorkspace(structuredClone(after));
  if(process.argv.includes('--write')){
    const backups=join(dirname(path),'backups');mkdirSync(backups,{recursive:true});
    writeFileSync(join(backups,basename(path)+'.antes-renovacao-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json'),before);
    writeFileSync(path,JSON.stringify(after,null,2));console.log('Renovação de materiais aplicada.');
  }else console.log('Prévia: nada gravado. Use --write.');
}
