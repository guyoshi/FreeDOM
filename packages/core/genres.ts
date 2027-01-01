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
  if(id!=='colonia')throw Error('Gênero desconhecido: '+String(id));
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

