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
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w * t; c.height = h * t; return c; };
  const result = {pixels: [], cache: null};
  const compare = (a, b) => { const da = a.getContext('2d').getImageData(0, 0, a.width, a.height).data,
      db = b.getContext('2d').getImageData(0, 0, b.width, b.height).data;
    let differ = 0, worst = 0;
    for (let i = 0; i < da.length; i += 4) { const d = Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2]), Math.abs(da[i + 3] - db[i + 3]));
      if (d) { differ++; if (d > worst) worst = d; } }
    return {pixels: da.length / 4, differ, worst}; };
  for (const [name, area] of [['mar', seaAt], ['rio', riverAt]]) {
    for (const now of [0, 900, 1700]) {
      const {piece, whole, w, h} = crop(area), masks = {};
      const one = canvas(w, h), c1 = one.getContext('2d'); c1.imageSmoothingEnabled = false;
      drawGround(c1, project, piece, imageOf, now, [], {...whole});
      const two = canvas(w, h), c2 = two.getContext('2d'); c2.imageSmoothingEnabled = false;
      drawGround(c2, project, piece, imageOf, now, [], {...whole, part: 'water', masks});
      drawGround(c2, project, piece, imageOf, now, [], {...whole, part: 'land', masks});
      result.pixels.push({area: name, at: [area.x, area.y], now, ...compare(one, two)});
    }
    /* The cache: the water turns a page, the land stays the same picture. */
    const view = {x: area.x, y: area.y, w: area.size, h: area.size, scale: 1};
    const before = perfRead();
    const a = groundView(project, scene, imageOf, 0, [], view);
    const mid = perfRead();
    const b = groundView(project, scene, imageOf, 900, [], view);
    const after = perfRead();
    const same = a.pieces.map((p, i) => p.serial === b.pieces[i].serial).every(Boolean);
    const moved = a.pieces.filter((p, i) => p.water && p.waterSerial !== b.pieces[i].waterSerial).length;
    const wetted = a.pieces.filter(p => p.water).length;
    if (name === 'mar') result.cache = {pieces: a.pieces.length, withWater: wetted, landKeptSame: same, waterRepainted: moved,
      falls: mid.groundPainted - before.groundPainted, waterFalls: after.groundWaterPainted - mid.groundWaterPainted,
      bytesMB: Math.round(after.groundBytes / 1048576 * 10) / 10, peakMB: Math.round(after.groundPeakBytes / 1048576 * 10) / 10};
  }
  return result;
}"""
def main():
  p=argparse.ArgumentParser();p.add_argument("--project",required=True);p.add_argument("--port",type=int,default=5197);p.add_argument("--gpu",action="store_true");a=p.parse_args()
  project=Path(a.project)
  if not (ROOT/project).exists():raise SystemExit("Projeto não encontrado: "+str(project))
  url=f"http://127.0.0.1:{a.port}"
  proc=subprocess.Popen(["node",str(ROOT/"node_modules/vite/bin/vite.js"),"--host","127.0.0.1","--port",str(a.port),"--strictPort"],
    cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
  try:
    for _ in range(120):
      try:
        urllib.request.urlopen(url+"/play.html",timeout=1);break
      except OSError:time.sleep(.25)
    with sync_playwright() as pw:
      browser=pw.chromium.launch(headless=not a.gpu)
      page=browser.new_page();page.set_default_timeout(300000)
      errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
      page.goto(url+"/index.html")
      result=page.evaluate(CHECK,str(project).replace("\\","/"))
      bad=[r for r in result["pixels"] if r["differ"]]
      print(json.dumps({"ok":not bad and not errors,"diferencas":result["pixels"],"cache":result["cache"],"errors":errors},indent=2,ensure_ascii=False),flush=True)
      browser.close()
      if bad or errors:raise SystemExit(1)
  finally:
    proc.terminate()
    try:proc.wait(timeout=10)
    except subprocess.TimeoutExpired:proc.kill()
if __name__=="__main__":main()
