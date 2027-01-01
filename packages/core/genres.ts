/** Templates de gênero: um jogo inteiro e jogável de um gênero, em dados puros.
 *
 *  Cada template nasce do mesmo criador de projeto do Studio (`createWorkspace`) e devolve um
 *  workspace válido, então tudo pode ser mudado depois: o template só dá o começo. Nada aqui
 *  depende de um jogo específico nem de arte própria — usa o tileset base do motor.
 *
 *  O primeiro gênero é a colônia (`colonia`): colher erva, comer, descansar na fogueira,
 *  fabricar cesta na bancada e dar ordens aos moradores, que têm fome, sono e vontade própria. */
import {createWorkspace,validateWorkspace} from './authoring.ts';
import {slug} from './new-game.ts';
import type {Workspace} from './authoring.ts';
import type {Rules} from './rules.ts';

export const genres=[
  {id:'colonia',title:'Colônia',description:'Colher, comer, descansar e dar ordens aos moradores',
    intents:['colonia','fazenda','vida','coleta','sobrevivencia','ordens','moradores','simulacao']},
  {id:'aventura',title:'Aventura',description:'Achar a chave, abrir o portão e pegar o tesouro',
    intents:['aventura','puzzle','enigma','gruta','chave','portao','tesouro','masmorra','adventure']},
] as const;
export type GenreId=typeof genres[number]['id'];

/** Índices do tileset base usados aqui (ver base-tileset.ts). */
const GRAMA='ts-base-0',AGUA='ts-base-5',CAMINHO='ts-base-7';

/** Regras da colônia: dois atributos, quatro tipos de objeto, fome e sono de verdade. */
export function coloniaRules():Rules{
  return {
    schemaVersion:1,
    attributes:[
      {id:'energy',max:1000,initial:800,perTick:-3},
      {id:'food',max:1000,initial:700,perTick:-5}
    ],
    objectTypes:[
      {id:'moita',label:'Moita de erva',interactions:[
        {id:'colher',label:'Colher erva',work:4,skill:'coleta',requires:[],gives:[{item:'erva',count:2}],effects:[],cooldown:30},
        {id:'mastigar',label:'Mastigar erva',work:2,requires:[],gives:[],effects:[{attribute:'food',delta:150}],cooldown:20}
      ]},
      {id:'rocha',label:'Rocha',interactions:[
        {id:'quebrar',label:'Quebrar pedra',work:6,skill:'construcao',requires:[],gives:[{item:'pedra',count:1}],effects:[],cooldown:40}
      ]},
      {id:'fogueira',label:'Fogueira',interactions:[
        {id:'descansar',label:'Descansar',work:6,requires:[],gives:[],effects:[{attribute:'energy',delta:500}],cooldown:5},
        {id:'ferver',label:'Ferver chá de erva',work:5,skill:'cozinhar',requires:[{item:'erva',count:2}],gives:[],effects:[{attribute:'food',delta:400}],cooldown:20,recipe:true}
      ]},
      {id:'bancada',label:'Bancada',interactions:[
        {id:'fazer-cesta',label:'Fazer cesta',work:6,skill:'fabricacao',requires:[{item:'erva',count:3},{item:'pedra',count:1}],gives:[{item:'cesta',count:1}],effects:[],cooldown:30,recipe:true}
      ]}
    ],
    freeBagFood:true,
    needs:{energy:'energy',food:'food',rest:{objectType:'fogueira',interaction:'descansar'}},
    // Com fome e sono ligados, o próprio motor cuida de comer (colhe o que dá comida) e de
    // descansar no lugar de `needs.rest`; sobra para `autonomy` só o que é de outros atributos.
    autonomy:[]
  };
}

