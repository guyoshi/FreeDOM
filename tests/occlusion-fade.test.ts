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
