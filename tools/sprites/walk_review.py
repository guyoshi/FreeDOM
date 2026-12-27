"""Review a single ordered walk cycle from a processed FreeDOM manifest.
Flags visual similarity; does not infer anatomy or generate missing poses.
"""
import argparse,json
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

def difference(a,b):
    # Compare visible premultiplied RGBA pixels; invisible RGB never counts.
    a,b=np.array(a),np.array(b)
    def visible(x):
        alpha=x[:,:,3:4].astype(np.uint16)
        return np.concatenate(((x[:,:,:3].astype(np.uint16)*alpha//255).astype(np.uint8),x[:,:,3:4]),axis=2)
    a,b=visible(a),visible(b)
    union=(a[:,:,3]>0)|(b[:,:,3]>0)
    if not union.any():return 0.0
    return float((cv2.absdiff(a,b).max(axis=2)[union]>12).mean())

def review(frames,threshold=.07,lower_fraction=.45):
    if not 0<=threshold<=1 or not 0<lower_fraction<=1:raise ValueError("Invalid thresholds")
    if len(frames)<2 or len(frames)>64 or len({f.size for f in frames})!=1:raise ValueError("Use 2–64 aligned, equally sized frames")
    h=frames[0].height;start=min(h-1,int(h*(1-lower_fraction)))
    pairs=[]
    for i,a in enumerate(frames):
        b=frames[(i+1)%len(frames)]
        full=difference(a,b)
        legs=difference(a.crop((0,start,a.width,h)),b.crop((0,start,b.width,h)))
        pairs.append({"from":i,"to":(i+1)%len(frames),"fullDifference":round(full,4),"lowerDifference":round(legs,4),"warning":"identical-visible-pixels" if full==0 else "low-lower-body-change" if legs<=threshold else None})
    return {"schemaVersion":1,"requiresReview":True,"pairs":pairs,"warnings":["Lower region is a pixel heuristic, not anatomical leg tracking. Review each direction separately; intentional hold/contact frames can be flagged.","Alternating feet cannot be certified from differences alone; missing poses require approved artwork."]}

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("manifest");p.add_argument("output");p.add_argument("--frames",required=True,help="Ordered sourceIndex list, e.g. 0,1,2,3 (one direction)")
    p.add_argument("--threshold",type=float,default=.07);p.add_argument("--lower-fraction",type=float,default=.45);p.add_argument("--frame-ms",type=int,default=120)
    a=p.parse_args()
    try:
        if not 20<=a.frame_ms<=2000:raise ValueError("Invalid frame duration")
        manifest=Path(a.manifest).resolve();data=json.loads(manifest.read_text())
        if data.get("schemaVersion")!=1:raise ValueError("Unsupported manifest version")
        indexes=[int(i) for i in a.frames.split(",")]
        entries={f["sourceIndex"]:f["file"] for f in data["frames"]}
        if len(indexes)<2 or len(indexes)>64:raise ValueError("Use 2–64 frames")
        frames=[]
        for i in indexes:
            file=(manifest.parent/entries[i]).resolve()
            if file.parent!=manifest.parent:raise ValueError("Unsafe frame path")
            with Image.open(file) as im:
                if im.width*im.height*len(indexes)>16_777_216:raise ValueError("Review exceeds pixel budget")
                frames.append(im.convert("RGBA"))
        result=review(frames,a.threshold,a.lower_fraction);result["sourceIndices"]=indexes
        for pair in result["pairs"]:
            pair["fromSourceIndex"]=indexes[pair["from"]];pair["toSourceIndex"]=indexes[pair["to"]]
        out=Path(a.output);out.mkdir(parents=True,exist_ok=False)
        # Compositing over a neutral background gives a clear GIF preview; PNGs stay unchanged.
        preview=[]
        for frame in frames:
            bg=Image.new("RGBA",frame.size,(100,110,120,255));bg.alpha_composite(frame);preview.append(bg.convert("RGB"))
        preview[0].save(out/"walk.gif",save_all=True,append_images=preview[1:],duration=a.frame_ms,loop=0,disposal=2)
        (out/"review.json").write_text(json.dumps(result,indent=2),encoding="utf-8")
        print(json.dumps({"ok":True,"output":str(out),"flagged":sum(p["warning"] is not None for p in result["pairs"]),"requiresReview":True}))
    except (OSError,ValueError,KeyError,TypeError) as e:
        print(json.dumps({"ok":False,"error":str(e)}));raise SystemExit(1)
if __name__=="__main__":main()
