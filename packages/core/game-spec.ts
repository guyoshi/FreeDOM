/** Ficha de jogo: uma especificação curta, validada por schema, que vira um projeto jogável.
 *
 *  A ficha é o contrato entre quem descreve o jogo — uma pessoa ou um agente — e o motor: um JSON
 *  pequeno (campos em inglês, como o resto dos schemas; texto em português) com poucas seções.
 *  Ela não monta um projeto do zero: parte de um gênero pronto (`genre`) ou de um mapa limpo de
 *  grama, e troca só as partes que declara — mapa, gente, coisas, itens e vida.
 *
 *  Regra de ouro: o que a ficha declara **substitui** aquela parte do gênero; o que ela não declara
 *  fica como estava. Duas validações em cima: o schema (Zod estrito — campo desconhecido é erro com
 *  o nome do campo) e o validador do workspace (o mesmo do Studio e do `freedom project validate`).
 *
 *  Uso: `npm run spec -- schema | example | check <ficha.json> | build <ficha.json> --out jogo.json` */
import * as z from 'zod';
import {createWorkspace,validateWorkspace} from './authoring.ts';
import {genreWorkspace} from './genres.ts';
import {BASE_TILESET} from './base-tileset.ts';
import {slug} from './new-game.ts';
import type {Workspace} from './authoring.ts';

const cell=z.number().int().min(0).max(400);
const size=z.number().int().min(8).max(200);
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/,'use letras minúsculas sem acento, números, - e _').max(60);
const itemRef=z.strictObject({item:id,count:z.number().int().min(1).max(99).default(1)});
/** x e y andam juntos: os dois ou nenhum (aí o motor escolhe um lugar livre). */
const spot=z.strictObject({x:cell.optional(),y:cell.optional()})
  .refine(p=>(p.x===undefined)===(p.y===undefined),{message:'x e y andam juntos: dê os dois ou nenhum'});

/** Uma ação de uma coisa: quanto trabalho custa, o que entrega, o que exige e o que diz ao terminar. */
export const actionSpecSchema=z.strictObject({
  name:z.string().min(1).max(40),
  work:z.number().int().min(1).max(60).default(3),
  gives:itemRef.optional(),
  needs:itemRef.optional(),
  /** Frase mostrada quando a ação termina (vira uma receita de conversa do projeto). */
  says:z.string().min(1).max(240).optional(),
  /** Verdadeiro (padrão): abre uma vez só. Falso: pode repetir sem espera. */
  once:z.boolean().default(true)
});

export const thingSpecSchema=spot.extend({
  id,
  name:z.string().min(1).max(40),
  actions:z.array(actionSpecSchema).min(1).max(4)
});

export const gameSpecSchema=z.strictObject({
  schemaVersion:z.literal(1),
  name:z.string().min(1).max(80),
  /** De qual gênero pronto o jogo parte; sem ele o jogo nasce num mapa limpo de grama. */
  genre:z.enum(['colonia','aventura']).optional(),
  /** Uma frase do que é o jogo (vai para a descrição do projeto). */
  about:z.string().min(1).max(200).optional(),
  map:z.strictObject({
    width:size.optional(),height:size.optional(),
    ground:z.enum(['grass','wood','stone']).optional()
  }).optional(),
  items:z.array(z.strictObject({
    id,name:z.string().min(1).max(40),
    icon:z.string().min(1).max(8),
    /** Quanto enche a barriga (só vale em jogo com fome). */
    feeds:z.number().int().min(1).max(1000).optional(),
    about:z.string().min(1).max(160).optional()
  })).max(24).optional(),
  people:z.array(spot.extend({
    name:z.string().min(1).max(40),
    /** Exatamente um jogador na ficha. */
    player:z.boolean().default(false),
    /** O que diz quando alguém conversa. */
    says:z.string().min(1).max(240).optional(),
    /** Até onde passeia sozinho (0 = fica parado). */
    roams:z.number().int().min(0).max(6).optional()
  })).max(12).optional(),
  things:z.array(thingSpecSchema).max(40).optional(),
  life:z.strictObject({hunger:z.boolean(),sleep:z.boolean(),selfWilled:z.boolean()}).partial().optional()
});
export type GameSpec=z.infer<typeof gameSpecSchema>;

/** Ler a ficha com erro que diz o campo: "people.0.name: ...". */
export function parseSpec(input:unknown):GameSpec{
  const r=gameSpecSchema.safeParse(input);
  if(r.success)return r.data;
  throw Error(r.error.issues.map(i=>`${i.path.join('.')||'(raiz)'}: ${i.message}`).join(' · '));
}

