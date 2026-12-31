import test from 'node:test';
import assert from 'node:assert/strict';
import {decodePng,encodePng,comparePng,type Bitmap} from '../tools/agent/png.ts';

const solid=(w:number,h:number,rgb:[number,number,number],paint?:[number,number,number,number,number][]):Bitmap=>{
  const rgba=Buffer.alloc(w*h*4);
  for(let i=0;i<w*h;i++){rgba[i*4]=rgb[0];rgba[i*4+1]=rgb[1];rgba[i*4+2]=rgb[2];rgba[i*4+3]=255;}
  for(const [x,y,r,g,b] of paint??[]){const k=(y*w+x)*4;rgba[k]=r;rgba[k+1]=g;rgba[k+2]=b;}
  return {width:w,height:h,rgba};
};

test('PNG: escreve e lê de volta sem perder pixel',()=>{
  const img=solid(4,3,[10,200,30],[[2,1,255,0,0]]);
  const back=decodePng(encodePng(img));
  assert.equal(back.width,4);assert.equal(back.height,3);
  assert.deepEqual(back.rgba,img.rgba);
});

test('comparação: imagem igual dá zero; pixel trocado acima da tolerância conta; dentro não conta',()=>{
  const base=solid(4,2,[100,100,100]);
  const same=comparePng(base,solid(4,2,[100,100,100]));
  assert.equal(same.ratio,0);assert.equal(same.different,0);assert.ok(same.diff);
  assert.equal(same.diff!.rgba[0]>=0,true);
  /* 1 pixel de 8 acima do limite (32 por defeito) */
  const altered=solid(4,2,[100,100,100],[[1,1,200,100,100]]);
  const over=comparePng(base,altered);
  assert.equal(over.different,1);
  assert.equal(Math.round(over.ratio*1000)/1000,0.125);
  const diffPixel=(1*4+1)*4;
  assert.deepEqual([...over.diff!.rgba.subarray(diffPixel,diffPixel+3)],[255,0,0],'o pixel diferente fica vermelho');
  /* 1 pixel com variação pequena não conta com limite 32, mas conta com limite 5 */
  const near=solid(4,2,[100,100,100],[[0,0,110,100,100]]);
  assert.equal(comparePng(base,near).different,0);
  assert.equal(comparePng(base,near,5).different,1);
  /* tamanhos diferentes nunca são "iguais" */
  const other=comparePng(base,solid(5,2,[100,100,100]));
  assert.equal(other.sameSize,false);assert.equal(other.ratio,1);
});
