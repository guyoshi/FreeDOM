import test from 'node:test';
import assert from 'node:assert/strict';
import {BLOB_MASKS,blobVariant,canonicalMask,materialTile,parsePack,NEIGHBOUR} from '../packages/core/tileset-pack.ts';

test('eight neighbours reduce to 47 blob variants', () => {
  assert.equal(BLOB_MASKS.length, 47);
  assert.equal(blobVariant(0), 0);
  assert.equal(blobVariant(255), 46);
  // A corner without both sides does not create a new variant.
  assert.equal(canonicalMask(NEIGHBOUR.ne), 0);
  assert.equal(canonicalMask(NEIGHBOUR.n|NEIGHBOUR.ne|NEIGHBOUR.e), NEIGHBOUR.n|NEIGHBOUR.e|NEIGHBOUR.ne);
});

const pack = {
  format: 'freedom-tileset', version: 1, id: 'ilha', name: 'Ilha', tileSize: 48,
  character: {width: 32, height: 48},
  images: [
    {id: 'terreno', src: 'terreno.png', columns: 16, rows: 16},
    {id: 'props', src: 'props.png', columns: 8, rows: 8}
  ],
  materials: [
    {id: 'grama', name: 'Grama', image: 'terreno', priority: 10, variants: 0},
    {id: 'agua', name: 'Água', image: 'terreno', priority: 5, variants: 47, frames: 4, fps: 3, blocked: true}
  ],
  props: [
    {id: 'arvore', name: 'Árvore', image: 'props', x: 0, y: 0, w: 2, h: 3, footprint: {w: 1, h: 1}}
  ]
};

test('pack manifest parses, animates and rejects broken references', () => {
  const parsed = parsePack(pack);
  const water = parsed.materials[1];
  assert.equal(materialTile(water, 255, 0), 47 + 46);
  assert.equal(materialTile(water, 255, 1000), 47 + 3 * 47 + 46);
  assert.throws(() => parsePack({...pack, materials: [{...pack.materials[0], image: 'nada'}]}), /imagem não existe/);
  assert.throws(() => parsePack({...pack, materials: [{...pack.materials[0], variants: 999}]}), /não cabem/);
});
