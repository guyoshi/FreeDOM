"""Offline normal map from sprite luminance/height; preserves exact atlas dimensions."""
import argparse
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
from pipeline import read_rgba

def normal_map(image, strength=2.0, soften=0.0, invert=False):
    if not 0 <= strength <= 12 or not 0 <= soften <= 4: raise ValueError("Invalid normal-map parameters")
    rgba=np.asarray(image.convert("RGBA"),dtype=np.float32)/255
    if rgba.shape[0]*rgba.shape[1]>16_777_216: raise ValueError("Image too large")
    alpha=rgba[:,:,3]
    height=rgba[:,:,0]*.2126+rgba[:,:,1]*.7152+rgba[:,:,2]*.0722
    # Alpha-weighted blur avoids unrelated transparent RGB contaminating height.
    if soften>0:
        weight=cv2.GaussianBlur(alpha,(0,0),soften)
        height=cv2.GaussianBlur(height*alpha,(0,0),soften)/np.maximum(weight,1e-6)
    height=np.where(alpha>0,height,0)
    if invert: height=np.where(alpha>0,1-height,0)
    dx=cv2.Sobel(height,cv2.CV_32F,1,0,ksize=3)/8
    dy=cv2.Sobel(height,cv2.CV_32F,0,1,ksize=3)/8
    vectors=np.stack((-dx*strength,dy*strength,np.ones_like(height)),axis=-1)
    vectors/=np.linalg.norm(vectors,axis=-1,keepdims=True)
    vectors[alpha==0]=(0,0,1)
    return Image.fromarray(np.round((vectors*.5+.5)*255).astype(np.uint8))

def main():
    p=argparse.ArgumentParser();p.add_argument("source");p.add_argument("output");p.add_argument("--strength",type=float,default=2);p.add_argument("--soften",type=float,default=0);p.add_argument("--invert",action="store_true");a=p.parse_args()
    output=Path(a.output)
    if output.suffix.lower()!=".png": raise ValueError("Output must be PNG")
    result=normal_map(read_rgba(Path(a.source)),a.strength,a.soften,a.invert)
    with output.open("xb") as f: result.save(f,format="PNG")
if __name__=="__main__": main()
