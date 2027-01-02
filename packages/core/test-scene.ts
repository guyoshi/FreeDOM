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
import {HOUSE_SOLID,actHouse,houseCatalog,noHouses} from './houses.ts';
import type {Houses,Wallet} from './houses.ts';
import {areaCells,solidOf} from './construction.ts';
import type {Build} from './construction.ts';
import {newStore} from './storage.ts';
import type {Store} from './storage.ts';
import type {GameSave} from './game.ts';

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
  {intent:'forçar o clima e a estação da cena (céu, calor, lua, maré)',at:'env.climate'},
  {intent:'rodar a simulação (semente e turnos)',at:'sim'},
  {intent:'parar e fotografar em horários (entardecer, noite), mirando a câmera numa pessoa',at:'stops'},
  {intent:'abrir uma casa da cena na parada e fotografar por dentro (só com tela)',at:'stops[].open'},
  {intent:'dizer o que precisa dar certo (passou/falhou) depois que a cena roda',at:'checks'},
  {intent:'dar uma partida de teste: móveis dentro da casa, dono da casa e itens na mochila (a mochila geral, ou a de uma pessoa da cena com `"who"`)',at:'save'},
  {intent:'dar um segundo mapa ao recorte (o que continua andando enquanto o jogador está no primeiro)',at:'second'},
];

/** Catálogo das conferências: a lista fechada do que a cena sabe responder depois de rodar.
 *  Cada uma é uma pergunta de sim ou não, medida no que o jogo mostra (posição, tarefa, hora,
 *  clima, tela) — nunca um palpite. */
export const SCENE_CHECK_OPS:{type:SceneCheck['type'];intent:string}[]=[
  {type:'person-moved',intent:'a pessoa saiu do lugar (pelo menos N células)'},
  {type:'person-at',intent:'a pessoa terminou perto de um ponto (x,y)'},
  {type:'person-doing',intent:'a pessoa está fazendo alguma coisa (tarefa ou atividade)'},
  {type:'hour',intent:'a cena chegou à hora do dia pedida'},
  {type:'weather',intent:'o clima do jogo está no estado pedido (limpo, nublado, chuva ou tempestade)'},
  {type:'season',intent:'a estação do ano em vigor é a pedida'},
  {type:'select',intent:'o jogo está com aquela pessoa selecionada (câmera nela)'},
  {type:'item-in-bag',intent:'a mochila está com aquele item (pelo menos N)'},
  {type:'in-game',intent:'a cena saiu da tela de título e está no jogo'},
  {type:'map-advanced',intent:'um mapa da cena (o segundo, sem ninguém olhando) andou pelo menos N turnos'},
];

/** Uma conferência: pergunta de sim/não sobre o que a cena deve provar depois de rodar.
 *  `who` é o id de uma pessoa do próprio descritor; o resto é o alvo da pergunta. */
const sceneCheckSchema=z.discriminatedUnion('type',[
  z.strictObject({id,type:z.literal('person-moved'),who:id,min:z.number().min(.5).max(64).optional()}),
  z.strictObject({id,type:z.literal('person-at'),who:id,x:int.min(0),y:int.min(0),tolerance:z.number().min(0).max(8).optional()}),
  z.strictObject({id,type:z.literal('person-doing'),who:id}),
  z.strictObject({id,type:z.literal('hour'),hour:z.number().min(0).max(24)}),
  z.strictObject({id,type:z.literal('weather'),is:z.enum(['clear','cloudy','rain','storm'])}),
  z.strictObject({id,type:z.literal('season'),is:id}),
  z.strictObject({id,type:z.literal('select'),who:id}),
  z.strictObject({id,type:z.literal('item-in-bag'),item:id,min:int.min(1).max(999).optional(),/** Mochila de uma pessoa da cena, em vez da mochila geral. */who:id.optional()}),
  z.strictObject({id,type:z.literal('in-game')}),
  z.strictObject({id,type:z.literal('map-advanced'),map:id,min:int.min(1).max(10000)}),
]);
export type SceneCheck=z.infer<typeof sceneCheckSchema>;

