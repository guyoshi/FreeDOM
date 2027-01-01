import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';

/** O pacote do jogador é medido em docs/PERFORMANCE.md; este teste guarda a escolha do
 *  renderizador, que é o maior pedaço e a maior economia já medida. */
test('o renderizador usa o pacote já minificado do Phaser',()=>{
  const cfg=readFileSync('vite.config.mjs','utf8');
  assert.match(cfg,/phaser\.esm\.min\.js/,'o build precisa apontar para o Phaser já minificado (docs/PERFORMANCE.md)');
  assert.ok(existsSync('node_modules/phaser/dist/phaser.esm.min.js'),'o pacote minificado precisa existir');
  assert.match(cfg,/node_modules\/phaser/,'o renderizador continua no pedaço próprio (cache)');
});
