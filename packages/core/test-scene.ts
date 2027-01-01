/** Cena de teste isolada (P140): um descritor pequeno, validado e versionado que vira um projeto
 *  de teste — um recorte do mapa de origem com construções, cenário, objetos, gente e luz — sem
 *  tocar no projeto nem no save do jogador. Puro: sem fs, sem DOM, sem navegador.
 *
 *  O que já existe é reaproveitado, nada é duplicado: as operações pontuais passam pelo
 *  `editScene` (scene-editor.ts, o mesmo do Studio e do `tools/scene-edit.ts`) e a validação é o
 *  `validateProject` (model.ts). Abrir a cena, simular, inspecionar e fotografar é do Agent
 *  (`tools/freedom.ts`), que já abre `play.html` num Chromium isolado, sem save do jogador.
 *
 *  O descritor referencia o catálogo do projeto de origem (construções, pacotes, tipos de objeto,
 *  modelos de personagem) em vez de copiar arte: o recorte continua pequeno e a arte vem do jogo. */
import * as z from 'zod';
import {editScene} from './scene-editor.ts';
import {projectSettings,validateProject} from './model.ts';
import type {Project,Scene} from './model.ts';
import type {Rules} from './rules.ts';
import {parseRef} from './tileset.ts';

const id=z.string().regex(/^[a-z][a-z0-9_-]*$/),int=z.number().int();
const hex=z.string().regex(/^#[0-9a-fA-F]{6}$/);
const cell=z.strictObject({x:int.min(0),y:int.min(0)});
const art=z.string().min(1).max(80);

/** Catálogo das operações que a IA pode pedir (a lista fechada do que esta cena sabe montar).
 *  `intent` é o pedido em português; `at` é o campo do descritor que atende. */
export const SCENE_OPS:{intent:string;at:string}[]=[
  {intent:'criar a área da cena (largura, altura, chão e água)',at:'map'},
  {intent:'colocar uma construção do catálogo do jogo (casa, armazém, tenda, bancada)',at:'buildings'},
  {intent:'colocar um cenário do pacote (árvore, moita, pedra)',at:'props'},
  {intent:'colocar um objeto com interação (o que dá tarefa)',at:'objects'},
  {intent:'colocar um personagem ou morador',at:'people'},
  {intent:'bloquear células (colisão)',at:'blocked'},
  {intent:'acender a luz (ambiente e pontos de luz, como o lampião)',at:'light'},
  {intent:'marcar oclusores de sombra',at:'occ'},
  {intent:'definir a hora do dia em que a cena começa',at:'env.hour'},
  {intent:'rodar a simulação (semente e turnos)',at:'sim'},
  {intent:'parar e fotografar em horários (entardecer, noite)',at:'stops'},
];

export const testSceneSchema=z.strictObject({
  schemaVersion:z.literal(1),
  id,
  title:z.string().min(1).max(80).optional(),
  goal:z.string().min(1).max(240).optional(),
  /** Projeto de origem, só para registro: o caminho de verdade vem do --project. */
  from:z.strictObject({project:z.string().min(1).max(200).optional(),revision:z.string().min(1).max(60).optional()}).optional(),
  map:z.strictObject({
    id:id.optional(),
    width:int.min(4).max(64),height:int.min(4).max(64),
    /** Chão de toda a cena: `pacote:material` (chão vivo) ou `ts-<tileset>-<índice>` (tile). */
    ground:art.optional(),
    /** Retângulo de água: material ou tile, dentro do mapa. */
    water:z.strictObject({x:int.min(0),y:int.min(0),w:int.min(1).max(64),h:int.min(1).max(64),material:art}).optional(),
    /** Bloqueia toda a borda do recorte (mantém a cena fechada em si mesma). */
    blockedEdge:z.boolean().optional()}),
  buildings:z.array(z.strictObject({id,building:id,x:int.min(0),y:int.min(0),block:z.boolean().optional()})).max(32).optional(),
  props:z.array(z.strictObject({id,pack:id,prop:id,x:int.min(0),y:int.min(0),w:int.min(1).max(8).optional(),h:int.min(1).max(8).optional(),block:z.boolean().optional()})).max(64).optional(),
  objects:z.array(z.strictObject({id,type:id,x:int.min(0),y:int.min(0)})).max(64).optional(),
  people:z.array(z.strictObject({id,name:z.string().min(1).max(40).optional(),model:id.optional(),x:int.min(0),y:int.min(0)})).max(16).optional(),
  blocked:z.array(cell).max(512).optional(),
  light:z.strictObject({ambient:hex.optional(),points:z.array(z.strictObject({x:int.min(0),y:int.min(0),radius:int.min(1).max(32),color:hex})).max(32).optional()}).optional(),
  occ:z.array(cell).max(512).optional(),
  env:z.strictObject({hour:z.number().min(0).max(24).optional()}).optional(),
  sim:z.strictObject({seed:int.min(0).max(999999).optional(),steps:int.min(1).max(5000).optional()}).optional(),
  stops:z.array(z.strictObject({name:z.string().min(1).max(40),hour:z.number().min(0).max(24).optional(),steps:int.min(1).max(5000).optional(),shot:z.boolean().optional()})).max(8).optional()
});
export type TestScene=z.infer<typeof testSceneSchema>;

/** Lê o descritor e explica o que está errado pelo nome do campo, sem despejar o JSON. */
export function parseTestScene(value:unknown):TestScene{
  const r=testSceneSchema.safeParse(value);
  if(!r.success)throw Error('Cena de teste inválida: '+r.error.issues
    .map(i=>`${i.path.join('.')||'(raiz)'}: ${i.message}`).join('; '));
  return r.data;
}

/** O que foi montado, para o relatório compacto e para o dry-run. */
export type SceneBuildReport={
  id:string;
  map:{id:string;width:number;height:number;ground:string;water:boolean};
  counts:{buildings:number;props:number;objects:number;people:number;blocked:number;lightPoints:number};
  /** Hora em que a cena começa, quando o descritor pediu. */
  hour:number|null;
  /** Uma linha por coisa montada, na ordem em que a IA pediu. */
  changes:string[];
  /** O que ficou fora do recorte (e por quê); nada é descartado em silêncio. */
  dropped:string[];
  notes:string[];
  /** Avisos de coisa que o descritor pediu e a cena ainda não sabe montar. */
  missing:string[];
};

export type SceneWorkspace={project:Project;rules?:Rules};

const hasMaterial=(p:Project,ref:string)=>{
  const [pack,mat]=ref.split(':');
  return !!p.packs?.find(k=>k.id===pack)?.materials.some(m=>m.id===mat);
};
const hasTile=(p:Project,ref:string)=>{
  const r=parseRef(ref),set=r&&p.tilesets?.find(t=>t.id===r.tileset);
  return !!r&&!!set&&r.index<set.columns*set.rows;
};
/** Lista curta do que existe, para o erro dizer o que serve em vez de só recusar. */
const some=(list:readonly string[],limit=8)=>{
  const shown=list.slice(0,limit).join(', ');
  return list.length>limit?`${shown} … (${list.length} ao todo)`:shown;
};
const materialsOf=(p:Project)=>[...new Set((p.packs??[]).flatMap(k=>k.materials.map(m=>`${k.id}:${m.id}`)))];
const buildingsOf=(p:Project)=>(p.economy?.buildings??[]).map(b=>b.id);
const propsOf=(p:Project,packId:string)=>(p.packs?.find(k=>k.id===packId)?.props??[]).map(x=>x.id);

/** Monta o projeto de teste a partir do projeto de origem. Não grava nada: devolve uma cópia
 *  nova (o projeto recebido fica como estava) e o relatório. Qualquer pedido impossível recusa a
 *  cena inteira nomeando o problema, em vez de gravar cena quebrada. */
export function buildTestScene<W extends SceneWorkspace>(workspace:W,raw:unknown):{workspace:W;report:SceneBuildReport}{
  const s=parseTestScene(raw),base=workspace.project,source=base.scene;
  const {width:w,height:h}=s.map;
  const mapId=s.map.id??('cena-'+s.id);
  if((base.maps??[]).some(m=>m.id===mapId))throw Error(`Já existe um mapa "${mapId}" no projeto; escolha outro id de cena.`);
  const changes:string[]=[],dropped:string[]=[],notes:string[]=[],missing:string[]=[];
  const inside=(x:number,y:number)=>x>=0&&y>=0&&x<w&&y<h;
  const ground=s.map.ground??'';
  const groundMat=ground.includes(':');
  if(ground){
    if(groundMat){if(!hasMaterial(base,ground))throw Error(`Chão desconhecido: ${ground} (materiais do projeto: ${some(materialsOf(base))||'nenhum'}).`);}
    else if(!hasTile(base,ground))throw Error(`Chão desconhecido: ${ground} (esperava um tile ts-<tileset>-<índice>; tilesets do projeto: ${some((base.tilesets??[]).map(t=>t.id))||'nenhum'}).`);
  }
  /* Chão e água do recorte: material de pacote quando tem ":", tile quando é `ts-…`. */
  const water=s.map.water;
  if(water){
    const waterMat=water.material.includes(':');
    if(waterMat?!hasMaterial(base,water.material):!hasTile(base,water.material))
      throw Error(`Água desconhecida: ${water.material} (não existe no catálogo do projeto).`);
    if(water.x+water.w>w||water.y+water.h>h)
      throw Error(`A água não cabe no mapa (${w}×${h}): vai até (${water.x+water.w-1},${water.y+water.h-1}).`);
  }
  const tiles:string[]=Array(w*h).fill(groundMat?'':ground);
  const needsMat=groundMat||(water?.material.includes(':')??false);
  const materials:string[]|undefined=needsMat?Array(w*h).fill(groundMat?ground:''):undefined;
  const blocked=new Set<string>();const used=new Set<string>();
  const key=(x:number,y:number)=>x+','+y;
  const take=(x:number,y:number,what:string)=>{
    if(!inside(x,y))throw Error(`${what}: a célula (${x},${y}) está fora do mapa (${w}×${h}).`);
    if(blocked.has(key(x,y)))throw Error(`${what}: a célula (${x},${y}) está bloqueada.`);
    if(used.has(key(x,y)))throw Error(`${what}: a célula (${x},${y}) já está ocupada.`);
    used.add(key(x,y));
  };
  if(water){
    const mat=water.material.includes(':');
    for(let y=water.y;y<water.y+water.h;y++)for(let x=water.x;x<water.x+water.w;x++){
      if(mat)materials![y*w+x]=water.material;else tiles[y*w+x]=water.material;
      blocked.add(key(x,y));
    }
    changes.push(`água ${water.material} em (${water.x},${water.y}) ${water.w}×${water.h}`);
  }
  if(s.map.blockedEdge){
    for(let x=0;x<w;x++){blocked.add(key(x,0));blocked.add(key(x,h-1));}
    for(let y=0;y<h;y++){blocked.add(key(0,y));blocked.add(key(w-1,y));}
    changes.push('borda do recorte bloqueada');
  }
  const packProps:{id:string;pack:string;prop:string;x:number;y:number}[]=[];
  const ids=new Set<string>();
  const name=(what:string,who:string)=>{if(ids.has(who))throw Error(`Id repetido na cena: "${who}" (${what}).`);ids.add(who);};
  const buildings=s.buildings??[],props=s.props??[],objects=s.objects??[],people=s.people??[];
  for(const b of buildings){
    const def=base.economy?.buildings?.find(x=>x.id===b.building);
    if(!def)throw Error(`Construção desconhecida em "${b.id}": o projeto não tem "${b.building}" em economy.buildings (tem: ${some(buildingsOf(base))||'nenhuma'}).`);
    if(!base.packs?.find(p=>p.id===def.pack)?.props.some(p=>p.id===def.prop))
      throw Error(`A arte da construção "${b.building}" não existe no projeto: ${def.pack}:${def.prop}.`);
    name('construção',b.id);
    for(let y=b.y;y<b.y+def.h;y++)for(let x=b.x;x<b.x+def.w;x++){
      if(!inside(x,y))throw Error(`A construção "${b.id}" não cabe no mapa (${w}×${h}): ocupa até (${b.x+def.w-1},${b.y+def.h-1}).`);
      if(b.block!==false)blocked.add(key(x,y));
      used.add(key(x,y));
    }
    packProps.push({id:b.id,pack:def.pack,prop:def.prop,x:b.x,y:b.y});
    changes.push(`construção ${b.id} (${b.building}) em (${b.x},${b.y}), ${def.w}×${def.h}${b.block===false?' sem bloquear':''}`);
  }
  for(const p of props){
    const pack=base.packs?.find(k=>k.id===p.pack);
    if(!pack)throw Error(`Pacote desconhecido em "${p.id}": ${p.pack} (pacotes do projeto: ${some((base.packs??[]).map(k=>k.id))||'nenhum'}).`);
    if(!pack.props.some(k=>k.id===p.prop))throw Error(`Cenário desconhecido em "${p.id}": ${p.pack}:${p.prop} (o pacote tem: ${some(propsOf(base,p.pack))||'nada'}).`);
    name('cenário',p.id);
    const pw=p.w??1,ph=p.h??1;
    for(let y=p.y;y<p.y+ph;y++)for(let x=p.x;x<p.x+pw;x++){
      if(!inside(x,y))throw Error(`O cenário "${p.id}" não cabe no mapa (${w}×${h}).`);
      if(p.block)blocked.add(key(x,y));
    }
    packProps.push({id:p.id,pack:p.pack,prop:p.prop,x:p.x,y:p.y});
    changes.push(`cenário ${p.id} (${p.pack}:${p.prop}) em (${p.x},${p.y})${p.block?' bloqueando':''}`);
  }
  const commands:unknown[]=[];
  for(const o of objects){
    name('objeto',o.id);
    if(workspace.rules&&!workspace.rules.objectTypes.some(t=>t.id===o.type))
      throw Error(`Objeto desconhecido em "${o.id}": o tipo "${o.type}" não está nas regras do projeto (tipos: ${some((workspace.rules?.objectTypes??[]).map(t=>t.id))||'nenhum'}).`);
    take(o.x,o.y,`objeto "${o.id}"`);
    commands.push({type:'object.place',id:o.id,objectType:o.type,x:o.x,y:o.y});
    changes.push(`objeto ${o.id} (${o.type}) em (${o.x},${o.y})`);
  }
  for(const p of people){
    name('pessoa',p.id);
    if(p.model&&!base.characters?.some(c=>c.id===p.model))
      throw Error(`Modelo de personagem desconhecido em "${p.id}": o projeto não tem "${p.model}" em characters (modelos: ${some((base.characters??[]).map(c=>c.id))||'nenhum'}).`);
    take(p.x,p.y,`pessoa "${p.id}"`);
    commands.push({type:'entity.place',id:p.id,name:p.name??p.id,x:p.x,y:p.y,...(p.model?{model:p.model}:{})});
    changes.push(`pessoa ${p.id}${p.model?` (${p.model})`:''} em (${p.x},${p.y})`);
  }
  for(const c of s.blocked??[]){
    if(!inside(c.x,c.y))throw Error(`Colisão fora do mapa: (${c.x},${c.y}) não existe em ${w}×${h}.`);
    blocked.add(key(c.x,c.y));
  }
  if(s.blocked?.length)changes.push(`${s.blocked.length} célula(s) bloqueadas à mão`);
  if(s.light?.ambient){commands.push({type:'light.ambient',color:s.light.ambient});changes.push(`luz ambiente ${s.light.ambient}`);}
  for(const l of s.light?.points??[]){
    if(!inside(l.x,l.y))throw Error(`Ponto de luz fora do mapa: (${l.x},${l.y}).`);
    commands.push({type:'light.point',x:l.x,y:l.y,radius:l.radius,color:l.color});
    changes.push(`luz em (${l.x},${l.y}) raio ${l.radius} ${l.color}`);
  }
  for(const o of s.occ??[]){
    if(!inside(o.x,o.y))throw Error(`Oclusor fora do mapa: (${o.x},${o.y}).`);
    commands.push({type:'occluder.set',x:o.x,y:o.y,enabled:true});
  }
  if(s.occ?.length)changes.push(`${s.occ.length} oclusor(es) de sombra`);
  const cut:Scene={
    id:mapId,width:w,height:h,tileSize:source.tileSize,tiles,
    blocked:[...blocked].map(k=>{const [x,y]=k.split(',').map(Number);return {x,y};}),
    entities:[],
    ...(source.weatherExposed!==undefined?{weatherExposed:source.weatherExposed}:{}),
    ...(materials?{materials}:{}),
    ...(packProps.length?{packProps}:{}),
    ...(source.music?{music:source.music}:{})
  };
  let project:Project={...base,scene:cut};
  /* O que é do mapa de origem não vale no recorte: a agenda dos moradores globais aponta para
   * células do mapa antigo. Fica fora, dito no relatório, em vez de quebrar a validação. */
  if((base.residents??[]).length){
    dropped.push(`${base.residents!.length} morador(es) global(is) ficaram fora do recorte: a agenda deles é do mapa de origem`);
    project={...project,residents:[]};
  }
  const settings=projectSettings(project);
  {
    /* `testScene` marca o recorte: o perfil de progressão do jogo não cola nele as peças iniciais
       do mapa de origem (progression-profile.ts). */
    const next={...settings,testScene:true};
    if(next.fog){delete next.fog;dropped.push('settings.fog saiu: as áreas de névoa são do mapa de origem');}
    if(next.fireflyGroves){
      const kept=next.fireflyGroves.filter(g=>g.x+Math.ceil(g.radius)<w&&g.y+Math.ceil(g.radius)<h);
      if(kept.length!==next.fireflyGroves.length)dropped.push(`${next.fireflyGroves.length-kept.length} bosque(s) de vaga-lume ficaram fora do recorte`);
      if(kept.length)next.fireflyGroves=kept;else delete next.fireflyGroves;
    }
    const start=next.start;
    if(start?.intro){const {intro:_,...rest}=start;next.start=rest;dropped.push('a cena de abertura saiu: o barco e a praia são do mapa de origem');}
    const shelter=next.start?.shelter;
    if(shelter&&!inside(shelter.x,shelter.y)){
      const {shelter:_,...rest}=next.start!;
      if(Object.keys(rest).length)next.start=rest;else delete next.start;
      dropped.push(`abrigo inicial (${shelter.building}) saiu: ficava fora do recorte`);
    }
    project={...project,settings:next};
  }
  const lostWaters=workspace.rules?.waters?.filter(x=>x.map!==mapId)??[];
  if(lostWaters.length)dropped.push(`${lostWaters.length} água(s) nomeada(s) das regras são de outros mapas`);
  if(s.env?.hour!==undefined){
    project={...project,routine:{dayLengthMs:project.routine?.dayLengthMs??24*60000,startHour:Math.min(23.99,Math.max(0,s.env.hour))}};
    changes.push(`hora de início ${s.env.hour}`);
  }
  if(commands.length)project=editScene(project,commands);
  else validateProject(project);
  if(!s.sim&&!s.stops?.length)notes.push('sem simulação no descritor: a cena só abre e posa para foto');
  if(s.sim?.seed===undefined&&(s.sim||s.stops?.length))
    notes.push('semente não declarada: o Agent usa a padrão (1) e o relatório anota qual foi');
  missing.push('móveis dentro da casa e itens na mochila moram na partida (save), não no projeto: ficam para a cena com partida de teste');
  return {workspace:{...workspace,project},report:{
    id:s.id,
    map:{id:mapId,width:w,height:h,ground:ground||'(vazio)',water:!!water},
    counts:{buildings:buildings.length,props:props.length,objects:objects.length,people:people.length,blocked:blocked.size,lightPoints:s.light?.points?.length??0},
    hour:s.env?.hour??null,changes,dropped,notes,missing
  }};
}
