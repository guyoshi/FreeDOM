"""Local JSON bridge for the visual sprite studio. Calls the existing pipeline and review."""
import sys,json,base64,tempfile
from pathlib import Path
from PIL import Image
from pipeline import process,read_rgba
from walk_review import review
from normal_map import normal_map
from io import BytesIO

def decode(encoded):
    if not isinstance(encoded,str) or len(encoded)>16_000_000: raise ValueError("Imagem excede limite de 12 MB")
    return base64.b64decode(encoded,validate=True)
def integer(x,minv,maxv):
    if type(x) is not int or not minv<=x<=maxv:raise ValueError("Parâmetro numérico inválido")
    return x
def handle(data):
    with tempfile.TemporaryDirectory(prefix="freedom-sprite-studio-") as tmp:
        root=Path(tmp);src=root/"source.png";src.write_bytes(decode(data["image"]))
        if data.get("mode")=="normal":
            strength=data.get("strength",2);soften=data.get("soften",0);invert=data.get("invert",False)
            if type(strength) not in (int,float) or type(soften) not in (int,float) or type(invert) is not bool: raise ValueError("Parâmetros inválidos")
            result=normal_map(read_rgba(src),strength,soften,invert)
            buffer=BytesIO();result.save(buffer,format="PNG")
            return {"image":base64.b64encode(buffer.getvalue()).decode("ascii"),"width":result.width,"height":result.height}
        if data.get("mode")=="slice":
            cols=data.get("cols");rows=data.get("rows")
            if cols is not None:cols=integer(cols,1,128);rows=integer(rows,1,128)
            bg=data.get("background")
            if bg is not None:
                if not isinstance(bg,str) or len(bg)!=7 or bg[0]!="#":raise ValueError("Cor inválida")
                bg=tuple(int(bg[i:i+2],16) for i in [1,3,5])
            m=process(src,root/"out",cols,rows,bg,integer(data.get("tolerance",12),0,255),integer(data.get("padding",2),0,128),integer(data.get("minArea",4),1,100000))
            return {"manifest":m,"image":base64.b64encode((root/"out"/"sheet.png").read_bytes()).decode("ascii")}
        if data.get("mode")=="review":
            atlas=read_rgba(src);rects=data["rects"]
            if not isinstance(rects,list) or not 2<=len(rects)<=64:raise ValueError("Selecione 2–64 quadros")
            frames=[]
            for rect in rects:
                x=integer(rect["x"],0,atlas.width-1);y=integer(rect["y"],0,atlas.height-1)
                w=integer(rect["w"],1,atlas.width);h=integer(rect["h"],1,atlas.height)
                if x+w>atlas.width or y+h>atlas.height:raise ValueError("Quadro fora do atlas")
                if w*h*len(rects)>16_777_216:raise ValueError("Animação excede limite")
                frames.append(atlas.crop((x,y,x+w,y+h)))
            return {"review":review(frames)}
        raise ValueError("Operação desconhecida")
if __name__=="__main__":
    try:
        raw=sys.stdin.buffer.read(17_000_001)
        if len(raw)>17_000_000:raise ValueError("Pedido muito grande")
        print(json.dumps({"ok":True,**handle(json.loads(raw))}))
    except (ValueError,TypeError,KeyError,OSError) as exc:
        print(json.dumps({"ok":False,"error":str(exc)}))
        sys.exit(1)
