/** Starting points for a new top-down game: plain data, everything can be changed afterwards. */
import {createWorkspace,validateWorkspace} from './authoring.ts';
import type {Workspace} from './authoring.ts';
export const gameTemplates=[
  {id:'blank',title:'Em branco',description:'Mapa e eventos',systems:['dialogue']},
  {id:'rpg',title:'RPG',description:'Personagens e itens',systems:['dialogue','inventory','actions']},
  {id:'farm',title:'Fazenda e vida',description:'Coleta e rotina',systems:['dialogue','inventory','actions','needs','orders']},
  {id:'adventure',title:'Aventura',description:'Itens e puzzles',systems:['dialogue','inventory','actions']}
] as const;
export type TemplateId=typeof gameTemplates[number]['id'];
export function slug(text:string){
  const s=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60);
  return /^[a-z]/.test(s)?s:'jogo-'+(s||'novo');
}
export function newGame(template:TemplateId,title:string,width=20,height=14):Workspace{
  const w=createWorkspace({id:slug(title),title,width,height,tileSize:32});
  const scene=w.project.scene,spec=gameTemplates.find(t=>t.id===template)!;
  w.project.systems=[...spec.systems];
  scene.entities=[{id:'player',name:'Jogador',x:3,y:3}];
  w.recipes=[{id:'boas-vindas',steps:[{action:'dialogue.show',speaker:'Guia',text:'Bem-vindo!'}]}];
  if(template==='farm'){
    w.rules={schemaVersion:1,attributes:[{id:'energy',max:1000,initial:800,perTick:-2}],
      objectTypes:[{id:'crop',label:'Plantação',interactions:[{id:'harvest',label:'Colher',work:4,skill:'farming',requires:[],gives:[{item:'vegetable',count:2}],effects:[],cooldown:30}]},
        {id:'bed',label:'Cama',interactions:[{id:'sleep',label:'Dormir',work:8,requires:[],gives:[],effects:[{attribute:'energy',delta:800}],cooldown:0}]}],
      autonomy:[{attribute:'energy',below:200,objectType:'bed',interaction:'sleep',priority:60}]};
    scene.objects=[{id:'crop-1',type:'crop',x:8,y:5},{id:'bed-1',type:'bed',x:2,y:8}];
  }
  if(template==='rpg'||template==='adventure'){
    w.rules={schemaVersion:1,attributes:[],objectTypes:[{id:'chest',label:'Baú',interactions:[{id:'open',label:'Abrir',work:1,requires:[],gives:[{item:'key',count:1}],effects:[],cooldown:100000}]}],autonomy:[]};
    scene.objects=[{id:'chest-1',type:'chest',x:8,y:5}];
    scene.entities.push({id:'npc-1',name:'Morador',x:6,y:3,eventId:'boas-vindas'});
  }
  return validateWorkspace(w);
}