/** Onde ficam as coisas: dois moradores, três moitas, duas rochas, fogueira e bancada. */
const coloniaObjects=[
  {id:'moita-1',type:'moita',x:5,y:3},{id:'moita-2',type:'moita',x:6,y:7},{id:'moita-3',type:'moita',x:12,y:4},
  {id:'rocha-1',type:'rocha',x:10,y:9},{id:'rocha-2',type:'rocha',x:8,y:2},
  {id:'fogueira',type:'fogueira',x:4,y:5},{id:'bancada',type:'bancada',x:7,y:4}
];
/** Um jogo novo e jogável do gênero pedido. */
export function genreWorkspace(id:GenreId,title:string,mobile=false):Workspace{
  if(id==='colonia')return colonia(title,mobile);
  if(id==='aventura')return aventura(title,mobile);
  throw Error('Gênero desconhecido: '+String(id));
}

/** Colônia: o laço de colher, comer, descansar, fabricar e dar ordens. */
function colonia(title:string,mobile:boolean):Workspace{
  const width=20,height=12;
  const w=createWorkspace({id:slug(title),title,width,height,tileSize:32,mobile,fill:'grass'});
  const scene=w.project.scene;
  // Chão: grama do tileset base, um caminho de terra e uma lagoa no canto (água não se pisa).
  scene.tiles=Array.from({length:width*height},(_,i)=>{
    const x=i%width,y=Math.floor(i/width);
    if(x>=14&&x<=17&&y>=8&&y<=10)return AGUA;
    if(y===6&&x>=2&&x<=17)return CAMINHO;
    return GRAMA;
  });
  const water:typeof scene.blocked=[];
  for(let y=8;y<=10;y++)for(let x=14;x<=17;x++)water.push({x,y});
  scene.blocked=water;
  scene.objects=[...coloniaObjects] as typeof scene.objects;
  scene.entities=[
    {id:'voce',name:'Você',x:2,y:2},
    {id:'bia',name:'Bia',x:6,y:5,eventId:'conversa-bia',behavior:{type:'wander',radius:3,pauseMs:1500}},
    {id:'teo',name:'Téo',x:13,y:5,eventId:'conversa-teo',behavior:{type:'wander',radius:2,pauseMs:1800}}
  ];
  w.rules=coloniaRules();
  // O resto das configurações fica no padrão do motor (pt-BR, arte em pixel, 1920x1080).
  w.project.economy={
    currencies:[{id:'concha',name:'Conchas',icon:'🐚',initial:0}],
    items:[
      {id:'erva',name:'Erva',icon:'🌿',category:'material',description:'Folha colhida na moita: serve de comida e de matéria-prima.',eat:[{attribute:'food',delta:200}]},
      {id:'pedra',name:'Pedra',icon:'🪨',category:'material',description:'Pedra solta, boa para a bancada.'},
      {id:'cesta',name:'Cesta',icon:'🧺',category:'crafted',description:'Cesta de erva e pedra, feita na bancada.'}
    ],
    inventory:{slots:8},warehouse:{slots:24}
  };
  w.recipes=[
    {id:'conversa-bia',steps:[{action:'dialogue.show',speaker:'Bia',text:'A colônia é nossa! Clique na moita para colher erva, descanse na fogueira quando cansar e me dê ordens quando quiser.'}]},
    {id:'conversa-teo',steps:[{action:'dialogue.show',speaker:'Téo',text:'Cesta pronta é sinal de colônia forte. Erva na moita, pedra na rocha, e a bancada faz o resto.'}]}
  ];
  return validateWorkspace(w);
}

/** Regras da aventura: sem fome nem sono — só objetos, uma chave e o efeito de cada abertura. */
export function aventuraRules():Rules{
  return {
    schemaVersion:1,attributes:[],
    objectTypes:[
      {id:'bau-mapa',label:'Baú com bilhete',interactions:[
        {id:'abrir',label:'Abrir',work:3,requires:[],gives:[],effects:[],cooldown:100000,effectId:'bilhete'}
      ]},
      {id:'bau-chave',label:'Baú com chave',interactions:[
        {id:'abrir',label:'Abrir',work:3,requires:[],gives:[{item:'chave',count:1}],effects:[],cooldown:100000}
      ]},
      {id:'portao',label:'Portão trancado',interactions:[
        {id:'abrir',label:'Abrir com a chave',work:4,requires:[{item:'chave',count:1}],gives:[],effects:[],cooldown:100000,effectId:'vitoria'}
      ]},
      {id:'bau-tesouro',label:'Baú do tesouro',interactions:[
        {id:'abrir',label:'Abrir',work:3,requires:[],gives:[{item:'tesouro',count:1}],effects:[],cooldown:100000,effectId:'fim'}
      ]}
    ],
    autonomy:[]
  };
}

