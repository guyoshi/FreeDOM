"""Fotos de aprovação do relevo com luz (normal maps), num jogo de verdade.

Abre o `play.html` com um projeto de sonda: uma cópia do `.freedom.json` do jogo gravada em
`backups/` (fora do Git) com a hora de início, o céu e o relevo escolhidos. Assim a cena é
repetível e o projeto do criador não é tocado. Tira a foto da tela inteira e, com `--json`,
guarda também os contadores do motor (quadros, memória, o que a tela guarda).

    .venv-benchmark\\Scripts\\python.exe tools\\relief-shots.py --project Projects/<jogo>/<jogo>.freedom.json \
        --hour 23 --weather clear --relief on --out fotos/noite-fogueira.png

--relief off desliga `settings.relief.enabled` na sonda: é o "antes" da comparação.
--weather rain|storm|clear mexe só nas chances do céu da sonda (o céu do jogo continua igual).
--dpr 2 mede a tela a 200%. --gpu usa a placa de verdade (janela); sem isso, desenho em software.
"""
import argparse, json, platform, subprocess, time, urllib.parse, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
RECORDER = """() => {
  const b = window.__bench = {frames: [], raf: 0};
  const step = t => { b.frames.push(t); b.raf = requestAnimationFrame(step); };
  b.raf = requestAnimationFrame(step);
  return true;
}"""
STOPPER = """() => {
  const b = window.__bench;
  if (!b) return {missing: true};
  cancelAnimationFrame(b.raf);
  const f = b.frames, d = [];
  for (let i = 1; i < f.length; i++) d.push(f[i] - f[i - 1]);
  const s = d.slice().sort((a, c) => a - c), at = q => s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0;
  const span = f.length ? (f[f.length - 1] - f[0]) / 1000 : 0;
  return {frames: f.length, seconds: span, fps: span ? (f.length - 1) / span : 0,
    avgMs: d.length ? d.reduce((a, c) => a + c, 0) / d.length : 0,
    p50: at(.5), p95: at(.95), p99: at(.99), max: s.length ? s[s.length - 1] : 0};
}"""


