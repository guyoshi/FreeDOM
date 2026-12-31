/** PNG mínimo, sem dependência nova (fase 4 do plano "FreeDOM pronta para IA").
 *  Lê o PNG de 8 bits que o navegador gera (RGB ou RGBA, sem entrelaçar), escreve RGBA e
 *  compara duas imagens pixel a pixel com tolerância, gerando a imagem da diferença.
 *  Serve ao QA visual do agente; não é editor de imagem. */
import {deflateSync,inflateSync} from 'node:zlib';

export type Bitmap={width:number;height:number;rgba:Buffer};

const SIGNATURE=Buffer.from([137,80,78,71,13,10,26,10]);
const CRC_TABLE=(()=>{
  const table=new Uint32Array(256);
  for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;table[n]=c>>>0;}
  return table;
})();
function crc32(buf:Buffer){
  let c=0xFFFFFFFF;
  for(const b of buf)c=CRC_TABLE[(c^b)&0xFF]^(c>>>8);
  return (c^0xFFFFFFFF)>>>0;
}

export function decodePng(buf:Buffer):Bitmap{
  if(buf.length<8||!buf.subarray(0,8).equals(SIGNATURE))throw Error('não é PNG');
  let at=8,width=0,height=0,colorType=0,bitDepth=0,interlace=0,seenHeader=false;
  const idat:Buffer[]=[];
  while(at+8<=buf.length){
    const len=buf.readUInt32BE(at),type=buf.toString('latin1',at+4,at+8),data=buf.subarray(at+8,at+8+len);
    at+=12+len;
    if(type==='IHDR'){
      width=data.readUInt32BE(0);height=data.readUInt32BE(4);bitDepth=data[8];colorType=data[9];interlace=data[12];seenHeader=true;
    }else if(type==='IDAT')idat.push(data);
    else if(type==='IEND')break;
  }
  if(!seenHeader)throw Error('PNG sem IHDR');
  if(bitDepth!==8||interlace!==0||(colorType!==2&&colorType!==6))
    throw Error(`PNG não suportado (bits ${bitDepth}, tipo ${colorType}, entrelaçado ${interlace})`);
  const channels=colorType===6?4:3;
  const raw=inflateSync(Buffer.concat(idat));
  const stride=width*channels;
  const pixels=Buffer.alloc(stride*height);
  let prev=Buffer.alloc(stride);
  for(let y=0;y<height;y++){
    const filter=raw[y*(stride+1)];
    const line=raw.subarray(y*(stride+1)+1,y*(stride+1)+1+stride);
    const out=pixels.subarray(y*stride,(y+1)*stride);
    for(let x=0;x<stride;x++){
      const a=x>=channels?out[x-channels]:0,b=prev[x],c=x>=channels?prev[x-channels]:0;
      let v=line[x];
      if(filter===1)v+=a;else if(filter===2)v+=b;else if(filter===3)v+=(a+b)>>1;
      else if(filter===4){const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);v+=pa<=pb&&pa<=pc?a:pb<=pc?b:c;}
      out[x]=v&0xFF;
    }
    prev=out;
  }
  const rgba=Buffer.alloc(width*height*4);
  for(let i=0,j=0,k=0;i<width*height;i++,j+=channels,k+=4){
    rgba[k]=pixels[j];rgba[k+1]=pixels[j+1];rgba[k+2]=pixels[j+2];rgba[k+3]=channels===4?pixels[j+3]:255;
  }
  return {width,height,rgba};
}

function chunk(type:string,data:Buffer){
  const out=Buffer.alloc(12+data.length);
  out.writeUInt32BE(data.length,0);out.write(type,4,'latin1');data.copy(out,8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type,'latin1'),data])),8+data.length);
  return out;
}

export function encodePng(bitmap:Bitmap):Buffer{
  const {width,height,rgba}=bitmap;
  const header=Buffer.alloc(13);
  header.writeUInt32BE(width,0);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;header[10]=0;header[11]=0;header[12]=0;
  const raw=Buffer.alloc((width*4+1)*height);
  for(let y=0;y<height;y++){raw[y*(width*4+1)]=0;rgba.copy(raw,y*(width*4+1)+1,y*width*4,(y+1)*width*4);}
  return Buffer.concat([SIGNATURE,chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}

export type CompareResult={width:number;height:number;total:number;different:number;ratio:number;
  sameSize:boolean;diff:Bitmap|undefined};

/** Compara dois PNGs: um pixel conta como diferente se algum canal variar mais que `threshold`
 *  (0–255). A imagem da diferença mostra a base apagada com os pixels diferentes em vermelho. */
export function comparePng(a:Bitmap,b:Bitmap,threshold=32):CompareResult{
  if(a.width!==b.width||a.height!==b.height)
    return {width:a.width,height:a.height,total:a.width*a.height,different:a.width*a.height,ratio:1,sameSize:false,diff:undefined};
  const total=a.width*a.height;
  const diff=Buffer.alloc(total*4);
  let different=0;
  for(let i=0,k=0;i<total;i++,k+=4){
    const d=Math.max(Math.abs(a.rgba[k]-b.rgba[k]),Math.abs(a.rgba[k+1]-b.rgba[k+1]),Math.abs(a.rgba[k+2]-b.rgba[k+2]));
    if(d>threshold){
      different++;
      diff[k]=255;diff[k+1]=0;diff[k+2]=0;diff[k+3]=255;
    }else{
      const g=Math.round((a.rgba[k]+a.rgba[k+1]+a.rgba[k+2])/3)*0.35+90;
      diff[k]=g;diff[k+1]=g;diff[k+2]=g;diff[k+3]=255;
    }
  }
  return {width:a.width,height:a.height,total,different,ratio:total?different/total:0,sameSize:true,diff:{width:a.width,height:a.height,rgba:diff}};
}