/** A partida de teste: o que mora no save, não no projeto — móveis dentro da casa, o dono da casa
 *  e itens na mochila. A casa vem como obra pronta e cada móvel entra pelas regras do próprio jogo
 *  (`actHouse`: cômodo, parede, passagem livre, limite de móveis). */
const saveItemSchema=z.strictObject({item:id,count:int.min(1).max(999),/** Mochila de uma pessoa da cena; sem ele o item vai para a mochila geral. */who:id.optional()});
const saveSpotSchema=z.strictObject({item:id,x:int.min(0).max(20),y:int.min(0).max(20),dir:int.min(0).max(3).optional()});
const sceneSaveSchema=z.strictObject({
  inventory:z.array(saveItemSchema).max(48).optional(),
  house:z.strictObject({id,building:id,x:int.min(0),y:int.min(0),owner:id.optional(),
    furniture:z.array(saveSpotSchema).max(40).optional()}).optional()
});
export type SceneSave=z.infer<typeof sceneSaveSchema>;

/** O clima e a estação que a cena pede: o mesmo ajuste que o painel DEV tem à mão, aplicado pelo
 *  próprio jogo (`devSetOverrides`). Sem `duration`: vale a cena inteira. */
const sceneClimateSchema=z.strictObject({
  sky:z.enum(['clear','cloudy','rain','storm']).optional(),
  /** Id de uma estação do calendário do projeto (`settings.calendar.seasons`). */
  season:id.optional(),
  heat:z.boolean().optional(),
  moon:z.boolean().optional(),
  tide:z.number().min(0).max(1).optional()
});
export type SceneClimate=z.infer<typeof sceneClimateSchema>;

/** Um recorte: a área e o que fica dentro dela. É o mesmo formato para o mapa da cena e para um
 *  segundo mapa (P138), então a cena de dois mapas não aprende regra nova — só repete a receita. */
const mapCutSchema=z.strictObject({
  id:id.optional(),
  width:int.min(4).max(64),height:int.min(4).max(64),
  /** Chão de toda a cena: `pacote:material` (chão vivo) ou `ts-<tileset>-<índice>` (tile). */
  ground:art.optional(),
  /** Retângulo de água: material ou tile, dentro do mapa. */
  water:z.strictObject({x:int.min(0),y:int.min(0),w:int.min(1).max(64),h:int.min(1).max(64),material:art}).optional(),
  /** Bloqueia toda a borda do recorte (mantém a cena fechada em si mesma). */
  blockedEdge:z.boolean().optional()});
const cutShape={
  buildings:z.array(z.strictObject({id,building:id,x:int.min(0),y:int.min(0),block:z.boolean().optional()})).max(32).optional(),
  props:z.array(z.strictObject({id,pack:id,prop:id,x:int.min(0),y:int.min(0),w:int.min(1).max(8).optional(),h:int.min(1).max(8).optional(),block:z.boolean().optional()})).max(64).optional(),
  objects:z.array(z.strictObject({id,type:id,x:int.min(0),y:int.min(0)})).max(64).optional(),
  people:z.array(z.strictObject({id,name:z.string().min(1).max(40).optional(),model:id.optional(),x:int.min(0),y:int.min(0)})).max(16).optional(),
  blocked:z.array(cell).max(512).optional(),
  light:z.strictObject({ambient:hex.optional(),points:z.array(z.strictObject({x:int.min(0),y:int.min(0),radius:int.min(1).max(32),color:hex})).max(32).optional()}).optional(),
  occ:z.array(cell).max(512).optional()
};

