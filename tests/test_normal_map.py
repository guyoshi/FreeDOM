import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"/"sprites"))
from normal_map import normal_map
from PIL import Image
import numpy as np
class TestNormalMap(unittest.TestCase):
    def test_flat_and_transparent(self):
        image=Image.new("RGBA",(12,9),(130,130,130,255))
        normal=normal_map(image,0)
        self.assertEqual(normal.size,image.size)
        self.assertEqual(normal.getpixel((4,4)),(128,128,255))
        image.putpixel((0,0),(255,0,0,0))
        self.assertEqual(normal_map(image,2).getpixel((0,0)),(128,128,255))
    def test_gradient_and_invert(self):
        a=np.zeros((16,16,4),dtype=np.uint8);a[:,:,:3]=np.arange(16,dtype=np.uint8)[None,:,None]*16;a[:,:,3]=255
        first=normal_map(Image.fromarray(a),5);second=normal_map(Image.fromarray(a),5,invert=True)
        self.assertLess(first.getpixel((8,8))[0],128);self.assertGreater(second.getpixel((8,8))[0],128)
if __name__=="__main__":unittest.main()