const GROUND:Record<string,string>={grass:'ts-base-0',wood:'ts-base-10',stone:'ts-base-9'};
const SOLID=new Set(Object.keys(BASE_TILESET.tiles??{}).map(i=>`ts-base-${i}`));

/** Lugares onde dá para ficar de pé: primeiro o miolo do mapa, depois as beiradas. */
function spots(scene:{width:number;height:number;tiles:string[]}){
  const inside:{x:number;y:number}[]=[],edge:{x:number;y:number}[]=[];
  for(let y=0;y<scene.height;y++)for(let x=0;x<scene.width;x++){
    if(SOLID.has(scene.tiles[y*scene.width+x]??''))continue;
    (x>0&&y>0&&x<scene.width-1&&y<scene.height-1?inside:edge).push({x,y});
  }
  return [...inside,...edge];
}

/** Um projeto em branco: grama, sem regras e sem economia — o ponto de partida de uma ficha. */
function blankWorkspace(name:string):Workspace{
  return createWorkspace({id:slug(name),title:name,width:16,height:12,tileSize:32,fill:'grass'});
}

/** Converte a ficha em um projeto completo e válido, pronto para o play.html e para o validador. */
export function specWorkspace(input:unknown):Workspace{
  const spec=parseSpec(input);
  const w=spec.genre?genreWorkspace(spec.genre,spec.name):blankWorkspace(spec.name);
  const scene=w.project.scene,rules=w.rules;
  w.project.title=spec.name;
  if(spec.about&&w.project.metadata)w.project.metadata.description=spec.about;
  if(spec.map){
    if(spec.map.width)scene.width=spec.map.width;
    if(spec.map.height)scene.height=spec.map.height;
    scene.tiles=Array(scene.width*scene.height).fill(GROUND[spec.map.ground??'grass']);
    // Trocar o mapa apaga o que estava no mapa antigo: o mapa novo ainda não tem lugares marcados.
    scene.objects=[];scene.entities=[];scene.blocked=[];scene.regions=[];
  }
  if(spec.items){
    const economy=w.project.economy??(w.project.economy={currencies:[],items:[],inventory:{slots:8},warehouse:{slots:24}});
    const attributes=new Set(rules.attributes.map(a=>a.id));
    for(const it of spec.items){
      if(it.feeds&&!attributes.has('food'))throw Error(`O item ${it.id} diz feeds, mas este jogo não tem fome (atributo food). Use um gênero com fome ou tire o feeds.`);
      const item={id:it.id,name:it.name,icon:it.icon,category:'other' as const,
        ...(it.about?{description:it.about}:{}),...(it.feeds?{eat:[{attribute:'food',delta:it.feeds}]}:{})};
      const at=economy.items.findIndex(x=>x.id===it.id);
      if(at>=0)economy.items[at]=item;else economy.items.push(item);
    }
  }
  if(spec.things){
    const items=new Set((w.project.economy?.items??[]).map(i=>i.id)),free=spots(scene);
    scene.objects=[];scene.blocked=[];
    for(const t of spec.things){
      const at=free.findIndex(p=>!scene.objects!.some(o=>o.x===p.x&&o.y===p.y));
      const where=t.x!==undefined&&t.y!==undefined?{x:t.x,y:t.y}:(at>=0?free[at]:undefined);
      if(!where)throw Error('O mapa não tem mais lugar livre para '+t.id+': aumente o mapa ou espalhe menos coisas.');
      if(where.x>=scene.width||where.y>=scene.height)throw Error(`A coisa ${t.id} está fora do mapa (${where.x},${where.y}): o mapa é ${scene.width}x${scene.height}.`);
      const seen=new Set<string>();
      const interactions=t.actions.map(a=>{
        const aid=slug(a.name);
        if(seen.has(aid))throw Error(`A coisa ${t.id} tem duas ações com o mesmo nome (${a.name}).`);
        seen.add(aid);
        for(const ref of [a.gives,a.needs])if(ref&&!items.has(ref.item))throw Error(`A coisa ${t.id} fala do item ${ref.item}, que não está na lista de itens.`);
        const recipeId=a.says?'fala-'+t.id+'-'+aid:undefined;
        if(recipeId)w.recipes.push({id:recipeId,steps:[{action:'dialogue.show',speaker:t.name,text:a.says}]});
        return {id:aid,label:a.name,work:a.work,requires:a.needs?[{item:a.needs.item,count:a.needs.count}]:[],
          gives:a.gives?[{item:a.gives.item,count:a.gives.count}]:[],effects:[],cooldown:a.once?100000:0,
          ...(recipeId?{effectId:recipeId}:{})};
      });
      const type={id:t.id,label:t.name,interactions};
      const known=rules.objectTypes.findIndex(x=>x.id===t.id);
      if(known>=0)rules.objectTypes[known]=type;else rules.objectTypes.push(type);
      scene.objects!.push({id:t.id,type:t.id,x:where.x,y:where.y});
    }
  }
  if(spec.people){
    const players=spec.people.filter(p=>p.player);
    if(players.length!==1)throw Error(`A ficha precisa de exatamente um jogador (player: true); vieram ${players.length}.`);
    const old=[...scene.entities],oldPlayer=old[0]?.id,oldRest=old.slice(1).map(e=>e.id);
    const used=new Set<string>(),free=spots(scene);
    scene.entities=[];
    for(const p of spec.people){
      // O jogador e os moradores herdam os ids do gênero quando cabem: as receitas do gênero seguem ligadas.
      const id=p.player?(oldPlayer??'voce'):(oldRest.find(x=>!used.has(x))??slug(p.name));
      if(used.has(id))throw Error(`Dois personagens com o mesmo id (${id}): mude um dos nomes.`);
      used.add(id);
      const at=free.findIndex(q=>!scene.objects?.some(o=>o.x===q.x&&o.y===q.y)&&!scene.entities.some(e=>e.x===q.x&&e.y===q.y));
      const where=p.x!==undefined&&p.y!==undefined?{x:p.x,y:p.y}:(at>=0?free[at]:undefined);
      if(!where)throw Error('O mapa não tem mais lugar livre para '+p.name+': aumente o mapa ou ponha menos gente.');
      if(where.x>=scene.width||where.y>=scene.height)throw Error(`${p.name} está fora do mapa (${where.x},${where.y}): o mapa é ${scene.width}x${scene.height}.`);
      const entity:{id:string;name:string;x:number;y:number;eventId?:string;behavior?:{type:'wander';radius:number;pauseMs:number}}={id,name:p.name,x:where.x,y:where.y};
      if(p.says){
        const rid='fala-'+id;
        if(!w.recipes.some(r=>r.id===rid))w.recipes.push({id:rid,steps:[{action:'dialogue.show',speaker:p.name,text:p.says}]});
        entity.eventId=rid;
      }
      if(!p.player&&p.roams&&p.roams>0)entity.behavior={type:'wander',radius:p.roams,pauseMs:1600};
      scene.entities.push(entity);
    }
  }
  if(spec.life){
    // Sem fome ou sem sono, o atributo para de cair: o motor não tem do que reclamar.
    const stop=(attribute:string)=>{const a=rules.attributes.find(x=>x.id===attribute);if(a)a.perTick=0;};
    if(spec.life.hunger===false)stop('food');
    if(spec.life.sleep===false)stop('energy');
    if(spec.life.selfWilled===false)rules.autonomy=[];
  }
  return validateWorkspace(w);
}

