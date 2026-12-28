/** Island content: quarry rocks come back after a few days and the tide leaves wood and pebbles on
 * the beach every morning. Which and how often is data here; the rule lives in core/renewal.ts.
 * node examples/island/apply-renewal.ts <projeto> [--write] */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {dirname,join,basename} from 'node:path';
import {validateWorkspace} from '../../packages/core/authoring.ts';

const art=JSON.parse(readFileSync(new URL('./tide-art.json',import.meta.url),'utf8')) as {image:string};
export function applyRenewal(file:any):any{
  const project=file.project,ground='ilha:areia';
  if(!project.packs.some((p:any)=>p.id==='mare'))project.packs.push({format:'freedom-tileset',version:1,id:'mare',name:'Trazido pela maré',tileSize:48,character:{width:32,height:48},images:[{id:'mare',src:art.image,columns:2,rows:1}],materials:[],props:['galho:Galho na praia:0:pedra','seixo:Seixos:1:pedra'].map(text=>{const [id,name,x]=text.split(':');return {id,name,image:'mare',x:Number(x),y:0,w:1,h:1,footprint:{w:1,h:1},over:false,ground:true,solid:false,collision:'none',frames:1,fps:0,interactionType:'tag-'+id,category:'natureza'};})});
  const pickUp=(id:string,label:string,item:string,count:number)=>{
    if(file.rules.objectTypes.some((t:any)=>t.id===id))return;
    file.rules.objectTypes.push({id,label,interactions:[{id:'recolher',label:'Recolher',work:4,requires:[],gives:[{item,count}],givesTo:'agent',effects:[],cooldown:0,removes:true}]});
  };
  pickUp('tag-galho','Galho na praia','madeira',2);pickUp('tag-seixo','Seixos','pedra',2);
  project.settings={...project.settings,renewal:{
    regrow:[{props:['trabalho-ilha:rocha-comum'],days:3},{props:['trabalho-ilha:rocha-rara'],days:6}],
    drops:[{prop:'mare:galho',on:ground,perDay:6,max:18},{prop:'mare:seixo',on:ground,perDay:6,max:18}]}};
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