/** Aventura: uma gruta de duas câmaras — a chave abre o portão e leva ao tesouro. */
function aventura(title:string,mobile:boolean):Workspace{
  const width=16,height=12;
  const w=createWorkspace({id:slug(title),title,width,height,tileSize:32,mobile,fill:'grass'});
  const scene=w.project.scene;
  const PAREDE='ts-base-28',PISO='ts-base-10';
  const within=(x:number,y:number,x0:number,x1:number,y0:number,y1:number)=>x>=x0&&x<=x1&&y>=y0&&y<=y1;
  const roomA=(x:number,y:number)=>within(x,y,2,7,2,9),roomB=(x:number,y:number)=>within(x,y,10,13,3,8);
  const wallA=(x:number,y:number)=>within(x,y,1,8,1,10)&&!roomA(x,y);
  const wallB=(x:number,y:number)=>within(x,y,9,14,2,9)&&!roomB(x,y);
  scene.tiles=Array.from({length:width*height},(_,i)=>{
    const x=i%width,y=Math.floor(i/width);
    if(roomA(x,y)||roomB(x,y))return PISO;
    if(wallA(x,y)||wallB(x,y))return PAREDE;
    return GRAMA;
  });
  scene.objects=[
    {id:'bau-mapa',type:'bau-mapa',x:3,y:4},
    {id:'bau-chave',type:'bau-chave',x:6,y:8},
    {id:'portao',type:'portao',x:7,y:5},
    {id:'bau-tesouro',type:'bau-tesouro',x:12,y:5}
  ] as typeof scene.objects;
  scene.entities=[
    {id:'voce',name:'Você',x:2,y:3},
    {id:'guia',name:'Guia',x:5,y:3,eventId:'conversa-guia',behavior:{type:'wander',radius:2,pauseMs:1600}}
  ];
  w.rules=aventuraRules();
  w.project.economy={
    currencies:[],
    items:[
      {id:'chave',name:'Chave enferrujada',icon:'🔓',category:'other',description:'Abre o portão da câmara do tesouro.'},
      {id:'tesouro',name:'Tesouro da gruta',icon:'🏆',category:'other',description:'Moedas antigas guardadas no baú do fundo.'}
    ],
    inventory:{slots:8},warehouse:{slots:24}
  };
  w.recipes=[
    {id:'conversa-guia',steps:[{action:'dialogue.show',speaker:'Guia',text:'O portão leste está trancado. Procure a chave nos baús da gruta e venha abrir a passagem.'}]},
    {id:'bilhete',steps:[{action:'dialogue.show',speaker:'Bilhete',text:'«A chave está no baú do canto sul.» — escrito à mão numa tira de couro.'}]},
    {id:'vitoria',steps:[
      {action:'dialogue.show',speaker:'Portão',text:'A chave gira e a trava cede. A passagem se abre!'},
      {action:'move.teleport',entityId:'voce',x:11,y:5},
      {action:'toast.show',text:'Você entrou na câmara do tesouro.',style:'success'}
    ]},
    {id:'fim',steps:[
      {action:'dialogue.show',speaker:'Tesouro',text:'Um baú cheio de moedas antigas. Você achou o tesouro da gruta!'},
      {action:'toast.show',text:'Tesouro encontrado!',style:'success'}
    ]}
  ];
  return validateWorkspace(w);
}

