"""Repeatable browser smoke/benchmark for Windows and Linux; synthetic assets only."""
import argparse,json,os,platform,subprocess,tempfile,time,urllib.request,wave
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
def main():
 p=argparse.ArgumentParser();p.add_argument("--out",default="freedom-benchmark.json");p.add_argument("--executable");p.add_argument("--size",type=int,default=512);p.add_argument("--seconds",type=float,default=6);p.add_argument("--port",type=int,default=5189);a=p.parse_args()
 url=f"http://127.0.0.1:{a.port}"
 proc=subprocess.Popen(["node",str(ROOT/"node_modules/vite/bin/vite.js"),"preview","--host","127.0.0.1","--port",str(a.port),"--strictPort"],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  for _ in range(60):
   try:
    with urllib.request.urlopen(url+"/effects.html",timeout=1): break
   except OSError: time.sleep(.25)
  else: raise RuntimeError("Vite preview did not start")
  with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
   wav=Path(tmp)/"silence.wav"
   with wave.open(str(wav),"wb") as w: w.setnchannels(1);w.setsampwidth(2);w.setframerate(22050);w.writeframes(b"\x00\x00"*22050)
   args=["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader","--autoplay-policy=no-user-gesture-required"]
   if platform.system()=="Linux":args+=["--no-sandbox"]
   launch={"headless":True,"args":args}
   if a.executable:launch["executable_path"]=a.executable
   b=pw.chromium.launch(**launch);page=b.new_page(accept_downloads=True);page.set_default_timeout(20000)
   # Synthetic test files must not land in the project's asset library.
   page.route("**/__freedom/library/**",lambda r:r.fulfill(status=404,body="off"))
   errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
   shader_errors=[];page.on("console",lambda m:shader_errors.append(m.text) if m.type=="error" and ("shader" in m.text.lower() or "webgl" in m.text.lower()) else None)
   def ready():page.wait_for_function("document.querySelector('#status').textContent==='Pronto.'")
   def complete():page.wait_for_function("document.querySelector('#status').textContent==='Sequência concluída.'")
   def action(name):page.locator("#action").select_option(name)
   def field(label,tag="input"):return page.locator("#fields label").filter(has_text=label).locator(tag)
   def run():page.locator("#test-action").click();complete();page.wait_for_timeout(350)
   page.goto(url+"/effects.html");ready()
   page.locator("#preset").select_option("5");page.locator("#load-preset").click();page.locator("#play").click();complete()
   page.wait_for_timeout(500);assert "hora " in page.locator("#metrics").inner_text()
   action("lighting.follow");field("Intensidade").fill("1.5");run()
   assert "1/8 luzes" in page.locator("#metrics").inner_text()
   page.locator("#move-target").click();page.wait_for_timeout(400)
   action("lighting.shadows");run()
   assert "oclusores" in page.locator("#metrics").inner_text()
   # Load a same-layout diffuse/normal pair; synthetic texture, no third-party art.
   diffuse=Path(tmp)/"diffuse.png";normal=Path(tmp)/"normal.png"
   Image.new("RGB",(32,32),(160,130,100)).save(diffuse)
   Image.new("RGB",(32,32),(128,128,255)).save(normal)
   page.locator("#diffuse").set_input_files(diffuse);page.locator("#normal-map").set_input_files(normal);page.locator("#load-normal").click()
   page.wait_for_function("document.querySelector('#status').textContent.startsWith('Material normal carregado')")
   # shader library actual rendering, not only JSON validation.
   for shader in ["water","heat","wind","fog","crt","dissolve","bloom","barrel","bokeh"]:
    action("filter.set");field("Filtro","select").select_option(shader);run()
   for cue in ["cue","cue-two"]:
    page.locator("#cue").fill(cue);page.locator("#audio-file").set_input_files(wav);page.locator("#load-audio").click()
    page.wait_for_function("(id)=>document.querySelector('#status').textContent==='Áudio carregado: '+id",arg=cue)
   action("audio.play");field("Grupo","select").select_option("music");field("Repetir").check();run()
   assert "1/24 sons" in page.locator("#metrics").inner_text()
   action("audio.crossfade");field("ID do áudio").fill("cue-two");run();assert "1/24 sons" in page.locator("#metrics").inner_text()
   action("scene.transition");run();assert "1/24 sons" in page.locator("#metrics").inner_text()
   with page.expect_download() as e:page.locator("#bench-report").click()
   transition=json.loads(e.value.path().read_text());assert transition["sceneId"]=="preview-b",transition
   page.locator("#clear").click();complete();page.wait_for_function("document.querySelector('#metrics').textContent.includes('0/24 sons')")
   print("FX smoke: cycle, follow, shadows, nine shaders, crossfade and scene transition passed",flush=True)
   page.goto(url+"/studio.html");page.locator("[data-tab=effects]").click()
   frame=page.frame_locator("iframe");frame.locator("#map-title").wait_for();frame.get_by_text("Pronto.",exact=True).wait_for()
   frame.locator("#preset").select_option("2");frame.locator("#load-preset").click();frame.locator("#startup").check();frame.locator("#save-scene").click()
   page.get_by_text("Receita salva na biblioteca. Desfazer disponível.").wait_for()
   page.locator("[data-tab=events]").click();page.get_by_role("button",name="fx-rain",exact=True).wait_for()
   print("Studio map preview and recipe roundtrip passed",flush=True)
   page.goto(url+f"/effects.html?benchmark={a.size}");ready()
   page.locator("#preset").select_option("5");page.locator("#load-preset").click();page.locator("#play").click();complete()
   action("lighting.follow");field("Intensidade").fill("1.5");run();action("lighting.shadows");run()
   action("filter.set");field("Filtro","select").select_option("fog");run()
   page.locator("#auto-pan").click();page.wait_for_timeout(a.seconds*1000);page.locator("#auto-pan").click()
   with page.expect_download() as e:page.locator("#bench-report").click()
   result=json.loads(e.value.path().read_text());assert result["tiles"]==a.size*a.size
   assert 0<result["allocatedTiles"]<result["tiles"] and result["samples"]>0,result
   result.update({"os":platform.platform(),"browser":b.version,"softwareRenderingRequested":True,"jsErrors":errors,"shaderErrors":shader_errors})
   Path(a.out).write_text(json.dumps(result,indent=2),encoding="utf-8")
   print(json.dumps(result,indent=2),flush=True);assert not errors and not shader_errors,(errors,shader_errors);b.close()
 finally:
  proc.terminate()
  try:proc.wait(timeout=10)
  except subprocess.TimeoutExpired:proc.kill()
if __name__=="__main__":main()
