import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lodForScale,groundPaintScale,LOD_SCALES,pieceBytes,GROUND_BUDGET,trimPlan,warmOrder} from '../packages/core/ground-lod.ts';

test('escala da vista vira LOD quantizado 1, 1/2, 1/4, 1/8',()=>{
  assert.equal(lodForScale(1),0);
  assert.equal(lodForScale(2),0);
  assert.equal(lodForScale(.6),1);
  /* Ilha inteira em 1920px: 192 células × 48px = 9216px de mapa. */
  assert.equal(lodForScale(1920/9216),2);
  assert.equal(lodForScale(.1),3);
  assert.equal(lodForScale(0),0);
  assert.deepEqual([...LOD_SCALES],[1,.5,.25,.125]);
});

test('histerese: zoom parado na fronteira não troca de nível',()=>{
  assert.equal(lodForScale(.7,0),0);
  assert.equal(lodForScale(.6,0),1);
  assert.equal(lodForScale(.8,1),1);
  assert.equal(lodForScale(.9,1),0);
  assert.equal(lodForScale(.17,2),2);
  assert.equal(lodForScale(.15,2),3);
  assert.equal(lodForScale(.21,3),3);
  assert.equal(lodForScale(.23,3),2);
});

test('salto de zoom por mais de uma faixa troca na hora, sem ficar borrado',()=>{
  /* Vista distante (1/4 ou 1/8) direto para perto: nível cheio já. */
  assert.equal(lodForScale(.75,2),0);
  assert.equal(lodForScale(.75,3),0);
  assert.equal(lodForScale(1,3),0);
  assert.equal(lodForScale(.4,3),1);
  /* E o contrário: de perto direto para a ilha inteira. */
  assert.equal(lodForScale(.2,0),2);
  assert.equal(lodForScale(.1,0),3);
  assert.equal(lodForScale(.1,1),3);
});

test('vista próxima pinta na escala da tela, não estica tile de 48px',()=>{
  /* Zoom normal do jogo: célula de 56px sobre tile de 48px. */
  assert.equal(groundPaintScale(56/48,0),1.5);
  /* Título em 1920px: recorte de 30 células, célula de 64px. */
  assert.equal(groundPaintScale(64/48,0),1.5);
  assert.equal(groundPaintScale(.8,0),1);
  assert.equal(groundPaintScale(1,0),1);
  assert.equal(groundPaintScale(1.51,0),2);
  assert.equal(groundPaintScale(4,0),2,'teto de 2x');
  assert.equal(groundPaintScale(0,0),1);
  /* Vista distante continua no LOD, sem supersample. */
  assert.equal(groundPaintScale(.6,1),.5);
  assert.equal(groundPaintScale(.21,2),.25);
  assert.equal(groundPaintScale(.1,3),.125);
  // Pixel art stays native at any close zoom/DPR; distant LOD is unchanged.
  for(const scale of [.8,1,1.17,1.35,1.5,2,4])assert.equal(groundPaintScale(scale,0,true),1);
  assert.equal(groundPaintScale(.6,1,true),.5);
  assert.equal(groundPaintScale(.21,2,true),.25);
});

test('bytes do pedaço: terra+água, CPU+cópia GPU, máscaras só CPU',()=>{
  const full=pieceBytes(16,16,48,0,true,2*26*26);
  assert.equal(full,768*768*4*2*2+2*26*26*4);
  const quarter=pieceBytes(16,16,48,2,true,2*26*26);
  assert.equal(quarter,192*192*4*2*2+2*26*26*4);
  /* Sem água, metade das imagens. */
  assert.equal(pieceBytes(16,16,48,0,false),768*768*4*2);
  /* Supersample de perto entra na conta: 1,5x tem 2,25x os pixels. */
  assert.equal(pieceBytes(16,16,48,0,true,0,1.5),1152*1152*4*2*2);
});

test('ilha inteira em 1/4 cabe no teto; cheia estouraria várias vezes',()=>{
  const pieces=119,masks=2*26*26;
  const lodCpu=pieces*192*192*4*2;
  assert.ok(lodCpu<36*1024*1024,`CPU em 1/4: ${(lodCpu/1048576).toFixed(1)} MB`);
  assert.ok(pieces*pieceBytes(16,16,48,2,true,masks)<GROUND_BUDGET);
  assert.ok(pieces*pieceBytes(16,16,48,0,true,masks)>GROUND_BUDGET*4);
});

test('teto duro despeja LRU sem parar no recente, protegendo só a tela',()=>{
  const entries=[
    {key:'tela',bytes:50,protected:true},
    {key:'recente',bytes:40},
    {key:'velho',bytes:40},
    {key:'novo',bytes:40},
  ];
  /* 170 no total, teto 100: sai o recente primeiro (é o LRU), depois o velho. */
  assert.deepEqual(trimPlan(entries,170,100),['recente','velho']);
  /* Folga para o que vai nascer conta no teto. */
  assert.deepEqual(trimPlan(entries,90,100,30),['recente']);
  /* Tela protegida sozinha pode passar do teto; todo o resto sai. */
  assert.deepEqual(trimPlan(entries,170,40),['recente','velho','novo']);
  assert.deepEqual(trimPlan(entries,80,100),[]);
});

test('aquecimento vai primeiro para onde a câmera está indo',()=>{
  const ring=[{cx:0,cy:1},{cx:2,cy:1},{cx:1,cy:0},{cx:1,cy:2}];
  const view={x:16,y:16,w:16,h:16};
  assert.equal(warmOrder(ring,view,16,{x:1,y:0})[0].cx,2);
  assert.equal(warmOrder(ring,view,16,{x:0,y:-1})[0].cy,0);
  assert.equal(warmOrder(ring,view,16)[0].cx,0);
});

test('speculative warming never evicts held chunks; geometry is cached separately',()=>{
  const source=readFileSync(new URL('../packages/runtime-phaser/ground-cache.ts',import.meta.url),'utf8');
  const warming=source.slice(source.indexOf('export function warmGround'),source.indexOf('const colours='));
  assert.doesNotMatch(warming,/trim\(lastShown,room\)/);
  assert.match(warming,/totalHeld\(\)\+room>GROUND_BUDGET/);
  assert.match(source,/const cropSets=new WeakMap/);
  assert.match(source,/set\.pieces\.size>=256/);
});
