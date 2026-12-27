"""Smoke of the full player and effects preview; synthetic assets only. --gpu uses the real GPU."""
import argparse,base64,io,json,platform,shutil,subprocess,time,urllib.request,wave
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parents[1]
def png(image):
 out=io.BytesIO();image.save(out,"PNG");return out.getvalue()
def url64(image):return "data:image/png;base64,"+base64.b64encode(png(image)).decode()
def workspace(base):
 sheet=Image.new("RGBA",(64,32));d=ImageDraw.Draw(sheet)
 for i,c in enumerate([(220,70,90,255),(70,160,220,255)]):d.ellipse((i*32+4,2,i*32+28,30),fill=c)
 clips=[{"id":"idle-down","frames":[0],"fps":1},{"id":"walk-down","frames":[0,1],"fps":8},{"id":"walk-right","frames":[0,1],"fps":8}]
 tiles=Image.new("RGBA",(64,32),(120,90,60,255));ImageDraw.Draw(tiles).rectangle((32,0,63,31),fill=(60,120,70,255))
 def scene(i,w,h,link_to,link_x):
  cells=w*h
  return {"id":i,"width":w,"height":h,"tileSize":32,"tiles":["grass"]*cells,"blocked":[],"entities":[],
   "objects":[{"id":"crate-"+i,"type":"crate","x":8,"y":3}],"occluders":[{"x":6,"y":y} for y in range(3,8)],
   "details":["ts-art-0" if n%17==0 else "" for n in range(cells)],"above":["ts-art-1" if n%23==5 else "" for n in range(cells)],
   "props":[{"id":"tree-"+i,"tileset":"art","index":0,"x":10,"y":6,"w":2,"h":1,"base":1}],
   "light":{"ambient":"#ffffff","points":[{"x":3,"y":5,"radius":6,"color":"#ffd28b"},{"x":11,"y":5,"radius":6,"color":"#8bb8ff"}]},
   "links":[{"id":"door-"+i,"x":link_x,"y":1,"toScene":link_to,"toX":3,"toY":1}],"startEffectsId":"start"}
 first=scene("one",16,11,"two",4);second=scene("two",14,10,"one",1)
 first["entities"]=[{"id":"player","name":"Jogador","x":2,"y":1,"model":"hero"}]
 project={"schemaVersion":1,"id":"smoke-project","title":"Smoke","scene":first,"maps":[second],
  "tilesets":[{"id":"art","name":"Art","image":url64(tiles),"tileSize":32,"columns":2,"rows":1,"tiles":{},"autotiles":[]}],
  "characters":[{"id":"hero","name":"Hero","speed":5,"scale":1,"sprite":{"image":url64(sheet),"normal":url64(Image.new("RGB",(64,32),(128,128,255))),"width":64,"height":32,"frames":[{"x":i*32,"y":0,"w":32,"h":32} for i in range(2)],"anchor":{"x":.5,"y":1},"animations":clips}}]}
 recipe={"id":"start","steps":[{"action":"daynight.set","enabled":True,"sync":True,"startHour":18,"dayLengthMs":60000},
  {"action":"lighting.shadows","enabled":True,"opacity":.8},
  {"action":"material.set","targetId":"player","material":"glow","strength":.7},
  {"action":"filter.set","filter":"grayscale","strength":1,"mask":{"shape":"rect","x":256,"y":0,"width":256,"height":352}}]}
 return {**base,"project":project,"recipes":[recipe]}