def probe(project: Path, hour: float, weather: str, relief: bool, out: Path, lamps: str = '', normal: str = '') -> Path:
    data = json.loads((ROOT / project).read_text(encoding='utf-8'))
    data['project']['routine'] = {'startHour': hour, 'dayLengthMs': 86400000}
    sky = data['project']['settings'].setdefault('sky', {})
    if weather != 'keep':
        rules = sky.setdefault('weather', {})
        odds = {'clear': (0, 0, 0), 'rain': (100, 0, 0), 'storm': (0, 100, 0)}[weather]
        for part in ('day', 'night'):
            rules[part] = {'rain': odds[0], 'storm': odds[1], 'cloudy': odds[2]}
    if lamps:
        # Uma luz posta à mão no mapa (o mesmo `scene.light` que o Estúdio usa): serve de lampião para
        # a foto de aprovação, já que a ilha ainda não tem poste nem fogueira acesa de início.
        pontos = []
        for item in lamps.split(';'):
            x, y, radius, color = item.split(',')
            pontos.append({'x': float(x), 'y': float(y), 'radius': int(radius), 'color': color})
        data['project']['scene']['light'] = {'ambient': '#ffffff', 'points': pontos}
    if not relief:
        cfg = data['project']['settings'].get('relief')
        if cfg:
            cfg['enabled'] = False
    if normal:
        # Troca o mapa normal de um material só na sonda (ex.: comparar a copa plana com a de relevo leve).
        cfg = data['project']['settings'].get('relief') or {}
        for material in cfg.get('materials', []):
            for escolha in normal.split(';'):
                nome, caminho = escolha.split('=')
                if material['id'] == nome:
                    material['normal'] = caminho
    target = ROOT / project.parent / 'backups' / ('sonda-' + out.stem + '.freedom.json')
    target.parent.mkdir(exist_ok=True)
    target.write_text(json.dumps(data), encoding='utf-8')
    return target


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--project', required=True)
    p.add_argument('--hour', type=float, default=12)
    p.add_argument('--weather', default='keep', choices=['keep', 'clear', 'rain', 'storm'])
    p.add_argument('--relief', default='on', choices=['on', 'off'])
    p.add_argument('--out', required=True, help='PNG da foto')
    p.add_argument('--json', help='guarda aqui os contadores medidos')
    p.add_argument('--seconds', type=float, default=4, help='espera antes da foto')
    p.add_argument('--port', type=int, default=5195)
    p.add_argument('--dpr', type=float, default=1)
    p.add_argument('--gpu', action='store_true')
    p.add_argument('--seed', default='7')
    p.add_argument('--lamp', default='', help='luz de teste na sonda: x,y,raio,cor;x,y,raio,cor')
    p.add_argument('--normal', default='', help='troca o mapa de um material na sonda: id=caminho;id=caminho')
    p.add_argument('--measure', type=float, default=0, help='segundos medindo quadros depois da foto')
    p.add_argument('--zoom', type=int, default=0, help='notas de roda para aproximar antes da foto')
    a = p.parse_args()
    project = Path(a.project)
    out = Path(a.out)
    if not out.is_absolute():
        out = ROOT / out
    out.parent.mkdir(parents=True, exist_ok=True)
    saida = probe(project, a.hour, a.weather, a.relief == 'on', out, a.lamp, a.normal)
    asked = str(saida.relative_to(ROOT)).replace('\\', '/')
    url = f'http://127.0.0.1:{a.port}'
    proc = subprocess.Popen(['node', str(ROOT / 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1',
                             '--port', str(a.port), '--strictPort'], cwd=ROOT,
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(160):
            try:
                urllib.request.urlopen(url + '/play.html', timeout=1)
                break
            except OSError:
                time.sleep(.25)
        else:
            raise RuntimeError('O servidor do jogo não abriu')
        tirar(a, project, asked, url, out)
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=10)
        except subprocess.TimeoutExpired:
            proc.kill()


def tirar(a, project: Path, asked: str, url: str, out: Path):
    with sync_playwright() as pw:
        args = ['--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info']
        args += ['--ignore-gpu-blocklist', '--enable-gpu'] if a.gpu else ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']
        if platform.system() == 'Linux':
            args += ['--no-sandbox']
        browser = pw.chromium.launch(headless=not a.gpu, args=args)
        page = browser.new_context(viewport={'width': 1920, 'height': 1080}, device_scale_factor=a.dpr).new_page()
        page.set_default_timeout(180000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        t0 = time.time()
        page.goto(url + '/play.html?projeto=' + urllib.parse.quote(asked) + '&seed=' + a.seed)
        page.wait_for_function("() => !document.querySelector('.game-loading')")
        booted = time.time() - t0

        def tap():
            """Clicks the next button that moves the page forward (island chooser, intro, new game).
            The click is done on the element itself: the loading veil and the intro layer sit over
            the pointer, and a real mouse click would wait for them to go away."""
            return page.evaluate("""() => {
              const b=[...document.querySelectorAll('button')];
              const alvo=b.find(x=>(x.textContent||'').includes('Come\\u00e7ar'))
                ||b.find(x=>(x.textContent||'').includes('Pular'))
                ||document.querySelector('.title-btn.main')||document.querySelector('.intro-layer');
              if(!alvo) return '';
              alvo.click(); return ((alvo.textContent||alvo.className||'')+'').slice(0,24); }""")

        open_js = ("() => typeof window.freedomPerf === 'function' && "
                   "(window.freedomPerf().worldListings||0) > 0 && !document.querySelector('.game-loading') "
                   "&& !document.querySelector('.intro-layer')")
        page.wait_for_timeout(2500)
        aberto = False
        fim = time.time() + 150
        while time.time() < fim and not aberto:
            try:
                aberto = bool(page.evaluate(open_js))
                if not aberto:
                    tap()
            except Exception:
                pass   # a página recarregou enquanto carregava: tenta de novo
            page.wait_for_timeout(3500)
        if not aberto:
            try:
                page.wait_for_function(open_js, timeout=60000)
                aberto = True
            except Exception:
                estado = page.evaluate("""() => ({title: !!document.querySelector('.title-screen'),
                  intro: !!document.querySelector('.intro-layer'), loading: !!document.querySelector('.game-loading'),
                  botoes: [...document.querySelectorAll('button')].map(b => (b.textContent||'').trim().slice(0,24)).slice(0,14),
                  perf: typeof window.freedomPerf === 'function' ? {listings: window.freedomPerf().worldListings, draws: window.freedomPerf().draws} : null})""")
                print('TELA:', json.dumps(estado, ensure_ascii=False))
                page.screenshot(path=str(out.with_suffix('.estado.png')))
                raise
        if a.zoom:
            page.mouse.move(960, 540)
            for _ in range(a.zoom):
                page.mouse.wheel(0, -260)
                page.wait_for_timeout(260)
        page.wait_for_timeout(int(a.seconds * 1000))
        # Avisos e descobertas abrem por cima da cena: fecha antes da foto.
        for _ in range(4):
            fechou = page.evaluate("""() => {
              const alvos=[...document.querySelectorAll('button')].filter(b => /^(Continuar|Fechar|Entendi|Ok|OK)$/.test((b.textContent||'').trim()));
              const alvo=alvos.find(b => { const r=b.getBoundingClientRect(); return r.width>0 && r.height>0; });
              if(!alvo) return '';
              alvo.click(); return alvo.textContent.trim(); }""")
            if not fechou:
                break
            page.wait_for_timeout(700)
        page.screenshot(path=str(out))
        quadros = None
        if a.measure > 0:
            page.evaluate(RECORDER)
            page.wait_for_timeout(int(a.measure * 1000))
            quadros = page.evaluate(STOPPER)
        perf = page.evaluate("() => window.freedomPerf ? window.freedomPerf() : null")
        medido = {'projeto': asked, 'hora': a.hour, 'ceu': a.weather, 'relevo': a.relief,
                  'quadros': quadros,
                  'tela': {'viewport': [1920, 1080], 'dpr': a.dpr}, 'gpu': a.gpu,
                  'segundosDeBoot': round(booted, 2), 'erros': errors, 'contadores': perf}
        if a.json:
            Path(a.json).write_text(json.dumps(medido, indent=2, ensure_ascii=False), encoding='utf-8')
        print(json.dumps({k: medido[k] for k in ('projeto', 'hora', 'ceu', 'relevo', 'segundosDeBoot', 'erros')}, ensure_ascii=False))
        if quadros:
            print('quadros:', json.dumps({k: round(v, 1) if isinstance(v, float) else v for k, v in quadros.items() if k != 'missing'}, ensure_ascii=False))
        if perf:
            print('contadores:', json.dumps({k: perf.get(k) for k in ('heap', 'canvases', 'groundBytes', 'stage')}, ensure_ascii=False))
        browser.close()


if __name__ == '__main__':
    main()