export const testSceneSchema=z.strictObject({
  schemaVersion:z.literal(1),
  id,
  title:z.string().min(1).max(80).optional(),
  goal:z.string().min(1).max(240).optional(),
  /** Projeto de origem, só para registro: o caminho de verdade vem do --project. */
  from:z.strictObject({project:z.string().min(1).max(200).optional(),revision:z.string().min(1).max(60).optional()}).optional(),
  map:mapCutSchema,
  ...cutShape,
  /** P138: um segundo mapa do mesmo recorte — o que continua vivendo enquanto o jogador está no
   *  primeiro. Mesmo formato do primeiro (sem paradas nem conferências: quem pergunta é a cena
   *  inteira) e uma passagem livre ligando os dois, nas duas direções. */
  second:z.strictObject({id,map:mapCutSchema,...cutShape}).optional(),
  env:z.strictObject({hour:z.number().min(0).max(24).optional(),climate:sceneClimateSchema.optional()}).optional(),
  sim:z.strictObject({seed:int.min(0).max(999999).optional(),steps:int.min(1).max(5000).optional()}).optional(),
  /* `select`: a foto sai com a câmera e a seleção nesta pessoa (só na cena com tela).
   * `open`: abre esta casa da cena na hora da foto e fotografa por dentro (só com tela). */
  stops:z.array(z.strictObject({name:z.string().min(1).max(40),hour:z.number().min(0).max(24).optional(),steps:int.min(1).max(5000).optional(),shot:z.boolean().optional(),select:id.optional(),open:id.optional()})).max(8).optional(),
  checks:z.array(sceneCheckSchema).max(32).optional(),
  save:sceneSaveSchema.optional()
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
  /** P138: os mapas do recorte, na ordem (o primeiro é a cena; o segundo, quando pedido). */
  maps:string[];
  counts:{buildings:number;props:number;objects:number;people:number;blocked:number;lightPoints:number};
  /** Hora em que a cena começa, quando o descritor pediu. */
  hour:number|null;
  /** O clima e a estação que a cena força (`null` quando não pede). */
  climate:SceneClimate|null;
  /** Uma linha por coisa montada, na ordem em que a IA pediu. */
  changes:string[];
  /** O que ficou fora do recorte (e por quê); nada é descartado em silêncio. */
  dropped:string[];
  notes:string[];
  /** Avisos de coisa que o descritor pediu e a cena ainda não sabe montar. */
  missing:string[];
  /** As conferências pedidas (id e tipo), na ordem do descritor; vazio quando não há. */
  checks:{id:string;type:SceneCheck['type']}[];
  /** A partida de teste (móveis, dono, mochila); `null` quando o descritor não pediu. */
  save:{house:string|null;owner:string|null;furniture:number;inventory:number}|null;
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
export function buildTestScene<W extends SceneWorkspace>(workspace:W,raw:unknown):{workspace:W;report:SceneBuildReport;save?:GameSave}{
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
  /* A casa da partida de teste é obra pronta (build), não arte solta: o jogo a desenha pelo interior
   * e pelas escolhas dela. Por isso entra aqui, antes das pessoas, e fecha as células sólidas. */
  const saveHouse=s.save?.house;
  if(saveHouse){
    const def=base.economy?.buildings?.find(x=>x.id===saveHouse.building);
    if(!def)throw Error(`Construção desconhecida na casa de teste "${saveHouse.id}": o projeto não tem "${saveHouse.building}" em economy.buildings (tem: ${some(buildingsOf(base))||'nenhuma'}).`);
    if(!def.house)throw Error(`A construção "${saveHouse.building}" não é casa (house:true no catálogo): só casa recebe móveis e dono. Para a arte de outra construção use buildings.`);
    if(def.w<HOUSE_SOLID.x+HOUSE_SOLID.w||def.h<HOUSE_SOLID.y+HOUSE_SOLID.h)
      throw Error(`A construção "${saveHouse.building}" é casa mas tem terreno pequeno demais (${def.w}×${def.h}): casa precisa de pelo menos ${HOUSE_SOLID.x+HOUSE_SOLID.w}×${HOUSE_SOLID.y+HOUSE_SOLID.h} células no mapa.`);
    name('casa',saveHouse.id);
    for(const c of areaCells(solidOf({house:true},{x:saveHouse.x,y:saveHouse.y,w:def.w,h:def.h}))){
      if(!inside(c.x,c.y))throw Error(`A casa "${saveHouse.id}" não cabe no mapa (${w}×${h}): ocupa até (${saveHouse.x+def.w-1},${saveHouse.y+def.h-1}).`);
      blocked.add(key(c.x,c.y));
    }
    changes.push(`casa mobiliada ${saveHouse.id} (${saveHouse.building}) em (${saveHouse.x},${saveHouse.y}), ${def.w}×${def.h}${saveHouse.owner?` — dono ${saveHouse.owner}`:''}`);
  }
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
  /* As conferências são perguntas sobre a cena rodando: a pessoa citada tem de estar nela. */
  const checks=s.checks??[];
  const peopleIds=new Set(people.map(p=>p.id));
  for(const c of checks){
    if('who' in c&&c.who&&!peopleIds.has(c.who))
      throw Error(`Conferência "${c.id}" pede a pessoa "${c.who}", que não está na cena (pessoas da cena: ${some([...peopleIds])||'nenhuma'}).`);
    if(c.type==='item-in-bag'){
      const known=new Set((base.economy?.items??[]).map(i=>i.id));
      if(known.size&&!known.has(c.item))
        throw Error(`Conferência "${c.id}" pede o item "${c.item}", que não existe no projeto (itens do projeto: ${some([...known])}).`);
    }
  }
  if(checks.length)changes.push(`${checks.length} conferência(s) para responder depois de rodar`);
  /* A câmera de uma parada aponta para alguém que está na cena; `open` abre uma casa da cena. */
  const houseIds=new Set([...(s.buildings??[]).map(b=>b.id),...(saveHouse?[saveHouse.id]:[])]);
  for(const stop of s.stops??[]){
    if(stop.select&&!peopleIds.has(stop.select))
      throw Error(`A parada "${stop.name}" pede a câmera em "${stop.select}", que não está na cena (pessoas da cena: ${some([...peopleIds])||'nenhuma'}).`);
    if(stop.open&&!houseIds.has(stop.open))
      throw Error(`A parada "${stop.name}" pede para abrir a casa "${stop.open}", que não está na cena (casas e construções da cena: ${some([...houseIds])||'nenhuma'}).`);
  }
  /* O dono da casa tem de ser alguém que está na cena. */
  if(saveHouse?.owner&&!peopleIds.has(saveHouse.owner))
    throw Error(`O dono da casa "${saveHouse.id}" é "${saveHouse.owner}", que não está na cena (pessoas da cena: ${some([...peopleIds])||'nenhuma'}).`);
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
  /* P138: os mapas do projeto de origem ficam fora do recorte — a cena é um mundo fechado nela
     mesma. Um segundo mapa, quando a cena pede, entra pelo `second` (mesma receita, outro recorte). */
  if((base.maps??[]).length){
    const own={...project};delete own.maps;project=own;
    dropped.push(`${base.maps!.length} mapa(s) do projeto de origem ficaram fora do recorte (peça um segundo mapa em "second")`);
  }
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
  /* Clima e estação pedidos: o próprio jogo aplica (devSetOverrides), sem regra nova. */
  const climate=s.env?.climate;
  if(climate){
    const seasons=(base.settings?.calendar?.seasons??[]).map(x=>x.id);
    if(climate.season){
      if(!seasons.length)
        throw Error(`A cena pede a estação "${climate.season}", mas o projeto não tem calendário com estações (settings.calendar.seasons).`);
      if(!seasons.includes(climate.season))
        throw Error(`Estação desconhecida: "${climate.season}" (estações do projeto: ${some(seasons)}).`);
    }
    const said=[climate.sky?`céu ${climate.sky}`:'',climate.season?`estação ${climate.season}`:'',
      climate.heat!==undefined?`calor ${climate.heat?'sim':'não'}`:'',
      climate.moon!==undefined?`lua cheia ${climate.moon?'sim':'não'}`:'',
      climate.tide!==undefined?`maré ${climate.tide}`:''].filter(Boolean);
    if(said.length)changes.push(`clima forçado: ${said.join(', ')}`);
  }
  if(commands.length)project=editScene(project,commands);
  else validateProject(project);
  /* P138: o segundo mapa do recorte. Mesma receita (a função se chama de novo com o outro recorte,
     então toda conferência de catálogo, limite e colisão vale igual) e uma passagem livre ligando
     os dois, nas duas direções — é por ela que o jogador vai de um lado ao outro. */
  let mapsReport:string[]=[mapId];
  if(s.second){
    const secondId=s.second.map.id??('cena-'+s.second.id);
    if(secondId===mapId)throw Error(`O segundo mapa precisa de outro id: "${secondId}" já é o mapa da cena.`);
    const sub=buildTestScene(workspace,{schemaVersion:1,id:s.second.id,map:{...s.second.map,id:secondId},
      ...(s.second.buildings?{buildings:s.second.buildings}:{}),
      ...(s.second.props?{props:s.second.props}:{}),
      ...(s.second.objects?{objects:s.second.objects}:{}),
      ...(s.second.people?{people:s.second.people}:{}),
      ...(s.second.blocked?{blocked:s.second.blocked}:{}),
      ...(s.second.light?{light:s.second.light}:{}),
      ...(s.second.occ?{occ:s.second.occ}:{})});
    const other=sub.workspace.project.scene;
    const busy=(scene:Scene,x:number,y:number)=>
      (scene.blocked??[]).some(b=>b.x===x&&b.y===y)||(scene.entities??[]).some(e=>e.x===x&&e.y===y)
      ||(scene.packProps??[]).some(p=>p.x===x&&p.y===y);
    const free=(scene:Scene)=>{
      for(let y=1;y<scene.height-1;y++)for(let x=1;x<scene.width-1;x++)if(!busy(scene,x,y))return {x,y};
      return null;
    };
    const main=project.scene;
    const here=free(main),there=free(other);
    if(!here||!there)
      throw Error(`Não sobrou célula livre para a passagem entre "${mapId}" e "${secondId}": aumente o recorte ou tire algo de cima.`);
    project={...project,
      scene:{...main,links:[{id:'passagem-'+secondId,x:here.x,y:here.y,toScene:secondId,toX:there.x,toY:there.y}]},
      maps:[{...other,links:[{id:'passagem-'+mapId,x:there.x,y:there.y,toScene:mapId,toX:here.x,toY:here.y}]}]};
    validateProject(project);
    changes.push(`segundo mapa ${secondId} (${other.width}×${other.height}) ligado a ${mapId} em (${here.x},${here.y}) ↔ (${there.x},${there.y})`);
    for(const line of sub.report.changes)changes.push(`[${secondId}] ${line}`);
    /* O que saiu do segundo recorte entra dito, menos a sobra dos mapas de origem, que já é a
       mesma dos dois lados e só apareceria duas vezes. */
    for(const line of sub.report.dropped)if(!/mapa\(s\) do projeto de origem/.test(line))dropped.push(`[${secondId}] ${line}`);
    mapsReport=[mapId,secondId];
  }
  for(const c of checks)if(c.type==='map-advanced'&&!mapsReport.includes(c.map))
    throw Error(`A conferência "${c.id}" pergunta pelo mapa "${c.map}", que não está na cena (mapas da cena: ${some(mapsReport)}).`);
  /* A partida de teste: o que mora no save. A casa vem como obra pronta; cada móvel entra pelas
   * regras do próprio jogo (actHouse) e a mochila nasce do newStore da economia do projeto. */
  let save:GameSave|undefined,saveReport:SceneBuildReport['save']=null;
  if(s.save){
    const inventory=s.save.inventory??[];
    const economy=base.economy;
    if(inventory.length&&!economy)
      throw Error('O descritor pediu itens na mochila, mas o projeto não tem economia (economy): não há mochila para encher.');
    if(inventory.length){
      const known=new Set((economy!.items??[]).map(i=>i.id));
      for(const it of inventory)if(!known.has(it.item))
        throw Error(`Item desconhecido na mochila: "${it.item}" (itens do projeto: ${some([...known])||'nenhum'}).`);
      for(const it of inventory)if(it.who&&!peopleIds.has(it.who))
        throw Error(`Item "${it.item}" pedido para a mochila de "${it.who}", que não está na cena (pessoas da cena: ${some([...peopleIds])||'nenhuma'}).`);
    }
    const builds:Build[]=[];let estate:Houses|undefined;let furniture=0;
    if(saveHouse){
      const def=base.economy!.buildings!.find(x=>x.id===saveHouse.building)!;
      const catalog=houseCatalog(project.settings?.houses??{});
      /* Carteira sem fundo: a partida de teste compra o que precisa para provar a cena, não para jogar. */
      const wallet:Wallet={coins:()=>1e9,pay:()=>{},material:()=>1e9,spend:()=>{}};
      estate=noHouses(catalog.stock);
      if(saveHouse.owner)actHouse(estate,saveHouse.id,{type:'owner',owner:saveHouse.owner},wallet,catalog);
      for(const f of saveHouse.furniture??[]){
        try{
          actHouse(estate,saveHouse.id,{type:'buy',item:f.item},wallet,catalog);
          actHouse(estate,saveHouse.id,{type:'place',item:f.item,x:f.x,y:f.y,...(f.dir!==undefined?{dir:f.dir}:{})},wallet,catalog);
        }catch(e){throw Error(`Móvel "${f.item}" em (${f.x},${f.y}) não entrou na casa "${saveHouse.id}": ${e instanceof Error?e.message:String(e)}`);}
      }
      furniture=(estate.homes[saveHouse.id]?.furniture??[]).length;
      builds.push({id:saveHouse.id,building:saveHouse.building,mapId:cut.id,x:saveHouse.x,y:saveHouse.y,progress:1,total:1,paid:true,done:true});
      changes.push(`${saveHouse.furniture?.length??0} móvel(is) dentro da casa (${furniture} no total, com os que vêm com ela)`);
    }
    let store:Store|undefined;
    /* Item com `who` vai para a mochila daquela pessoa (o lampião na mão do morador, a ferramenta
     * dele); sem `who`, para a mochila geral. A mochila da pessoa mora no simulado dela. */
    const personal=inventory.filter(it=>it.who),shared=inventory.filter(it=>!it.who);
    if(shared.length){
      store=newStore(economy!);
      for(const it of shared)store.inventory[it.item]=(store.inventory[it.item]??0)+it.count;
    }
    let sims:GameSave['sims']|undefined;
    if(personal.length){
      type Pocket={attributes:Record<string,number>;inventory:Record<string,number>;skills:Record<string,number>;states:Record<string,string>};
      const agents:Record<string,Pocket>={};
      for(const it of personal){
        const who=it.who!;
        const a=agents[who]??(agents[who]={attributes:Object.fromEntries((workspace.rules?.attributes??[]).map(x=>[x.id,x.initial])),inventory:{},skills:{},states:{}});
        a.inventory[it.item]=(a.inventory[it.item]??0)+it.count;
      }
      /* O simulado da pessoa precisa de um mundo válido: o mesmo começo da cena (turno 0, as
       * pessoas que a cena pôs), porque o jogo confere os ids dos personagens ao carregar. */
      const world={schemaVersion:1 as const,projectId:project.id,sceneId:project.scene.id,tick:0,
        entities:structuredClone(project.scene.entities)};
      sims={[cut.id]:{schemaVersion:2,world,agents,cooldowns:{},orders:[],nextSeq:1} as unknown as GameSave['sims'][string]};
    }
    if(inventory.length)
      changes.push(`${inventory.length} item(ns) na mochila: ${inventory.map(i=>`${i.item}×${i.count}${i.who?` (de ${i.who})`:''}`).join(', ')}`);
    save={schemaVersion:1,mapId:cut.id,sims:sims??{},
      ...(builds.length?{builds}:{}),...(estate?{houses:estate}:{}),...(store?{store}:{})};
    saveReport={house:saveHouse?saveHouse.id:null,owner:saveHouse?.owner??null,furniture,inventory:inventory.length};
  }
  if(!s.sim&&!s.stops?.length)notes.push('sem simulação no descritor: a cena só abre e posa para foto');
  if(s.sim?.seed===undefined&&(s.sim||s.stops?.length))
    notes.push('semente não declarada: o Agent usa a padrão (1) e o relatório anota qual foi');
  if(s.save)
    missing.push('com tela, a partida de teste entra pelo caminho de importar partida; o interior da casa mobiliada só aparece ao abrir a casa (a cena mostra a casa por fora e a dona no mapa)');
  else
    missing.push('móveis dentro da casa, itens na mochila e dono da casa moram na partida (save), não no projeto: peça em save');
  return {workspace:{...workspace,project},...(save?{save}:{}),report:{
    id:s.id,
    map:{id:mapId,width:w,height:h,ground:ground||'(vazio)',water:!!water},maps:mapsReport,
    counts:{buildings:buildings.length,props:props.length,objects:objects.length,people:people.length,blocked:blocked.size,lightPoints:s.light?.points?.length??0},
    hour:s.env?.hour??null,climate:climate??null,changes,dropped,notes,missing,
    checks:checks.map(c=>({id:c.id,type:c.type})),save:saveReport
  }};
}

/** O que a cena mostrou depois de rodar, no formato que as conferências leem: onde as pessoas
 *  estão e o que fazem, a hora, o clima e se ainda estava na tela de título. Serve tanto para a
 *  cena com tela (lida das seções de inspeção) quanto para a cena sem tela (lida do jogo). */
export type CheckFacts={
  /** Onde cada pessoa começou — o próprio descritor diz. */
  start:Record<string,{x:number;y:number}>;
  hour:number|null;
  weather:string|null;
  /** O céu como se vê: o clima, ou "cloudy" quando está nublado e sem chuva. */
  sky?:string|null;
  /** A estação do ano em vigor (`null` quando o jogo não tem calendário). */
  season?:string|null;
  atTitle:boolean|null;
  /** Quem o jogo está com selecionado agora (`null`/ausente quando a cena não tem seleção). */
  selected?:string|null;
  people:{id:string;x:number;y:number;doing?:string|null}[];
  /** O que está na mochila do jogador agora (`null` quando a cena não mostrou a mochila). */
  bag?:Record<string,number>|null;
  /** A mochila de cada pessoa da cena, pelo id — a que `item-in-bag` com `who` lê. */
  bags?:Record<string,Record<string,number>>|null;
  /** P138: cada mapa do recorte como a cena o deixou — turno do simulado dele, se é o mapa na tela
   *  e quantas pessoas tem. `map-advanced` lê daqui; ausente quando a cena não mostrou os mapas. */
  maps?:{id:string;active:boolean;tick:number|null;people:number}[];
};
/** A resposta de uma conferência: `ok` verdadeiro, falso, ou `null` quando a cena não deu para
 *  medir (com `why` dizendo o que faltou) — nunca inventa resposta. */
export type SceneCheckResult={id:string;type:SceneCheck['type'];ok:boolean|null;expected:string;got:string;why?:string};

const wrap24=(d:number)=>((d%24)+24)%24;
/** Responde cada conferência a partir do que foi visto na cena. Puro: só compara o que veio. */
export function evaluateChecks(checks:SceneCheck[],facts:CheckFacts):SceneCheckResult[]{
  return checks.map(c=>{
    const who='who' in c?c.who:'';
    const person=who?facts.people.find(p=>p.id===who):undefined;
    const absent=who&&!person?`a pessoa "${who}" não apareceu na cena rodando`:undefined;
    switch(c.type){
      case 'person-moved':{
        const min=c.min??1,start=facts.start[c.who],expected=`sair do lugar pelo menos ${min} célula(s)`;
        if(!start)return {id:c.id,type:c.type,ok:null,expected,got:'?',why:'o descritor não disse onde a pessoa começa'};
        if(!person)return {id:c.id,type:c.type,ok:null,expected,got:'?',why:absent};
        const d=Math.hypot(person.x-start.x,person.y-start.y);
        return {id:c.id,type:c.type,ok:d>=min-1e-6,expected,got:`de (${start.x},${start.y}) para (${person.x},${person.y}) — ${d.toFixed(1)} célula(s)`};
      }
      case 'person-at':{
        const tol=c.tolerance??.75,expected=`terminar a até ${tol} de (${c.x},${c.y})`;
        if(!person)return {id:c.id,type:c.type,ok:null,expected,got:'?',why:absent};
        const d=Math.max(Math.abs(person.x-c.x),Math.abs(person.y-c.y));
        return {id:c.id,type:c.type,ok:d<=tol+1e-6,expected,got:`(${person.x},${person.y}) — ${d.toFixed(1)} do ponto`};
      }
      case 'person-doing':{
        const expected='estar fazendo alguma coisa';
        if(!person)return {id:c.id,type:c.type,ok:null,expected,got:'?',why:absent};
        const doing=person.doing??null;
        return {id:c.id,type:c.type,ok:!!doing,expected,got:doing?`fazendo "${doing}"`:'sem atividade'};
      }
      case 'hour':{
        const expected=`chegar à hora ${c.hour} (tolerância 0,05 h)`;
        if(facts.hour===null)return {id:c.id,type:c.type,ok:null,expected,got:'?',why:'a cena não disse a hora'};
        const gap=Math.abs(wrap24(facts.hour-c.hour));
        return {id:c.id,type:c.type,ok:gap<=.05,expected,got:`hora ${facts.hour.toFixed(2)} (${gap.toFixed(2)} h de diferença)`};
      }
      case 'weather':{
        const expected=`clima "${c.is}"`,seen=facts.sky??facts.weather;
        if(seen===null||seen===undefined)return {id:c.id,type:c.type,ok:null,expected,got:'?',why:'a cena não disse o clima'};
        return {id:c.id,type:c.type,ok:seen===c.is,expected,got:`clima "${seen}"`};
      }
      case 'season':{
        const expected=`estação "${c.is}"`;
        if(facts.season===null)return {id:c.id,type:c.type,ok:null,expected,got:'?',why:'o jogo não tem calendário nem estação em vigor'};
        if(facts.season===undefined)return {id:c.id,type:c.type,ok:null,expected,got:'?',why:'a cena não disse a estação'};
        return {id:c.id,type:c.type,ok:facts.season===c.is,expected,got:`estação "${facts.season}"`};
      }
      case 'select':{
        const expected=`estar com "${c.who}" selecionada (câmera nela)`;
        if(facts.selected===null||facts.selected===undefined)
          return {id:c.id,type:c.type,ok:null,expected,got:'?',why:'a cena não mostrou a seleção (sem tela não há seleção)'};
        return {id:c.id,type:c.type,ok:facts.selected===c.who,expected,got:`selecionada: "${facts.selected}"`};
      }
      case 'item-in-bag':{
        const min=c.min??1,expected=`ter pelo menos ${min}× ${c.item} na mochila${c.who?` de ${c.who}`:''}`;
        const bag=c.who?(facts.bags?facts.bags[c.who]:null):facts.bag;
        if(bag===undefined||bag===null)
          return {id:c.id,type:c.type,ok:null,expected,got:'?',
            why:c.who?`a cena não mostrou a mochila de "${c.who}"`:'a cena não mostrou a mochila'};
        const have=bag[c.item]??0;
        const others=Object.entries(bag).filter(([,n])=>n>0).map(([k,n])=>`${k}×${n}`);
        return {id:c.id,type:c.type,ok:have>=min,expected,
          got:`${have}× ${c.item}${others.length?` (mochila${c.who?` de ${c.who}`:''}: ${others.join(', ')})`:''}`};
      }
      case 'in-game':{
        const expected='estar no jogo (fora da tela de título)';
        if(facts.atTitle===null)return {id:c.id,type:c.type,ok:null,expected,got:'?',why:'a cena não disse onde a tela estava'};
        return {id:c.id,type:c.type,ok:facts.atTitle===false,expected,got:facts.atTitle?'ainda na tela de título':'no jogo'};
      }
      case 'map-advanced':{
        const expected=`o mapa "${c.map}" andar pelo menos ${c.min} turno(s) do simulado dele`;
        if(!facts.maps)return {id:c.id,type:c.type,ok:null,expected,got:'?',why:'a cena não mostrou os mapas'};
        const m=facts.maps.find(x=>x.id===c.map);
        if(!m)return {id:c.id,type:c.type,ok:null,expected,got:'?',why:`a cena não mostrou o mapa "${c.map}"`};
        if(m.tick===null)return {id:c.id,type:c.type,ok:null,expected,got:'?',why:`o mapa "${c.map}" ainda não tem simulado (ninguém entrou nele)`};
        return {id:c.id,type:c.type,ok:m.tick>=c.min,expected,
          got:`turno ${m.tick} do simulado dele${m.active?' (é o mapa na tela)':' (sem ninguém olhando)'}`};
      }
    }
  });
}

/** Linhas curtas do resultado das conferências, para o relatório da CLI. */
export function checksText(results:SceneCheckResult[]):string[]{
  return results.map(r=>`  ${r.ok===true?'passou':r.ok===false?'FALHOU':'não deu para medir'}: ${r.id} — esperava ${r.expected}; ${r.got}${r.why?` (${r.why})`:''}`);
}
