import test from 'node:test';
import assert from 'node:assert/strict';
import {OcclusionFade} from '../packages/core/occlusion-fade.ts';

test('entrar atrás desce suave até o alvo, sem salto num quadro só',()=>{
  const fade=new OcclusionFade();
  assert.equal(fade.alpha('arvore',.55,0),1);
  const steps=[16,32,48,80,120,200].map(now=>fade.alpha('arvore',.55,now));
  for(let i=1;i<steps.length;i++)assert.ok(steps[i]<steps[i-1],'descendo: '+steps.join(','));
  assert.ok(steps[0]>.85,'primeiro quadro mal sai do opaco');
  assert.ok(Math.abs(steps.at(-1)!-.55)<.02,'aos 200 ms está quase no alvo');
  assert.equal(fade.alpha('arvore',.55,600),.55,'assenta exatamente no alvo');
  assert.equal(fade.busy(600),false);
});

test('sair de trás volta suave até opaco',()=>{
  const fade=new OcclusionFade();
  fade.alpha('casa',.45,0);fade.alpha('casa',.45,1000);
  assert.equal(fade.alpha('casa',1,1000),.45);
  const meio=fade.alpha('casa',1,1060);
  assert.ok(meio>.45&&meio<1,'no caminho de volta: '+meio);
  assert.equal(fade.busy(1060),true,'ainda andando: quem desenha não pode pular o quadro');
  assert.equal(fade.alpha('casa',1,2000),1);
  assert.equal(fade.busy(2000),false);
});

test('quadro longo não passa do alvo, e o ritmo não depende do fps',()=>{
  const lento=new OcclusionFade(),rapido=new OcclusionFade();
  lento.alpha('a',.55,0);rapido.alpha('a',.55,0);
  assert.ok(lento.alpha('a',.55,5000)>=.55,'nunca abaixo do alvo');
  for(let now=8;now<=200;now+=8)rapido.alpha('a',.55,now);
  const umQuadro=new OcclusionFade();umQuadro.alpha('a',.55,0);
  assert.ok(Math.abs(rapido.alpha('a',.55,200)-umQuadro.alpha('a',.55,200))<.001,
    '200 ms em quadros de 8 ms ou num quadro só chegam ao mesmo lugar');
});

test('objeto fora de tela não segura o redesenho para sempre',()=>{
  const fade=new OcclusionFade();
  fade.alpha('longe',.55,0);fade.alpha('longe',.55,16);
  assert.equal(fade.busy(16),true);
  assert.equal(fade.busy(5000),false);
});

import {isTreeProp,pointInBounds,occluderTarget,actorBehindTree,HOVER_TREE_ALPHA} from '../packages/core/occlusion-fade.ts';

test('árvore é alta e cortável, da categoria árvore, ou com fruta',()=>{
  assert.equal(isTreeProp({h:3,tags:['cortavel']}),true);
  assert.equal(isTreeProp({h:2,category:'arvore'}),true);
  assert.equal(isTreeProp({h:2,category:'Árvore frutífera'}),true);
  assert.equal(isTreeProp({h:1,fruit:{}}),true);
  assert.equal(isTreeProp({h:1,tags:['cortavel']}),false,'arbusto baixo não esconde ninguém');
  assert.equal(isTreeProp({h:3,category:'pedra'}),false);
  assert.equal(isTreeProp({h:3}),false);
  assert.equal(isTreeProp({h:3,id:'laranjeira',name:'Laranjeira'}),true,'árvore pelo nome, sem tag nem categoria');
  assert.equal(isTreeProp({h:1,id:'laranjeira'}),false,'baixa continua não escondendo');
});

test('mouse por cima deixa a árvore bem transparente; escondendo, menos',()=>{
  assert.equal(occluderTarget(true,false),HOVER_TREE_ALPHA);
  assert.equal(occluderTarget(true,true),HOVER_TREE_ALPHA,'o mouse manda');
  assert.equal(occluderTarget(false,true),.55);
  assert.equal(occluderTarget(false,true,.45),.45,'construção esmaece mais');
  assert.equal(occluderTarget(false,false),1);
  assert.ok(HOVER_TREE_ALPHA<.55,'dá para ver quem está atrás');
});

test('clique atravessa a copa e chega no morador atrás da árvore',()=>{
  const bounds={left:9,top:7,w:3,bottom:11}; // árvore com base em y=10
  const mira={id:'mira',x:10,y:9.2},lino={id:'lino',x:10.1,y:8.4},longe={id:'longe',x:14,y:9};
  // Clique na copa, acima da cabeça da Mira: ainda é ela.
  assert.equal(actorBehindTree([mira,lino,longe],{x:10.5,y:8.6},bounds,10)?.id,'mira');
  // Clique fora da árvore não atravessa nada.
  assert.equal(actorBehindTree([mira],{x:8,y:9},bounds,10),undefined);
  // Morador na frente da base não está atrás: o clique é da árvore.
  assert.equal(actorBehindTree([{id:'frente',x:10,y:10.6}],{x:10.5,y:10.4},bounds,10),undefined);
  // Copa mais alta, ainda na coluna dela: o morador tem prioridade.
  assert.equal(actorBehindTree([mira],{x:10.5,y:7.8},bounds,10)?.id,'mira');
  // Coluna errada: ninguém atrás daquele pedaço de copa.
  assert.equal(actorBehindTree([mira],{x:9.2,y:8.6},bounds,10),undefined);
  assert.equal(pointInBounds({x:9,y:7},bounds),true);
  assert.equal(pointInBounds({x:12,y:9},bounds),false);
});
