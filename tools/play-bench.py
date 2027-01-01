"""Measures a real game in the player page (play.html): load time, frame times, memory and the
work counters of the engine (packages/core/perf.ts). Any .freedom.json can be measured, so the
same tool serves every island.

    .venv-benchmark\\Scripts\\python.exe tools\\play-bench.py --project Projects/<jogo>/<jogo>.freedom.json --gpu

--gpu shows a real window with the real video card (the creator's screen); without it the
browser runs hidden with software drawing, which is repeatable but says nothing about a GPU.
--dpr 2 simulates a screen scaled to 200% (the high-DPI case). --hold ArrowRight keeps a key
pressed during the measurement, to see the game with the camera moving.
"""
import argparse, json, platform, subprocess, time, urllib.parse, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
RECORDER="""() => {
  const b = window.__bench = {frames: [], raf: 0};
  const step = t => { b.frames.push(t); b.raf = requestAnimationFrame(step); };
  b.raf = requestAnimationFrame(step);
  return true;
}"""
STOPPER="""() => {
  const b = window.__bench;
  if (!b) return {missing: true, url: location.href, title: document.title, frames: 0, seconds: 0, fps: 0, avgMs: 0, p50: 0, p95: 0, p99: 0, max: 0};
  cancelAnimationFrame(b.raf);
  const f = b.frames, d = [];
  for (let i = 1; i < f.length; i++) d.push(f[i] - f[i - 1]);
  const s = d.slice().sort((a, c) => a - c), at = q => s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0;
  const span = f.length ? (f[f.length - 1] - f[0]) / 1000 : 0;
  return {frames: f.length, seconds: span, fps: span ? (f.length - 1) / span : 0,
    avgMs: d.length ? d.reduce((a, c) => a + c, 0) / d.length : 0,
    p50: at(.5), p95: at(.95), p99: at(.99), max: s.length ? s[s.length - 1] : 0};
}"""
def rate(before,after,name,seconds):
  return round((after.get(name,0)-before.get(name,0))/seconds,1) if seconds else 0
