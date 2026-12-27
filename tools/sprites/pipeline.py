"""FreeDOM local sprite processing. No network, model calls, or source mutation."""
from pathlib import Path
import argparse, json, shutil, tempfile
import cv2
import numpy as np
from PIL import Image

MAX_PIXELS=16_777_216

def read_rgba(source):
    with Image.open(source) as image:
        if image.width*image.height>MAX_PIXELS: raise ValueError("Source exceeds pixel budget")
        return image.convert("RGBA")

def remove_background(image, rgb, tolerance=12):
    """Remove only matching pixels connected to the outside edge.
    Keep matching interior colors; complex/gradient backgrounds need review."""
    a=np.array(image)
    dist=np.max(np.abs(a[:,:,:3].astype(np.int16)-np.array(rgb,dtype=np.int16)),axis=2)
    mask=((dist<=tolerance)|(a[:,:,3]==0)).astype(np.uint8)
    _,labels,_,_=cv2.connectedComponentsWithStats(mask,connectivity=4)
    edge=np.unique(np.concatenate((labels[0],labels[-1],labels[:,0],labels[:,-1])))
    edge=edge[edge!=0]
    a[np.isin(labels,edge),3]=0
    return Image.fromarray(a)

def regions(image, cols=None, rows=None, min_area=4):
    w,h=image.size
    if cols is not None:
        if not rows or cols<=0 or rows<=0 or cols*rows>1024 or w%cols or h%rows: raise ValueError("Grid must divide sheet exactly (max 1024 cells)")
        cw,ch=w//cols,h//rows
        return [(x*cw,y*ch,(x+1)*cw,(y+1)*ch) for y in range(rows) for x in range(cols)]
    mask=(np.array(image)[:,:,3]>0).astype(np.uint8)
    _,_,stats,_=cv2.connectedComponentsWithStats(mask,connectivity=8)
    boxes=[]
    for x,y,bw,bh,area in stats[1:]:
        if area>=min_area: boxes.append((int(x),int(y),int(x+bw),int(y+bh)))
    return sorted(boxes,key=lambda b:(b[1],b[0]))

def process(source,out,cols=None,rows=None,background=None,tolerance=12,padding=2,min_area=4):
    source=Path(source).resolve();out=Path(out).resolve()
    if out.exists():raise FileExistsError("Output must be a new directory; existing artwork is preserved")
    if not 0<=tolerance<=255 or not 0<=padding<=128 or min_area<1:raise ValueError("Invalid parameters")
    image=read_rgba(source)
    if background is not None: image=remove_background(image,background,tolerance)
    if cols is None and rows is not None:raise ValueError("Rows requires columns")
    boxes=regions(image,cols,rows,min_area)
    if not boxes or len(boxes)>1024:raise ValueError("No regions found or too many regions")
    frames=[]; skipped=[]
    for i,box in enumerate(boxes):
        frame=image.crop(box);bounds=frame.getchannel("A").getbbox()
        if bounds is None:
            skipped.append(i);continue
        frames.append((i,box,frame.crop(bounds)))
    if not frames:raise ValueError("No visible frames")
    fw=max(f.width for _,_,f in frames)+2*padding;fh=max(f.height for _,_,f in frames)+2*padding
    sheet_cols=min(len(frames),8);sheet_rows=(len(frames)+sheet_cols-1)//sheet_cols
    if sheet_cols*fw*sheet_rows*fh>MAX_PIXELS:raise ValueError("Atlas exceeds pixel budget")
    sheet=Image.new("RGBA",(sheet_cols*fw,sheet_rows*fh))
    manifest={"schemaVersion":1,"source":source.name,"mode":"grid" if cols else "components","requiresReview":True,"frameWidth":fw,"frameHeight":fh,"anchor":{"x":0.5,"y":(fh-padding)/fh},"skippedEmpty":skipped,"frames":[],"warnings":["Automatic component detection is not semantic pose recognition; disconnected body parts or touching sprites need manual review.","Frame order and foot alignment require visual review. No original file is modified."]}
    out.parent.mkdir(parents=True,exist_ok=True)
    temp=Path(tempfile.mkdtemp(prefix=".freedom-sprite-",dir=out.parent))
    try:
        for idx,(i,box,frame) in enumerate(frames):
            cell=Image.new("RGBA",(fw,fh))
            cell.alpha_composite(frame,((fw-frame.width)//2,fh-padding-frame.height))
            filename=f"frame-{idx:03}.png";cell.save(temp/filename)
            ax=(idx%sheet_cols)*fw;ay=(idx//sheet_cols)*fh
            sheet.alpha_composite(cell,(ax,ay))
            manifest["frames"].append({"file":filename,"sourceIndex":i,"sourceRect":list(box),"atlasRect":{"x":ax,"y":ay,"w":fw,"h":fh}})
        sheet.save(temp/"sheet.png")
        (temp/"manifest.json").write_text(json.dumps(manifest,indent=2),encoding="utf-8")
        temp.rename(out)
    except BaseException:
        shutil.rmtree(temp,ignore_errors=True);raise
    return manifest

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source");parser.add_argument("output")
    parser.add_argument("--cols",type=int);parser.add_argument("--rows",type=int)
    parser.add_argument("--background",help="Flat RGB hex, e.g. #ff00ff; omit for existing alpha")
    parser.add_argument("--tolerance",type=int,default=12);parser.add_argument("--padding",type=int,default=2)
    parser.add_argument("--min-area",type=int,default=4)
    args=parser.parse_args()
    try:
        bg=None
        if args.background:
            s=args.background.lstrip("#")
            if len(s)!=6:raise ValueError("Background must have six hex digits")
            bg=tuple(int(s[i:i+2],16) for i in (0,2,4))
        manifest=process(args.source,args.output,args.cols,args.rows,bg,args.tolerance,args.padding,args.min_area)
        print(json.dumps({"ok":True,"output":args.output,"frames":len(manifest["frames"]),"requiresReview":True}))
    except (OSError,ValueError) as e:
        print(json.dumps({"ok":False,"error":str(e)}));raise SystemExit(1)
if __name__=="__main__":main()
