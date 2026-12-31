import test from 'node:test';
import assert from 'node:assert/strict';
import {seededRandom,UNSEEDED_SOURCES} from '../packages/core/rng.ts';

test('a mesma semente dá a mesma sequência; sementes diferentes dão mundos diferentes',()=>{
  const a=seededRandom(42),b=seededRandom(42),c=seededRandom(43);
  const seqA=Array.from({length:6},()=>a()),seqB=Array.from({length:6},()=>b()),seqC=Array.from({length:6},()=>c());
  assert.deepEqual(seqA,seqB,'mesma semente, mesma sequência');
  assert.notDeepEqual(seqA,seqC,'semente diferente, sequência diferente');
  assert.ok(seqA.every(v=>v>=0&&v<1),'sempre entre 0 e 1');
  assert.ok(new Set(seqA).size>=5,'sem repetição boba');
});

test('semente 0 não trava o sorteio e as fontes não semeadas estão declaradas',()=>{
  const z=seededRandom(0);
  const values=Array.from({length:5},()=>z());
  assert.ok(values.every(v=>v>=0&&v<1));
  assert.ok(UNSEEDED_SOURCES.includes('weather.ts'),'o clima é uma fonte ainda não semeada');
});