/** A ficha de exemplo: um jogo que já sai jogável e serve de ponto de partida para um agente. */
export function exampleSpec():GameSpec{
  return parseSpec({
    schemaVersion:1,name:'Gruta do Tesouro',genre:'aventura',
    about:'Achar a chave, abrir o portão e pegar o tesouro — sem fome nem sono.',
    people:[
      {name:'Você',player:true,x:2,y:3},
      {name:'Guia',x:5,y:3,says:'O portão leste está trancado. Procure a chave nos baús da gruta e venha abrir a passagem.',roams:2}
    ],
    life:{selfWilled:false}
  });
}

/** Resumo curto do que a ficha virou, para o agente conferir antes de abrir o jogo. */
export function specSummary(w:Workspace){
  const s=w.project.scene;
  return {
    id:w.project.id,title:w.project.title,about:w.project.metadata?.description??'',
    map:{width:s.width,height:s.height},
    player:s.entities[0]?{id:s.entities[0].id,name:s.entities[0].name}:null,
    people:s.entities.map(e=>e.name),
    things:(s.objects??[]).map(o=>o.id),
    items:(w.project.economy?.items??[]).map(i=>i.id),
    recipes:w.recipes.map(r=>r.id),
    hunger:w.rules.attributes.some(a=>a.id==='food'&&a.perTick!==0),
    sleep:w.rules.attributes.some(a=>a.id==='energy'&&a.perTick!==0),
    selfWilled:w.rules.autonomy.length>0
  };
}

