/** CLI da ficha de jogo: o schema, um exemplo, conferir e transformar a ficha em projeto.
 *
 *  Uso: node tools/spec.ts schema | example [--out ficha.json] | check <ficha.json> | build <ficha.json> [--out jogo.freedom.json]
 *  Saída: 0 feito, 2 uso errado, 3 arquivo ou ficha inválida. O `build` grava o .freedom.json que o
 *  play.html abre e que `freedom project validate` confere. */
import {readFileSync,writeFileSync} from 'node:fs';
import * as z from 'zod';
import {gameSpecSchema,exampleSpec,parseSpec,specWorkspace,specSummary} from '../packages/core/game-spec.ts';

const read=(path:string)=>{
  let raw:string;
  try{raw=readFileSync(path,'utf8');}catch(e){throw Error('Não deu para ler '+path+': '+String(e instanceof Error?e.message:e));}
  try{return JSON.parse(raw);}catch(e){throw Error(path+' não é JSON válido: '+String(e instanceof Error?e.message:e));}
};

const summaryText=(w:ReturnType<typeof specWorkspace>)=>{
  const s=specSummary(w);
  return [`${s.title} (${s.id}) — mapa ${s.map.width}x${s.map.height}`,
    `  jogador: ${s.player?s.player.name+' ('+s.player.id+')':'—'}`,
    `  gente: ${s.people.join(', ')||'—'}`,
    `  coisas: ${s.things.join(', ')||'—'}`,
    `  itens: ${s.items.join(', ')||'—'}`,
    `  receitas: ${s.recipes.join(', ')||'—'}`,
    `  fome: ${s.hunger?'sim':'não'} · sono: ${s.sleep?'sim':'não'} · vontade própria: ${s.selfWilled?'sim':'não'}`].join('\n');
};

export function run(args:string[]){
  const [command,...rest]=args;
  const outAt=rest.indexOf('--out');
  const out=outAt>=0?rest[outAt+1]:undefined;
  const argv=outAt>=0?rest.slice(0,outAt):rest;
  if(outAt>=0&&!out)return {exit:2,text:'--out espera o caminho do arquivo.'};
  if(command==='schema')return {exit:0,text:JSON.stringify(z.toJSONSchema(gameSpecSchema),null,2)};
  if(command==='example'){
    const json=JSON.stringify(exampleSpec(),null,2)+'\n';
    if(!out)return {exit:0,text:json};
    try{writeFileSync(out,json,{flag:'wx'});}catch(e){return {exit:2,text:'Não deu para gravar: '+String(e instanceof Error?e.message:e)};}
    return {exit:0,text:`Ficha de exemplo gravada em ${out}`};
  }
  if(command==='check'||command==='build'){
    const path=argv[0];
    if(!path)return {exit:2,text:'Use: check <ficha.json> | build <ficha.json> [--out jogo.freedom.json]'};
    try{
      const spec=parseSpec(read(path));
      const w=specWorkspace(spec);
      const text=summaryText(w);
      if(command==='check')return {exit:0,text};
      const json=JSON.stringify(w,null,2)+'\n';
      if(!out)return {exit:0,text:json};
      try{writeFileSync(out,json,{flag:'wx'});}catch(e){return {exit:2,text:'Não deu para gravar: '+String(e instanceof Error?e.message:e)};}
      return {exit:0,text:text+`\nJogo gravado em ${out} — abra no play.html ou rode: freedom project validate ${out}`};
    }catch(e){return {exit:3,text:'Ficha inválida: '+String(e instanceof Error?e.message:e)};}
  }
  return {exit:2,text:'Use: schema | example [--out ficha.json] | check <ficha.json> | build <ficha.json> [--out jogo.freedom.json]'};
}

const invokedDirectly=process.argv[1]?.replace(/\\/g,'/').endsWith('tools/spec.ts');
if(invokedDirectly){
  const out=run(process.argv.slice(2));
  console.log(out.text);
  process.exit(out.exit);
}
