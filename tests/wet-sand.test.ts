import test from 'node:test';
import assert from 'node:assert/strict';
import {wetSandAlpha,waterDistances,tideLevel,tideStep,isSandRef} from '../packages/core/wet-sand.ts';

const areia=(sea:number,tide:number,river=Infinity)=>wetSandAlpha({sand:true,sea,river,tide});

test('areia colada no mar é a mais molhada e desvanece em 1–2 células',()=>{
  const colada=areia(1,0),segunda=areia(2,0),terceira=areia(3,0),longe=areia(6,0);
  assert.ok(colada>segunda&&segunda>terceira,'perto molha mais: '+[colada,segunda,terceira].join(','));
  assert.ok(colada>.15&&colada<.4,'véu visível sem apagar a textura: '+colada);
  assert.ok(terceira<.02,'na terceira célula já quase secou');
  assert.equal(longe,0);
});

test('maré baixa alarga e escurece; maré alta encolhe e clareia',()=>{
  assert.ok(areia(1,0)>areia(1,1),'colada na água, a baixa escurece mais');
  assert.ok(areia(2,0)>.05,'na baixa a segunda célula ainda está molhada');
  assert.equal(areia(2,1),0,'na alta a faixa encolhe para a areia colada na espuma');
  assert.ok(areia(1,1)>0,'na alta ainda sobra a faixa fina junto à espuma');
});

test('fora da areia é zero, margem de rio molha mais fraco, força 0 desliga',()=>{
  assert.equal(wetSandAlpha({sand:false,sea:1,river:1,tide:0}),0);
  const rio=areia(Infinity,0,1);
  assert.ok(rio>0&&rio<areia(1,0)/2,'rio molha, mas bem menos que o mar: '+rio);
  assert.equal(wetSandAlpha({sand:true,sea:1,river:Infinity,tide:0,strength:0}),0);
  assert.ok(Math.abs(wetSandAlpha({sand:true,sea:1,river:Infinity,tide:0,strength:.5})-areia(1,0)/2)<1e-9);
  assert.equal(isSandRef('ilha:areia'),true);
  assert.equal(isSandRef('ilha:sand'),true);
  assert.equal(isSandRef('ilha:grama'),false);
  assert.equal(isSandRef(''),false);
});

test('distâncias separam mar e rio e contam em células',()=>{
  // Mar à esquerda, areia no meio, rio à direita.
  const grid=['p:agua','p:areia','p:areia','p:rio'];
  const kind=(ref:string)=>ref.endsWith(':agua')?'sea' as const:ref.endsWith(':rio')?'river' as const:undefined;
  const {sea,river}=waterDistances(grid,4,1,kind);
  assert.deepEqual([...sea],[0,1,2,3]);
  assert.deepEqual([...river],[3,2,1,0]);
});

test('maré visual anda em degraus lentos e volta ao começo do ciclo',()=>{
  const periodo=120_000;
  assert.equal(tideStep(0,periodo),0);
  assert.equal(tideStep(periodo/16-1,periodo),0,'dentro do degrau nada muda');
  assert.equal(tideStep(periodo/16,periodo),1);
  assert.equal(tideStep(periodo,periodo),0,'ciclo fechado');
  assert.ok(tideLevel(0,periodo)<.1,'começa perto da maré baixa');
  assert.ok(tideLevel(periodo/2,periodo)>.9,'meio ciclo depois está na alta');
  assert.equal(tideLevel(1000,periodo),tideLevel(2000,periodo),'mesmo degrau, mesmo nível');
});
