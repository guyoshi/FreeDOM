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


def probe(project: Path, hour: float, weather: str, relief: bool, out: Path) -> Path:
    data = json.loads((ROOT / project).read_text(encoding='utf-8'))
    data['project']['routine'] = {'startHour': hour, 'dayLengthMs': 86400000}
    sky = data['project']['settings'].setdefault('sky', {})
    if weather != 'keep':
        rules = sky.setdefault('weather', {})
        odds = {'clear': (0, 0, 0), 'rain': (100, 0, 0), 'storm': (0, 100, 0)}[weather]
        for part in ('day', 'night'):
            rules[part] = {'rain': odds[0], 'storm': odds[1], 'cloudy': odds[2]}
    if not relief:
        cfg = data['project']['settings'].get('relief')
        if cfg:
            cfg['enabled'] = False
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
    a = p.parse_args()
    project = Path(a.project)
    out = Path(a.out)
    if not out.is_absolute():
        out = ROOT / out
    out.parent.mkdir(parents=True, exist_ok=True)
    saida = probe(project, a.hour, a.weather, a.relief == 'on', out)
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

        def tap(selector, contains=None):
            try:
                box = page.evaluate("""([sel,text]) => {
                  const list=[...document.querySelectorAll(sel)];
                  const e=text?list.find(b=>(b.textContent||'').includes(text)):list[0];
                  if(!e) return null; const r=e.getBoundingClientRect();
                  if(!r.width||!r.height) return null; const s=getComputedStyle(e);
                  if(s.visibility==='hidden'||s.display==='none'||Number(s.opacity)<.05) return null;
                  return {x:r.x+r.width/2,y:r.y+r.height/2}; }""", [selector, contains])
                if not box:
                    return False
                page.mouse.click(box['x'], box['y'])
                return True
            except Exception:
                return False

        open_js = ("() => typeof window.freedomPerf === 'function' && "
                   "(window.freedomPerf().worldListings||0) > 0 && !document.querySelector('.game-loading') "
                   "&& !document.querySelector('.intro-layer')")
        page.wait_for_timeout(2500)
        deadline = time.time() + 100
        while time.time() < deadline:
            if page.evaluate(open_js):
                break
            if tap('button', 'Começar'):
                page.wait_for_timeout(1200)
                continue
            if page.evaluate("() => !!document.querySelector('.title-btn.main') && !document.querySelector('.game-loading')"):
                tap('.title-btn.main')
                page.wait_for_timeout(1500)
                continue
            if not tap('button', 'Pular'):
                page.evaluate("() => { const i = document.querySelector('.intro-layer'); if (i) i.click(); }")
            page.wait_for_timeout(1200)
        page.wait_for_function(open_js, timeout=90000)
        page.wait_for_timeout(int(a.seconds * 1000))
        page.screenshot(path=str(out))
        perf = page.evaluate("() => window.freedomPerf ? window.freedomPerf() : null")
        medido = {'projeto': asked, 'hora': a.hour, 'ceu': a.weather, 'relevo': a.relief,
                  'tela': {'viewport': [1920, 1080], 'dpr': a.dpr}, 'gpu': a.gpu,
                  'segundosDeBoot': round(booted, 2), 'erros': errors, 'contadores': perf}
        if a.json:
            Path(a.json).write_text(json.dumps(medido, indent=2, ensure_ascii=False), encoding='utf-8')
        print(json.dumps({k: medido[k] for k in ('projeto', 'hora', 'ceu', 'relevo', 'segundosDeBoot', 'erros')}, ensure_ascii=False))
        if perf:
            print('contadores:', json.dumps({k: perf.get(k) for k in ('heap', 'canvases', 'groundBytes', 'stage')}, ensure_ascii=False))
        browser.close()


if __name__ == '__main__':
    main()
