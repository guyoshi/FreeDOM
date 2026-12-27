import sys,tempfile,unittest
from pathlib import Path
from PIL import Image,ImageDraw
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"/"sprites"))
from pipeline import process,remove_background
class Sprites(unittest.TestCase):
    def test_grid_transparency_original_and_no_overwrite(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);src=root/"source.png";out=root/"out"
            im=Image.new("RGB",(32,16),(255,0,255));draw=ImageDraw.Draw(im)
            draw.rectangle((4,3,9,13),fill=(0,160,40));draw.rectangle((20,4,26,12),fill=(0,80,200));im.save(src)
            original=src.read_bytes()
            m=process(src,out,2,1,(255,0,255))
            self.assertEqual(len(m["frames"]),2);self.assertEqual(src.read_bytes(),original)
            with Image.open(out/"frame-000.png") as f: self.assertEqual(f.getpixel((0,0))[3],0)
            self.assertTrue(m["requiresReview"])
            with self.assertRaises(FileExistsError):process(src,out,2,1)
    def test_components_and_inner_color_preserved(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);src=root/"source.png"
            im=Image.new("RGBA",(30,20),(255,0,255,255));draw=ImageDraw.Draw(im)
            draw.rectangle((3,3,9,12),fill=(0,0,0,255));draw.point((5,5),fill=(255,0,255,255))
            draw.rectangle((19,4,24,12),fill=(0,0,0,255));im.save(src)
            cleaned=remove_background(im,(255,0,255))
            self.assertEqual(cleaned.getpixel((5,5))[3],255)
            self.assertEqual(cleaned.getpixel((0,0))[3],0)
            self.assertEqual(len(process(src,root/"out",background=(255,0,255))["frames"]),2)
    def test_reject_bad_grid(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);src=root/"source.png";Image.new("RGBA",(11,10),(0,0,0,255)).save(src)
            with self.assertRaises(ValueError):process(src,root/"out",2,1)

from walk_review import review
class WalkReview(unittest.TestCase):
    def test_duplicates_and_static_lower_region(self):
        a=Image.new("RGBA",(20,20));d=ImageDraw.Draw(a);d.rectangle((6,2,13,16),fill="red")
        b=a.copy();ImageDraw.Draw(b).rectangle((1,1,3,4),fill="blue")
        c=b.copy();ImageDraw.Draw(c).rectangle((1,13,3,17),fill="red")
        result=review([a,b,b,c])
        self.assertEqual(result["pairs"][0]["warning"],"low-lower-body-change")
        self.assertEqual(result["pairs"][1]["warning"],"identical-visible-pixels")
        self.assertIsNone(result["pairs"][2]["warning"])
        self.assertTrue(result["requiresReview"])


from editor_bridge import handle
import base64,io
class EditorBridge(unittest.TestCase):
    def test_local_bridge_slice_and_review(self):
        im=Image.new("RGB",(24,12),(255,0,255));draw=ImageDraw.Draw(im)
        for x in (3,15):draw.rectangle((x,2,x+4,10),fill=(0,180,60))
        stream=io.BytesIO();im.save(stream,format="PNG")
        data=handle({"mode":"slice","image":base64.b64encode(stream.getvalue()).decode(),"cols":2,"rows":1,"background":"#ff00ff"})
        self.assertEqual(len(data["manifest"]["frames"]),2)
        report=handle({"mode":"review","image":data["image"],"rects":[x["atlasRect"] for x in data["manifest"]["frames"]]})
        self.assertEqual(report["review"]["pairs"][0]["warning"],"identical-visible-pixels")

if __name__=="__main__":unittest.main()
