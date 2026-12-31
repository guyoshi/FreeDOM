"""Confere que separar a água do terreno não muda um pixel do chão.

O chão é pintado de duas formas: numa imagem só (`drawGround` com tudo) e em duas camadas
(água por baixo, terra por cima), que é como o cache de pedaços guarda agora. Este teste pinta
as duas formas no mesmo pedaço do mapa, em instantes diferentes (para pegar as fases do brilho
da água), e compara pixel a pixel. Também confere que, quando a água muda de fase, o cache
pinta só a água e não a terra.

    .venv-benchmark\\Scripts\\python.exe tools\\ground-check.py --project Projects/island-demo/island-demo.freedom.json
"""
import argparse, json, subprocess, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
CHECK="""async (path) => {
  const raw = await (await fetch('/' + path)).json(), project = raw.project, scene = project.scene, t = scene.tileSize;
  const {drawGround, seaDepth} = await import('/packages/runtime-phaser/pack-ground.ts');
  const {groundView} = await import('/packages/runtime-phaser/ground-cache.ts');
  const {nestingOrder} = await import('/packages/core/organic-border.ts');
  const {perfRead} = await import('/packages/core/perf.ts');
  const packs = new Map((project.packs ?? []).map(p => [p.id, p]));
  const mat = ref => { const [pid, mid] = (ref ?? '').split(':'); return packs.get(pid)?.materials.find(m => m.id === mid); };
  const isWater = ref => !!mat(ref)?.blocked;
  const imgs = new Map(), wanted = new Set((project.packs ?? []).flatMap(p => p.images.map(i => i.src)));
  await Promise.all([...wanted].map(src => new Promise(done => { const im = new Image();
    im.onload = () => { imgs.set(src, im); done(); }; im.onerror = () => done(); im.src = src; })));
  const imageOf = src => imgs.get(src);
  const W = scene.width, H = scene.height, grid = scene.materials ?? [];
  const depth = seaDepth(grid, W, H, isWater);
  const land = [...new Set(grid.filter(r => r && !isWater(r)))];
  const order = nestingOrder(grid, W, H, land, isWater);
  /* A square of the map with plenty of sea and another with plenty of river. */
  const pick = (test) => { let best = 0, at = {x: 0, y: 0}, size = 40;
    for (let y = 0; y + size <= H; y += 8) for (let x = 0; x + size <= W; x += 8) {
      let n = 0; for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) if (test(grid[(y + dy) * W + x + dx])) n++;
      if (n > best) { best = n; at = {x, y}; } }
    return {...at, size, scored: best}; };
  const seaAt = pick(ref => isWater(ref) && !mat(ref)?.fresh), riverAt = pick(ref => !!mat(ref)?.fresh);
  const inside = (p, c) => p.x >= c.x && p.y >= c.y && p.x < c.x + c.size && p.y < c.y + c.size;
  const crop = (area) => {
    const w = area.size, h = area.size, left = area.x, top = area.y;
    const materials = [], overlays = [], deep = [];
    for (let y = top; y < top + h; y++) for (let x = left; x < left + w; x++) {
      materials.push(grid[y * W + x] ?? ''); overlays.push(scene.overlays?.[y * W + x] ?? ''); deep.push(depth[y * W + x]); }
    const curves = (scene.curves ?? []).filter(c => inside(c, area)).map(c => ({...c, x: c.x - left, y: c.y - top}));
    const reach = 4, paths = (scene.paths ?? []).filter(p => p.points.some(q => q.x >= left - reach && q.x <= left + w + reach && q.y >= top - reach && q.y <= top + h + reach))
      .map(p => ({...p, points: p.points.map(q => ({...q, x: q.x - left, y: q.y - top}))}));
    const piece = {...scene, id: scene.id + '#check', width: w, height: h, materials, overlays, curves, paths};
    return {piece, whole: {organic: true, order, depth: deep, left, top}, w, h, left, top};
  };
