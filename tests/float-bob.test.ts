import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {floatBob,afloatVisible} from '../packages/core/float-bob.ts';

/** O maior sobe-e-desce (em células) e a maior inclinação (em radianos)
 *  ao longo de um minuto de quadros. */
const extremes=(wind:number|undefined)=>{
  let dy=0,angle=0;
  for(let now=0;now<60000;now+=16){
    const bob=floatBob(now,wind);
    dy=Math.max(dy,Math.abs(bob.dy));angle=Math.max(angle,Math.abs(bob.angle));
  }
  return {dy,angle};
};

test('em calmaria o barco sobe e desce cerca de 0,06 célula, bem visível',()=>{
  const calm=extremes(0);
  assert.ok(calm.dy>.055&&calm.dy<=.0601,'amplitude na calmaria: '+calm.dy);
});

test('o balanço cresce com o vento até cerca de 0,12 célula na tempestade',()=>{
  const breeze=extremes(.6),storm=extremes(1);
  assert.ok(breeze.dy>.09&&breeze.dy<=.0961,'amplitude com vento: '+breeze.dy);
  assert.ok(storm.dy>.115&&storm.dy<=.1201,'amplitude na tempestade: '+storm.dy);
  assert.ok(extremes(2).dy<=.1201,'vento além do teto não passa de 0,12');
});

test('inclina de leve, mais com vento, defasado do sobe-e-desce',()=>{
  assert.ok(extremes(0).angle<=.0121,'inclinação na calmaria: '+extremes(0).angle);
  const storm=extremes(1);
  assert.ok(storm.angle>.035&&storm.angle<=.0371,'inclinação na tempestade: '+storm.angle);
  /* No topo da subida a inclinação não está no máximo: são ondas de
     períodos diferentes, como nos props que flutuam. */
  const top=floatBob(700*Math.PI/2,1);
  assert.ok(Math.abs(top.dy)>.119,'no topo da subida: '+top.dy);
  assert.ok(Math.abs(top.angle)<.037*.9,'inclinação fora do pico no topo: '+top.angle);
});

test('o balanço é suave quadro a quadro, sem salto',()=>{
  for(let now=0;now<20000;now+=16){
    const step=Math.abs(floatBob(now+16,1).dy-floatBob(now,1).dy);
    assert.ok(step<.003,'salto de '+step+' célula num quadro');
  }
});

test('sem vento dado o barco fica parado: é o movimento reduzido',()=>{
  for(const now of [0,500,1234,60000])assert.deepEqual(floatBob(now,undefined),{dy:0,angle:0});
});

test('barco na vista conta para redesenhar; fora da vista, não',()=>{
  const view={x:10,y:10,w:20,h:12};
  const shore={x:15,y:12,w:2,h:3},guest={x:25,y:18,w:2,h:2};
  assert.equal(afloatVisible([shore],view),true,'barco da margem dentro da vista');
  assert.equal(afloatVisible([guest],view),true,'barco do visitante dentro da vista');
  assert.equal(afloatVisible([{x:9,y:12,w:2,h:3}],view),true,'encostando na borda ainda aparece');
  assert.equal(afloatVisible([{x:60,y:60,w:2,h:3}],view),false,'longe da vista não repinta');
  assert.equal(afloatVisible([{x:15,y:40,w:2,h:3}],view),false,'abaixo da vista não repinta');
  assert.equal(afloatVisible([],view),false,'sem barco, sem redesenho extra');
});

test('o jogo redesenha com os barcos na vista e para no movimento reduzido',()=>{
  const sim=readFileSync(new URL('../packages/studio/sim-view.ts',import.meta.url),'utf8');
  assert.match(sim,/afloatVisible\(boats,view\)/,'breeze conta barco visível como coisa que se mexe');
  assert.match(sim,/playerPrefs\(\)\.motion\?\[shoreBoat\(\),guestBoat\(\)\]/,'os dois barcos entram, só com movimento ligado');
  assert.match(sim,/wind:playerPrefs\(\)\.motion\?windOf\(g\.weather\):undefined/,'movimento reduzido não manda vento ao desenho');
  assert.match(sim,/extras:\[shoreBoat\(\),guestBoat\(\)\]/,'barco da margem e do visitante são as imagens soltas');
});

test('a imagem solta balança e inclina nos dois caminhos de desenho',()=>{
  const canvas=readFileSync(new URL('../packages/studio/canvas.ts',import.meta.url),'utf8');
  assert.match(canvas,/const bob=floatBob\(performance\.now\(\),options\.wind,n\*2\)/);
  assert.match(canvas,/\.\.\.bob\.angle\?\{angle:bob\.angle,pivot\}:\{\}/,'lista do Phaser recebe inclinação e pivô');
  assert.match(canvas,/g\.rotate\(bob\.angle\)/,'canvas direto inclina igual');
});
