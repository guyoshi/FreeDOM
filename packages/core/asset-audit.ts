/** C4 — checagem de assets de um projeto: **imagem duplicada**, **imagem ou peça sem uso** e
 *  **referência quebrada**. Puro: recebe o projeto (a forma do `.freedom.json`) e devolve o
 *  relatório; quem lê o arquivo é a CLI (`tools/assets.ts`).
 *
 *  O que entra na conta: as imagens, peças e materiais dos pacotes de tileset (`packs`), os itens
 *  e moedas com imagem (`economy`) e o que os mapas usam (peças postas, materiais pintados).
 *  Arte que só nasce por evento ou regra (maré, noite, ninho) não tem como ser vista daqui: por
 *  isso a peça sem lugar é acusada com o aviso "se só nasce por evento ou regra, ignore". */
import type {Project} from './model.ts';

export type AssetIssue={asset:string;detail:string};
export type AssetCounts={packs:number;images:number;props:number;materials:number;items:number;scenes:number;imagesUsed:number;propsPlaced:number};
export type AssetReport={ok:boolean;counts:AssetCounts;duplicates:AssetIssue[];unused:AssetIssue[];broken:AssetIssue[]};

/** Quilobytes de uma imagem guardada como data URL (o que o arquivo do jogo carrega). */
export const assetKb=(src:string)=>Math.round(src.length/1024);

export function auditAssets(project:Project,recipes?:unknown):AssetReport{
  const packs=project.packs??[],scenes=[project.scene,...(project.maps??[])];
  /** Onde uma peça pode ser citada sem estar posta: receitas, ajustes, economia, personagens e HUD. */
  const hay=[recipes,project.settings,project.economy,project.characters,project.hud,project.ui]
    .map(x=>x===undefined?'':JSON.stringify(x)).join('\n');
  const packById=new Map(packs.map(p=>[p.id,p] as const));
  const broken=new Map<string,AssetIssue>(),unused:AssetIssue[]=[],duplicates:AssetIssue[]=[];
  const addBroken=(asset:string,detail:string)=>{if(!broken.has(asset))broken.set(asset,{asset,detail});};

  // 1) Peça ou material falando de imagem que não existe no pacote.
  for(const p of packs){
    const imgs=new Set(p.images.map(i=>i.id));
    for(const prop of p.props)if(!imgs.has(prop.image))
      addBroken(`${p.id}:${prop.id}`,`a peça fala da imagem "${prop.image}", que não existe no pacote`);
    for(const mat of p.materials)if(!imgs.has(mat.image))
      addBroken(`${p.id}:${mat.id}`,`o material fala da imagem "${mat.image}", que não existe no pacote`);
  }

  // 2) O que os mapas usam: peças postas e materiais pintados (chão e sobreposição).
  const placedProps=new Set<string>(),usedImages=new Set<string>();
  for(const sc of scenes){
    for(const pp of sc.packProps??[]){
      const key=`${pp.pack}:${pp.prop}`,pack=packById.get(pp.pack);
      if(!pack)addBroken(key,`o mapa "${sc.id}" põe uma peça de um pacote que não existe (${pp.pack})`);
      else if(!pack.props.some(d=>d.id===pp.prop))addBroken(key,`o mapa "${sc.id}" põe uma peça que não existe no pacote`);
      else placedProps.add(key);
    }
    for(const cell of [...(sc.materials??[]),...(sc.overlays??[])]){
      if(!cell)continue;
      const at=cell.indexOf(':');if(at<0)continue;
      const packId=cell.slice(0,at),matId=cell.slice(at+1);
      if(!packById.get(packId)?.materials.some(m=>m.id===matId))
        addBroken(cell,`material usado no mapa "${sc.id}" não existe no pacote`);
    }
  }

  // 3) Imagem que alguma peça ou material usa (estrutural, mesmo sem estar posta no mapa).
  for(const p of packs){
    for(const prop of p.props)usedImages.add(`${p.id}:${prop.image}`);
    for(const mat of p.materials)usedImages.add(`${p.id}:${mat.image}`);
  }

  // 4) Duplicado: mesma arte guardada mais de uma vez.
  const bySrc=new Map<string,string[]>();
  for(const p of packs)for(const img of p.images)bySrc.set(img.src,[...(bySrc.get(img.src)??[]),`${p.id}:${img.id}`]);
  for(const [,ids] of bySrc)if(ids.length>1)
    duplicates.push({asset:ids.join(', '),detail:`a mesma imagem está guardada ${ids.length} vezes (mesmo conteúdo)`});
  const byItemImg=new Map<string,string[]>();
  for(const item of project.economy?.items??[])if(item.image)
    byItemImg.set(item.image,[...(byItemImg.get(item.image)??[]),item.id]);
  for(const [,ids] of byItemImg)if(ids.length>1)
    duplicates.push({asset:ids.join(', '),detail:`itens com a mesma imagem guardada ${ids.length} vezes`});
  for(const p of packs){
    const seen=new Map<string,string[]>();
    for(const d of p.props){const key=`${d.image}:${d.x},${d.y},${d.w},${d.h}`;seen.set(key,[...(seen.get(key)??[]),d.id]);}
    for(const [,ids] of seen)if(ids.length>1)
      duplicates.push({asset:ids.map(i=>`${p.id}:${i}`).join(', '),detail:'peças com o mesmo recorte da mesma imagem (arte repetida)'});
  }

  // 5) Sem uso: imagem que ninguém usa; peça que não está posta em mapa nenhum.
  for(const p of packs)for(const img of p.images)
    if(!usedImages.has(`${p.id}:${img.id}`))
      unused.push({asset:`${p.id}:${img.id}`,detail:'imagem sem peça nem material que a use'});
  for(const p of packs)for(const d of p.props){
    const key=`${p.id}:${d.id}`;
    if(!placedProps.has(key)&&!hay.includes(key))
      unused.push({asset:key,detail:'peça que não está posta em mapa nenhum nem citada em receita, ajuste ou economia (se só nasce por regra do motor, ignore)'});
  }

  const counts:AssetCounts={
    packs:packs.length,
    images:packs.reduce((n,p)=>n+p.images.length,0),
    props:packs.reduce((n,p)=>n+p.props.length,0),
    materials:packs.reduce((n,p)=>n+p.materials.length,0),
    items:project.economy?.items.length??0,
    scenes:scenes.length,
    imagesUsed:usedImages.size,
    propsPlaced:placedProps.size
  };
  return {ok:broken.size===0,counts,duplicates,unused,broken:[...broken.values()]};
}