def main():
 p=argparse.ArgumentParser();p.add_argument("--gpu",action="store_true");p.add_argument("--port",type=int,default=5190);p.add_argument("--shots",default="");p.add_argument("--executable");a=p.parse_args()
 url=f"http://127.0.0.1:{a.port}"
 library=ROOT/"library"/"smoke-project";assert not library.exists(),"library/smoke-project already exists"
 (library/"audio").mkdir(parents=True)
 with wave.open(str(library/"audio"/"silence.wav"),"wb") as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(22050);w.writeframes(b"\0\0"*22050)
 proc=subprocess.Popen(["node",str(ROOT/"node_modules/vite/bin/vite.js"),"preview","--host","127.0.0.1","--port",str(a.port),"--strictPort"],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  for _ in range(60):
   try:
    urllib.request.urlopen(url+"/game.html",timeout=1);break
   except OSError:time.sleep(.25)
  with sync_playwright() as pw:
   args=["--autoplay-policy=no-user-gesture-required"]
   if a.gpu:args+=["--ignore-gpu-blocklist","--enable-gpu"]
   else:args+=["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"]
   if platform.system()=="Linux":args+=["--no-sandbox"]
   launch={"headless":not a.gpu,"args":args}
   if a.executable:launch["executable_path"]=a.executable
   b=pw.chromium.launch(**launch);page=b.new_page(viewport={"width":1920,"height":1080});page.set_default_timeout(30000)
   errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
   page.on("console",lambda m:errors.append(m.text) if m.type=="error" else None)
   # Inject from a page without autosave: the Studio saves its own document when left.
   page.goto(url+"/index.html")
   base={"rules":{"schemaVersion":1,"attributes":[],"objectTypes":[{"id":"crate","label":"Caixa","interactions":[]}],"autonomy":[]},"modules":{"profile":"2d","enabled":["core","phaser","zod"],"requested":[]}}
   page.evaluate("d=>localStorage.setItem('freedom:studio:v1',d)",json.dumps(workspace(base)))
   def state():return page.evaluate("window.freedomState&&window.freedomState()")
   def wait(expr):page.wait_for_function("()=>{const s=window.freedomState&&window.freedomState();return !!s&&("+expr+")}")
   def shot(name):
    if a.shots:page.screenshot(path=str(Path(a.shots)/(name+".png")))
   page.goto(url+"/game.html");wait("s.ready&&s.effects.shadowCells>0&&s.effects.filters===1&&!s.moving");page.wait_for_selector("#loading",state="hidden")
   assert page.evaluate("()=>{const c=document.querySelector('#game canvas');return [c.width,c.height]}")==[1920,1080]
   first=state();assert first["sprites"]==[{"id":"player","animation":"character:hero:idle-down","normal":True}],first
   assert first["clock"]["enabled"] and first["effects"]["lights"]==2,first
   wait(f"s.clock.hour>{first['clock']['hour']}");shot("map-one")
   # Movement is free, not per cell: hold the key until the link takes the player to the other map.
   page.keyboard.down("ArrowRight");wait("s.map==='two'");page.keyboard.up("ArrowRight");shot("crossfade")
   wait("!s.moving&&s.scene==='play-b'&&s.effects.filters===1");shot("map-two")
   page.locator("#save").click();saved=state();page.wait_for_timeout(1500)
   page.locator("#load").click();wait(f"!s.moving&&s.map==='two'&&Math.abs(s.clock.hour-{saved['clock']['hour']})<1.5&&s.effects.filters===1")
   assert state()["clock"]["hour"]<saved["clock"]["hour"]+1.5
   page.locator("summary",has_text="Som").click();page.locator("#volume-music").fill("0.35")
   page.reload();wait("s.ready&&!s.moving");page.wait_for_selector("#loading",state="hidden");page.locator("summary",has_text="Som").click();assert page.locator("#volume-music").input_value()=="0.35"
   fps=page.evaluate("()=>new Promise(r=>{let n=0;const t=performance.now();const f=()=>{n++;performance.now()-t<3000?requestAnimationFrame(f):r(n/(performance.now()-t)*1000)};requestAnimationFrame(f)})")
   renderer=page.evaluate("()=>{const g=document.createElement('canvas').getContext('webgl'),i=g&&g.getExtension('WEBGL_debug_renderer_info');return i?g.getParameter(i.UNMASKED_RENDERER_WEBGL):'?'}")
   # Studio preview: every layer and stamp of the authored map.
   page.goto(url+"/studio.html");page.locator("[data-tab=effects]").click()
   frame=page.frame_locator("iframe");frame.get_by_text("Pronto.",exact=True).wait_for()
   preview=page.frames[-1].evaluate("window.freedomPreview()")
   assert all(n>0 for n in preview["layers"]["tiles"]) and preview["layers"]["stamps"]==1,preview
   assert "silence" in frame.locator("#audio-list").inner_text()
   frame.locator("#action").select_option("material.set");frame.locator("#test-action").click();frame.get_by_text("Sequência concluída.").wait_for()
   frame.locator("#action").select_option("filter.set");frame.locator("#fields label").filter(has_text="Máscara").locator("select").select_option("circle")
   frame.locator("#fields label").filter(has_text="Filtro").locator("select").select_option("water");frame.locator("#test-action").click();frame.get_by_text("Sequência concluída.").wait_for()
   page.wait_for_timeout(400);shot("preview")
   page.locator("[data-tab=cast]").click();assert page.get_by_text("Modelos de personagem").count()>=1
   print(json.dumps({"ok":not errors,"renderer":renderer,"playerFps":round(fps,1),"gpuRequested":a.gpu,"errors":errors},indent=2))
   assert not errors,errors;b.close()
 finally:
  proc.terminate();proc.wait(timeout=10);shutil.rmtree(library,ignore_errors=True)
if __name__=="__main__":main()