def main():
  p=argparse.ArgumentParser()
  p.add_argument("--project",required=True,help="caminho do .freedom.json, a partir da pasta do FreeDOM")
  p.add_argument("--seconds",type=float,default=8)
  p.add_argument("--port",type=int,default=5192)
  p.add_argument("--gpu",action="store_true")
  p.add_argument("--dpr",type=float,default=1)
  p.add_argument("--hold",default="",help="teclas mantidas durante a medição, separadas por vírgula")
  p.add_argument("--out",default="play-benchmark.json")
  p.add_argument("--executable")
  p.add_argument("--keep-title",action="store_true",help="não sai da tela de título (mede só o boot)")
  a=p.parse_args()
  project=Path(a.project)
  if not (ROOT/project).exists():raise SystemExit("Projeto não encontrado: "+str(project))
  url=f"http://127.0.0.1:{a.port}"
  asked=str(project).replace("\\","/")
  proc=subprocess.Popen(["node",str(ROOT/"node_modules/vite/bin/vite.js"),"--host","127.0.0.1","--port",str(a.port),"--strictPort"],
    cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
  try:
    for _ in range(120):
      try:
        urllib.request.urlopen(url+"/play.html",timeout=1);break
      except OSError:time.sleep(.25)
    else:raise RuntimeError("O servidor do jogo não abriu")
    with sync_playwright() as pw:
      args=["--autoplay-policy=no-user-gesture-required","--enable-precise-memory-info"]
      if a.gpu:args+=["--ignore-gpu-blocklist","--enable-gpu"]
      else:args+=["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"]
      if platform.system()=="Linux":args+=["--no-sandbox"]
      launch={"headless":not a.gpu,"args":args}
      if a.executable:launch["executable_path"]=a.executable
      browser=pw.chromium.launch(**launch)
      page=browser.new_context(viewport={"width":1920,"height":1080},device_scale_factor=a.dpr).new_page()
      page.set_default_timeout(180000)
      errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
      t0=time.time();page.goto(url+"/play.html?projeto="+urllib.parse.quote(asked))
      page.wait_for_function("() => !document.querySelector('.game-loading')")
      booted=time.time()-t0
      renderer=page.evaluate("""() => { const g = document.createElement('canvas').getContext('webgl'),
        i = g && g.getExtension('WEBGL_debug_renderer_info'); return i ? g.getParameter(i.UNMASKED_RENDERER_WEBGL) : '?'; }""")
      # The file itself, read and decoded: how much the game must swallow before it starts.
      read=page.evaluate("""async (path) => { const t0 = performance.now(); const r = await fetch(path);
        const text = await r.text(); const t1 = performance.now(); JSON.parse(text); const t2 = performance.now();
        return {bytes: text.length, fetchMs: t1 - t0, parseMs: t2 - t1}; }""","/"+asked)
      if not a.keep_title:
        # A tela de título tem fases (chuva, entrada, corte) e os botões aparecem e somem; além
        # disso o desenho e o carregamento cobrem o ponteiro. Em vez de um clique só, clica pelo
        # próprio botão e tenta de tempos em tempos até o jogo abrir.
        # O clique é feito no próprio elemento, e não pelo ponteiro: o desenho e o carregamento
        # ficam por cima e o clique de tela ficava esperando até estourar o tempo. A introdução
        # (corte) sai com um clique na camada dela, que é quem escuta o "Pular".
        press="""() => {
            const skip = [...document.querySelectorAll('button')].find(x => (x.textContent||'').includes('Pular'));
            if (skip) { skip.click(); return 'pular'; }
            const main = document.querySelector('.title-btn.main');
            if (main && !window.__benchStarted) { window.__benchStarted = true; main.click(); return 'novo jogo'; }
            const intro = document.querySelector('.intro-layer');
            if (intro) { intro.click(); return 'pular introducao'; }
            return ''; }"""
        # O "Novo jogo" é apertado uma vez, com clique de verdade (forçado por cima do desenho e
        # do carregamento): o clique dado de dentro da página não é um gesto do jogador e o jogo
        # não abre com ele. No jogo com escolha de ilha, "Começar" confirma o novo jogo; depois de
        # carregar, "Pular" fecha a introdução.
        def tap(selector,contains=None):
          # A tela de título tem fases e a 200% o desenho é lento: o botão some e volta, e um
          # locator do Playwright fica esperando ele "parar" até estourar o tempo. Então a caixa
          # do botão é lida na hora e o clique é de mouse de verdade no meio dela.
          try:
            box=page.evaluate("""([sel,text]) => { const list=[...document.querySelectorAll(sel)];
              const e=text?list.find(b=>(b.textContent||'').includes(text)):list[0]; if(!e) return null;
              const r=e.getBoundingClientRect(); if(!r.width||!r.height) return null;
              const s=getComputedStyle(e); if(s.visibility==='hidden'||s.display==='none'||Number(s.opacity)<.05) return null;
              return {x:r.x+r.width/2,y:r.y+r.height/2}; }""",[selector,contains])
            if not box:return False
            page.mouse.click(box["x"],box["y"]);return True
          except Exception:return False
        open_js="() => typeof window.freedomPerf === 'function' && (window.freedomPerf().worldListings||0) > 0 && !document.querySelector('.game-loading') && !document.querySelector('.intro-layer')"
        page.wait_for_timeout(2500)
        deadline=time.time()+80
        while time.time()<deadline:
          # Contadores existem já na introdução: o jogo só está aberto quando o mundo começa a ser
          # entregue à tela (worldListings > 0), o carregamento saiu e a introdução também.
          if page.evaluate(open_js):break
          # 1) "Novo jogo" abre a escolha de ilha (diálogo): "Começar" é quem abre o jogo.
          if tap('button','Começar'):
            page.wait_for_timeout(1200);continue
          # 2) O título ainda está na frente: "Novo jogo" com clique de verdade (o botão pode não
          #    estar pronto no primeiro instante, então tenta de novo a cada volta).
          if page.evaluate("() => !!document.querySelector('.title-btn.main') && !document.querySelector('.game-loading')"):
            tap(".title-btn.main");page.wait_for_timeout(1500);continue
          # 3) Projetos sem o diálogo vão direto para a introdução, que sai com "Pular".
          if not tap('button','Pular'):
            page.evaluate("() => { const i = document.querySelector('.intro-layer'); if (i) i.click(); }")
          page.wait_for_timeout(1200)
        try:
          page.wait_for_function(open_js,timeout=90000)
        except Exception as e:
          state=page.evaluate("""() => ({title: !!document.querySelector('.title-screen'),
            intro: !!document.querySelector('.intro-layer'),
            loading: !!document.querySelector('.game-loading'),
            buttons: [...document.querySelectorAll('button')].map(b => (b.textContent||'').trim().slice(0, 24)).slice(0, 14),
            perf: typeof window.freedomPerf === 'function' ? {worldListings: window.freedomPerf().worldListings,
              draws: window.freedomPerf().draws} : null})""")
          print('ESTADO DA TELA:', json.dumps(state, ensure_ascii=False), flush=True)
          raise
        page.wait_for_timeout(2500)
      before=page.evaluate("() => window.freedomPerf ? window.freedomPerf() : null")
      keys=[k.strip() for k in a.hold.split(",") if k.strip()]
      for key in keys:page.keyboard.down(key)
      page.evaluate(RECORDER);page.wait_for_timeout(a.seconds*1000);frames=page.evaluate(STOPPER)
      for key in keys:page.keyboard.up(key)
      after=page.evaluate("() => window.freedomPerf ? window.freedomPerf() : null")
      if not before or not after:raise RuntimeError("O jogo não expôs os contadores (window.freedomPerf)")
      if frames.get("missing"):raise RuntimeError("A página recomeçou durante a medição (%s, %s) %s"%(frames.get("url"),frames.get("title"),errors))
      s=frames["seconds"] or 1
      draws=max(1,after["draws"]-before["draws"])
      result={"project":asked,"os":platform.platform(),"browser":browser.version,"renderer":renderer,"gpuRequested":a.gpu,
        "screen":{"viewport":[1920,1080],"devicePixelRatio":a.dpr},"bootSeconds":round(booted,2),"projectFile":read,
        "frames":{k:(round(v,2) if isinstance(v,float) else v) for k,v in frames.items()},
        "perSecond":{name:rate(before,after,name,s) for name in ["draws","repaints","signatureChars","charactersListed",
          "worldListings","worldItems","worldItemsMade","marksListed","spritesTouched","propsScanned","groundPainted","groundWaterPainted","simCopies",
          "treesScanned","fruitSlots","pathCalls","pathCells"]},
        "perDraw":{"signatureChars":round((after["signatureChars"]-before["signatureChars"])/draws,1),
          "characters":round((after["charactersListed"]-before["charactersListed"])/draws,1)},
        "memory":{"heapMB":round((after.get("heap") or 0)/1048576,1),"groundMB":round(after["groundBytes"]/1048576,1),
          "groundPeakMB":round(after["groundPeakBytes"]/1048576,1),"groundPiecesKept":after["groundKept"],
          "canvasMegapixels":round(after["canvases"]/1e6,1)},
        "screenKeeps":after.get("stage"),"errors":errors}
      Path(a.out).write_text(json.dumps(result,indent=2),encoding="utf-8")
      print(json.dumps(result,indent=2,ensure_ascii=False),flush=True)
      browser.close()
  finally:
    proc.terminate()
    try:proc.wait(timeout=10)
    except subprocess.TimeoutExpired:proc.kill()
if __name__=="__main__":main()
