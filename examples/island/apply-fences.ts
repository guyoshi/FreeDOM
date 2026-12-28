/** Fences and gates of the island: pack `cercas` + the two buildable pieces.
 * Art: assets/cercas/cercas.png next to the project (192x240, cells of 48); without it a
 * plain stand-in is drawn. Run again after dropping the final PNG in. */
import {copyFileSync,existsSync,mkdirSync,readFileSync,renameSync,writeFileSync,constants} from 'node:fs';
import {basename,dirname,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {deflateSync} from 'node:zlib';
import {validateWorkspace} from '../../packages/core/authoring.ts';
import type {Workspace} from '../../packages/core/authoring.ts';
import {parsePack} from '../../packages/core/tileset-pack.ts';

const W=192,H=240;
function png(rgba:Uint8Array){
  const crc=(b:Buffer)=>{let c=~0;for(const v of b){c^=v;for(let i=0;i<8;i++)c=c&1?(c>>>1)^0xedb88320:c>>>1;}return ~c>>>0;};
  const chunk=(type:string,data:Buffer)=>{const body=Buffer.concat([Buffer.from(type),data]),out=Buffer.alloc(body.length+8);
    out.writeUInt32BE(data.length,0);body.copy(out,4);out.writeUInt32BE(crc(body),body.length+4);return out;};
  const head=Buffer.alloc(13);head.writeUInt32BE(W,0);head.writeUInt32BE(H,4);head[8]=8;head[9]=6;
  const raw=Buffer.alloc((W*4+1)*H);for(let y=0;y<H;y++)Buffer.from(rgba.buffer,y*W*4,W*4).copy(raw,y*(W*4+1)+1);
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
/** Stand-in drawing: posts and two rails; gates have a lighter leaf. */
export function standIn(){
  const px=new Uint8Array(W*H*4);
  const box=(cx:number,cy:number,x0:number,y0:number,x1:number,y1:number,color:number[])=>{
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const edge=x===x0||y===y0||x===x1-1||y===y1-1;px.set([...color.map(v=>edge?v*.55:v),255],((cy*48+y)*W+cx*48+x)*4);}
  };
  const wood=[158,108,62],light=[196,150,92];
  const post=(cx:number,cy:number,x:number,y=16)=>box(cx,cy,x-5,y,x+5,y+22,wood);
  for(let m=0;m<16;m++){
    const cx=m%4,cy=m>>2;
    if(m&1){box(cx,cy,21,0,27,30,wood);}
    if(m&2){box(cx,cy,24,21,48,26,wood);box(cx,cy,24,29,48,34,wood);}
    if(m&8){box(cx,cy,0,21,24,26,wood);box(cx,cy,0,29,24,34,wood);}
    post(cx,cy,24);
    if(m&4){box(cx,cy,21,32,27,48,wood);}
  }
  // closed horizontal, closed vertical, open horizontal, open vertical
  post(0,4,5);post(0,4,43);box(0,4,10,19,38,35,light);
  post(1,4,24,2);post(1,4,24,26);box(1,4,20,14,28,36,light);
  post(2,4,5);post(2,4,43);box(2,4,8,6,15,34,light);
  post(3,4,24,2);post(3,4,24,26);box(3,4,26,14,46,22,light);
  return png(px);
}
export function addIslandFences(input:unknown,sheet:Uint8Array){
  const bytes=Buffer.from(sheet);
  if(bytes.length<24||bytes.readUInt32BE(16)!==W||bytes.readUInt32BE(20)!==H)throw Error('cercas.png precisa ter exatamente '+W+'x'+H+' pixels.');
  const workspace=structuredClone(input) as any,data=workspace.project;
  const host=(data?.packs??[]).find((p:any)=>p.id==='ilha');
  if(!host||!data.economy)throw Error('Este projeto não tem o tileset da ilha e economia.');
  if(!data.economy.items.some((i:any)=>i.id==='madeira'))throw Error('Falta o item madeira.');
  const prop=(id:string,name:string,x:number,y:number,collision:string)=>({id,name,image:'cercas',x,y,w:1,h:1,footprint:{w:1,h:1},collision,solid:collision!=='none',tags:[],category:'cerca'});
  const props=Array.from({length:16},(_,m)=>prop('cerca-'+m,'Cerca',m%4,m>>2,'full'));
  props.push(prop('portao-h','Portão',0,4,'none'),prop('portao-v','Portão',1,4,'none'),prop('portao-h-aberto','Portão aberto',2,4,'none'),prop('portao-v-aberto','Portão aberto',3,4,'none'));
  const pack={format:'freedom-tileset',version:1,id:'cercas',name:'Cercas',tileSize:48,character:host.character,
    images:[{id:'cercas',src:'data:image/png;base64,'+bytes.toString('base64'),columns:4,rows:5}],materials:[],props};
  data.packs=[...data.packs.filter((p:any)=>p.id!=='cercas'),parsePack(pack)];
  const piece=(id:string,name:string,icon:string,shape:string,stage:string,wood:number)=>({id,name,icon,category:'crafted',
    piece:{group:'cercado',shape,cost:[{item:'madeira',count:wood}]},placement:{stages:[{pack:'cercas',prop:stage}]}});
  for(const item of [piece('cerca','Cerca','🪵','fence','cerca',2),piece('portao','Portão','🚪','gate','portao',4)])
    data.economy.items=[...data.economy.items.filter((i:any)=>i.id!==item.id),item];
  return validateWorkspace(workspace as Workspace);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{
    const path=process.argv[2];if(!path)throw Error('Selecione seu arquivo .freedom.json.');
    const art=join(dirname(path),'assets','cercas','cercas.png'),real=existsSync(art);
    const input=JSON.parse(readFileSync(path,'utf8')),updated=addIslandFences(input,real?readFileSync(art):standIn());
    const source=real?'arte de assets/cercas/cercas.png':'arte provisória (cercas.png ainda não existe)';
    if(process.argv[3]!=='--write')console.log('Prévia validada: cerca (2 madeiras) e portão (4), '+source+'. Nenhum arquivo alterado.');
    else{
      const backups=join(dirname(path),'backups');mkdirSync(backups,{recursive:true});
      const stamp=new Date().toISOString().replace(/[:.]/g,'-'),backup=join(backups,basename(path)+'.antes-cercas-'+stamp+'.json'),temp=join(backups,basename(path)+'.cercas-'+stamp+'.tmp');
      copyFileSync(path,backup,constants.COPYFILE_EXCL);
      writeFileSync(temp,JSON.stringify(updated,null,2)+'\n',{flag:'wx'});renameSync(temp,path);
      console.log('Cercas configuradas com '+source+' | Backup: '+backup);
    }
  }catch(error){console.error(error instanceof Error?error.message:String(error));process.exitCode=1;}
}
