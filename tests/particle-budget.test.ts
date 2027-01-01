import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PARTICLE_BUDGET,particleBudget,particleBudgetTotal,rainBurstCount} from '../packages/core/particle-budget.ts';

test('o orçamento de partículas tem teto por camada e um teto global que cabe tudo',()=>{
  const layers=Object.entries(PARTICLE_BUDGET.layers);
  for(const [name,n] of layers)assert.ok(Number.isInteger(n)&&n>0,'camada '+name+' precisa de um teto inteiro e positivo');
  const total=particleBudgetTotal();
  assert.equal(total,layers.reduce((s,[,n])=>s+n,0));
  assert.ok(total<=PARTICLE_BUDGET.global,'a soma das camadas ('+total+') tem de caber no teto global ('+PARTICLE_BUDGET.global+')');
  assert.equal(particleBudget('rain'),900);
  assert.equal(particleBudget('meadowBlades'),16000);
  assert.equal(particleBudget('ambientSpecks'),12000);
});

test('a chuva do Phaser respeita o teto de gotas vivas e o clima reduzido',()=>{
  const storm=rainBurstCount({intensity:1,storm:true,reduced:false,width:1920,height:1080});
  const rain=rainBurstCount({intensity:1,storm:false,reduced:false,width:1920,height:1080});
  assert.ok(storm>0&&rain>0&&storm>=rain,'tempestade não é mais fraca que chuva');
  assert.equal(rainBurstCount({intensity:0,storm:true,reduced:false,width:1920,height:1080}),0,'sem chuva, nenhuma gota');
  const reduced=rainBurstCount({intensity:1,storm:true,reduced:true,width:1920,height:1080});
  assert.ok(reduced<storm,'clima reduzido solta menos gotas');
  assert.ok(rainBurstCount({intensity:.5,storm:true,reduced:false,width:1920,height:1080})<storm,'chuva fraca solta menos que forte');
  for(const width of [640,1280,1920,2560,3840])for(const height of [360,720,1080,1440])
    for(const stormNow of [false,true])for(const reducedNow of [false,true])for(const fall of [1,1.6]){
      const count=rainBurstCount({intensity:1,storm:stormNow,reduced:reducedNow,width,height,fall});
      const live=count*(height+60)/(900*fall)/.03;
      assert.ok(live<=PARTICLE_BUDGET.layers.rain+1e-6,'gotas vivas '+live+' passaram do teto em '+width+'x'+height);
    }
  assert.ok(rainBurstCount({intensity:1,storm:true,reduced:false,width:1920,height:1080,fall:1.6})>=storm,'queda mais rápida não solta menos que antes');
});

test('o Phaser e a chuva de reserva usam o orçamento em vez de números soltos',()=>{
  const read=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8');
  const stage=read('../packages/runtime-phaser/stage-fx.ts');
  assert.match(stage,/PARTICLE_BUDGET\.layers\.ambientSpecks/);
  assert.match(stage,/PARTICLE_BUDGET\.layers\.meadowBlades/);
  assert.match(stage,/PARTICLE_BUDGET\.layers\.meteorSparks/);
  assert.match(stage,/rainBurstCount\(/);
  assert.doesNotMatch(stage,/slice\(0,12000\)|slice\(0,16000\)/);
  const fallback=read('../packages/studio/weather-fx.ts');
  assert.match(fallback,/PARTICLE_BUDGET\.layers\.fallbackStorm/);
  assert.match(fallback,/PARTICLE_BUDGET\.layers\.fallbackRain/);
});
