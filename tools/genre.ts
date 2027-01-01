/** CLI dos templates de gênero: listar, mostrar e criar um jogo novo a partir de um gênero.
 *
 *  Uso: node tools/genre.ts list | show <id> | new <id> "<título>" [--out arquivo.freedom.json]
 *  Saída: 0 feito, 2 uso errado, 3 gênero não existe. O `new` grava o .freedom.json que o
 *  play.html abre e que `freedom project validate` confere. */
import {writeFileSync} from 'node:fs';
import {genres,genreWorkspace,type GenreId} from '../packages/core/genres.ts';

const ids=genres.map(g=>g.id) as string[];

export function run(args:string[]){
  const [command,...rest]=args;
  if(command==='list'){
    const lines=[`${genres.length} gênero(s) pronto(s) para jogar`];
    for(const g of genres)lines.push(`  ${g.id}  ${g.title}  ${g.description}`);
    return {exit:0,text:lines.join('\n')};
  }
  if(command==='show'){
    const id=rest[0];
    if(!id)return {exit:2,text:'Falta o id do gênero.'};
    const spec=genres.find(g=>g.id===id);
    if(!spec)return {exit:3,text:'Gênero não existe: '+id+' (tem: '+ids.join(', ')+')'};
    const w=genreWorkspace(spec.id as GenreId,spec.title);
    const scene=w.project.scene;
    return {exit:0,text:[`${spec.id} — ${spec.title}`,`  ${spec.description}`,
      `  mapa ${scene.width}x${scene.height} · ${scene.entities.length} personagem(ns) · ${scene.objects?.length??0} objeto(s)`,
      `  objetos: ${(scene.objects??[]).map(o=>o.type).join(', ')}`,
      `  itens: ${w.project.economy?.items.map(i=>i.id).join(', ')??'—'}`,
      `  receitas: ${w.recipes.map(r=>r.id).join(', ')||'—'}`].join('\n')};
  }
  if(command==='new'){
    const [id,title,...tail]=rest;
    if(!id||!title)return {exit:2,text:'Uso: genre new <id> "<título>" [--out arquivo.freedom.json]'};
    if(!ids.includes(id))return {exit:3,text:'Gênero não existe: '+id+' (tem: '+ids.join(', ')+')'};
    const at=tail.indexOf('--out');
    const out=at>=0?tail[at+1]:undefined;
    if(at>=0&&!out)return {exit:2,text:'--out espera o caminho do arquivo.'};
    const w=genreWorkspace(id as GenreId,title);
    const json=JSON.stringify(w,null,2)+'\n';
    if(!out)return {exit:0,text:json};
    try{writeFileSync(out,json,{flag:'wx'});}catch(e){return {exit:2,text:'Não deu para gravar: '+String(e instanceof Error?e.message:e)};}
    return {exit:0,text:`Jogo gravado em ${out} — abra no play.html ou rode: freedom project validate ${out}`};
  }
  return {exit:2,text:'Use: list | show <id> | new <id> "<título>" [--out arquivo.freedom.json]'};
}

const invokedDirectly=process.argv[1]?.replace(/\\/g,'/').endsWith('tools/genre.ts');
if(invokedDirectly){
  const out=run(process.argv.slice(2));
  console.log(out.text);
  process.exit(out.exit);
}
