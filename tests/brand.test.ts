import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';

const entries = ['index.html', 'studio.html', 'game.html', 'sprites.html', 'projects.html', 'effects.html'];
const assets = [
  'public/favicon.svg',
  'public/favicon-32.png',
  'public/apple-touch-icon.png',
  'public/freedom-icon-512.png',
  'public/brand/freedom-mark.svg',
  'public/brand/freedom-logo-dark.svg',
  'public/brand/freedom-logo-light.svg',
  'public/brand/freedom-logo-animated.svg',
  'packages/brand/brand.css',
  'packages/brand/boot.ts',
  'docs/BRAND.md',
];

test('official FD brand assets exist', () => {
  for (const asset of assets) assert.ok(existsSync(asset), asset);
  const animated = readFileSync('public/brand/freedom-logo-animated.svg', 'utf8');
  assert.match(animated, /freedom-draw/);
  assert.match(animated, /Free/);
  assert.match(animated, /DOM/);
});

test('every entry opens with the animated logo and official favicon', () => {
  for (const entry of entries) {
    const html = readFileSync(entry, 'utf8');
    assert.match(html, /href="\/favicon\.svg"/, entry);
    assert.match(html, /id="freedom-boot"/, entry);
    assert.match(html, /src="\/brand\/freedom-logo-animated\.svg"/, entry);
    assert.match(html, /src="\/packages\/brand\/boot\.ts"/, entry);
    assert.match(html, /href="\/packages\/brand\/brand\.css"/, entry);
  }
});
