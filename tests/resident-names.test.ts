import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from './fixtures/island-game.ts';
import {Game} from '../packages/core/game.ts';

// O nome padrão exibido pode mudar (Noah virou Conélio em 30/12/2026 e
// Lino virou Tavares em 31/12/2026, em homenagem ao raposo Tavares) sem
// trocar o ID interno nem sobrescrever o nome que o jogador escolheu: o save
// guarda só o nome personalizado, por ID, e o padrão vem do cadastro atual.
const make=(defaultName:string,saved?:never,id='noah')=>{
  const w=newGame('blank','Vila',20,14);
  w.project.scene.entities=[
    {id:'player',name:'Jogador',x:2,y:2},
    {id,name:defaultName,model:id,x:5,y:4}];
  w.project.characters=[{id,name:defaultName,speed:5,scale:1}] as never;
  w.project.settings={...w.project.settings,control:'none'} as typeof w.project.settings;
  return {w,g:new Game(w.project,w.rules,saved,()=>0)};
};
const shown=(g:Game,id='noah')=>g.characters().find(c=>c.id===id)?.name;

test('jogo novo mostra o nome padrão atual, com o ID interno antigo',()=>{
  const {g}=make('Conélio');
  assert.equal(shown(g),'Conélio');
});

test('save antigo sem nome personalizado adota o nome padrão novo',()=>{
  const {g:old}=make('Noah');
  const saved=JSON.parse(JSON.stringify(old.save()));
  assert.equal(saved.names,undefined,'sem renomear, nada de nome vai para o save');
  const {g}=make('Conélio',saved);
  assert.equal(shown(g),'Conélio');
});

test('nome escolhido pelo jogador sobrevive à troca do padrão e ao save',()=>{
  const {g:old}=make('Noah');
  old.rename('noah','Cenoura');
  const saved=JSON.parse(JSON.stringify(old.save()));
  assert.deepEqual(saved.names,{noah:'Cenoura'},'o save guarda o nome pelo ID, não pelo padrão');
  const {g}=make('Conélio',saved);
  assert.equal(shown(g),'Cenoura','o padrão novo não sobrescreve o nome do jogador');
  g.rename('noah','');
  assert.equal(shown(g),'Conélio','apagar o nome volta ao padrão atual, não ao antigo');
});

test('Tavares mantém o ID interno lina e o save antigo adota o padrão novo',()=>{
  const {g:old}=make('Lino',undefined,'lina');
  const saved=JSON.parse(JSON.stringify(old.save()));
  const {g}=make('Tavares',saved,'lina');
  assert.equal(shown(g,'lina'),'Tavares');
  g.rename('lina','');
  assert.equal(shown(g,'lina'),'Tavares','apagar o nome volta a Tavares, não a Lino');
});
