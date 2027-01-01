/** Template de gênero Colônia: um jogo inteiro em dados, que se joga de verdade. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {genreWorkspace,genres} from '../packages/core/genres.ts';
import {validateWorkspace} from '../packages/core/authoring.ts';
import {Game} from '../packages/core/game.ts';

const run=(g:Game,n:number,until:()=>boolean=()=>false)=>{let i=0;for(;i<n&&!until();i++)g.tick();return i;};
const play=(id:(typeof genres)[number]['id']='colonia')=>{
  const w=genreWorkspace(id,'Minha Colônia');return {w,g:new Game(w.project,w.rules)};
};
const bag=(g:Game,id:string)=>g.sim.agentsView[id]?.inventory??{};
const cond=(g:Game,id:string)=>g.sim.condition(id)!;

test('o template Colônia é um jogo válido, com jogador, moradores, chão e regras',()=>{
  const w=genreWorkspace('colonia','Minha Colônia');
  assert.deepEqual(validateWorkspace(JSON.parse(JSON.stringify(w))),w,'sobrevive a ir e voltar em JSON');
  const scene=w.project.scene;
  assert.equal(scene.width,20);assert.equal(scene.height,12);
  assert.equal(scene.entities[0].id,'voce','o primeiro personagem é o jogador');
  assert.deepEqual(scene.entities.map(e=>e.id),['voce','bia','teo']);
  assert.equal(scene.objects?.length,7);
  assert.ok(w.rules.needs,'tem fome e sono');
  assert.ok(w.project.economy?.items.some(i=>i.id==='erva'),'a erva é item de verdade');
  assert.ok(w.recipes.some(r=>r.id==='conversa-bia'),'a Bia tem o que dizer');
  assert.throws(()=>genreWorkspace('nao-existe' as never,'X'),/Gênero desconhecido/);
});

test('dá para jogar: o jogador colhe erva na moita e ela entra na bolsa',()=>{
  const {g}=play();
  assert.equal(g.playerId,'voce');
  g.useObject('voce','moita-1','colher');
  const n=run(g,80,()=>(bag(g,'voce').erva??0)>=2);
  assert.ok(n<80,'colheu em poucos turnos');
  assert.equal(bag(g,'voce').erva,2);
  assert.deepEqual(g.tasksOf('voce'),[],'a tarefa de uma vez só termina sozinha');
});

test('o morador cumpre a ordem: colhe erva e quebra pedra',()=>{
  const {g}=play();
  g.useObject('bia','moita-2','colher');
  run(g,200,()=>(bag(g,'bia').erva??0)>0);
  assert.ok((bag(g,'bia').erva??0)>0,'a Bia colheu');
  g.useObject('bia','rocha-2','quebrar');
  run(g,300,()=>(bag(g,'bia').pedra??0)>0);
  assert.equal(bag(g,'bia').pedra,1,'a Bia quebrou a pedra');
});

test('com sono, a moradora descansa na fogueira sem ninguém mandar',()=>{
  const {g}=play();
  g.sim.changeAttribute('bia','energy',100,false);
  assert.ok(cond(g,'bia').tired);
  const n=run(g,400,()=>cond(g,'bia').resting);
  assert.ok(n<400,'foi descansar sozinha');
  assert.ok(cond(g,'bia').resting);
});

test('com fome, a moradora colhe e come sozinha',()=>{
  const {g}=play();
  g.sim.changeAttribute('bia','food',150,false);
  const n=run(g,600,()=>!!g.sim.eating('bia')||cond(g,'bia').food>0.35);
  assert.ok(n<600,'resolveu a fome sozinha');
  assert.ok(!!g.sim.eating('bia')||cond(g,'bia').food>0.35);
});

test('a bancada faz a cesta com o que o jogador juntou, e a cesta vai para o estoque',()=>{
  const {g}=play();
  g.sim.changeItem('voce','erva',3);g.sim.changeItem('voce','pedra',1);
  g.useObject('voce','bancada','fazer-cesta');
  const n=run(g,200,()=>!g.tasksOf('voce').length);
  assert.ok(n<200,'a cesta ficou pronta');
  assert.equal(g.store?.warehouse.cesta,1,'a cesta foi para o estoque da colônia');
  assert.equal(bag(g,'voce').erva,0);assert.equal(bag(g,'voce').pedra,0,'os ingredientes foram gastos');
});

test('o mesmo começo dá o mesmo jogo: dois turnos iguais, dois saves iguais',()=>{
  const a=play().g,b=play().g;
  for(let i=0;i<150;i++){a.tick();b.tick();}
  assert.deepEqual(a.save(),b.save());
});
