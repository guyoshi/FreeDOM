/** Original, reusable pixel textures for worksites. Rendered as Phaser world items;
 * canvas is only used to bake the small transparent textures (and editor previews).
 * No site geometry or collision is changed. */
import {siteProgress,type SitePieceKind} from './construction-layout.ts';
const palette:Record<string,string>={k:'#59402c',d:'#8e592f',w:'#c38a46',l:'#eec274',h:'#ffe0a2',s:'#627077',m:'#929994',a:'#c3c4ad',r:'#745e3e',g:'#ba985b'};
const art:Partial<Record<SitePieceKind,string[]>>={
  stake:['.lll.','lwwwd','lwwwd','.wwd.','.hhd.','.wwd.','.hhd.','.wwd.','.wwd.','.wwd.','.kkd.'],
  wood:['...llllll..','..lwwwwwdl.','.lwwwwwdld.','lwwwwwdld..','dkkkkkdd...','.llllll....','lwwwwwdl...','dkkkkkdd...'],
  stone:['...mmm...','..maaam..','.maaamms.','maaaammss','mammssssk','.sssskkk.'],
  soil:['....gg....','..g.g..g..','.gg.ggg.g.','g.gg.g.g..','..g.gg..g.','....g.....'],
  frame:['.l.......l.','.w.......w.','.wlllllllw.','.w..d.d..w.','.w...d...w.','.w..d.d..w.','.w.d...d.w.','.w.......w.','.wlllllllw.','.k.......k.'],
  sign:['..llllllllllll..','.lwwwwwwwwwwwwd.','..ww..........w.','..wd.llllll...w.','..wd.lhhhhld..w.','..wd.lhhsssd..w.','..wd.lhsaaad..w.','..wd.lhhsswd..w.','..wd.lhhwdhd..w.','..wd.lhwdhhd..w.','..wd.lddddld..w.','..wd..........w.','..wd..........w.','.lwwllllllllwwd.','lwwwwwwwwwwwwwwd','dkkkkkkkkkkkkkkd']
};
const cache=new Map<string,HTMLCanvasElement>();
function bitmap(kind:SitePieceKind){
  const key='pixel:'+kind,existing=cache.get(key);if(existing)return existing;
  const rows=art[kind]!;const c=document.createElement('canvas');c.width=Math.max(...rows.map(r=>r.length));c.height=rows.length;
  const g=c.getContext('2d')!;
  rows.forEach((row,y)=>Array.from(row).forEach((p,x)=>{if(palette[p]){g.fillStyle=palette[p];g.fillRect(x,y,1,1);}}));
  cache.set(key,c);return c;
}
export function siteTexture(kind:SitePieceKind,w:number,h:number,progress:number){
  if(art[kind])return bitmap(kind);
  const width=Math.max(1,Math.round(w)),height=Math.max(1,Math.round(h)),p=siteProgress(progress);
  const key=kind+':'+width+'x'+height+(kind==='bar'?':'+p:'');let c=cache.get(key);if(c)return c;
  c=document.createElement('canvas');c.width=width;c.height=height;const g=c.getContext('2d')!;
  if(kind==='bar'){
    g.fillStyle='#59442a';g.fillRect(0,0,width,height);
    g.fillStyle='#fff0c0';g.fillRect(1,1,Math.max(0,width-2),Math.max(0,height-2));
    g.fillStyle='#75623d';g.fillRect(2,2,Math.max(0,width-4),Math.max(0,height-4));
    g.fillStyle='#efc652';g.fillRect(2,2,Math.round(Math.max(0,width-4)*p),Math.max(0,height-4));
  }else if(kind==='foundation'){
    g.fillStyle='#747467';g.fillRect(0,0,width,height);
    g.fillStyle='#b9b49b';g.fillRect(0,0,width,Math.max(1,Math.floor(height/2)));
    g.fillStyle='#817967';
    if(width>height){for(let x=0;x<width;x+=Math.max(3,height*2))g.fillRect(x,0,1,height);}
    else for(let y=0;y<height;y+=Math.max(3,width*2))g.fillRect(0,y,width,1);
  }else{
    // One thin rope, with a warm highlight and small alternating twists.
    g.fillStyle='#aa7540';g.fillRect(0,0,width,height);
    g.fillStyle='#e7c083';
    if(kind==='rope-h'){g.fillRect(0,0,width,1);for(let x=1;x<width;x+=4)g.fillRect(x,0,1,height);}
    else{g.fillRect(0,0,1,height);for(let y=1;y<height;y+=4)g.fillRect(0,y,width,1);}
  }
  cache.set(key,c);return c;
}
export function placementTexture(w:number,h:number,t:number,bad:boolean){
  const width=Math.max(1,Math.round(w*t)),height=Math.max(1,Math.round(h*t)),key='placement:'+width+'x'+height+':'+t+':'+bad;
  let c=cache.get(key);if(c)return c;
  c=document.createElement('canvas');c.width=width;c.height=height;
  const g=c.getContext('2d')!,pad=Math.max(1,t*.035),line=Math.max(1,Math.round(t*.045));
  g.fillStyle=bad?'#d44e3b2b':'#91e8a421';g.fillRect(0,0,width,height);
  g.strokeStyle=bad?'#ffc9a82b':'#f4ffe626';g.lineWidth=1;g.beginPath();
  for(let x=t;x<width;x+=t){g.moveTo(x,0);g.lineTo(x,height);}
  for(let y=t;y<height;y+=t){g.moveTo(0,y);g.lineTo(width,y);}
  g.stroke();g.strokeStyle=bad?'#ffd0b6':'#f5f7c7';g.lineWidth=line;g.setLineDash([t*.18,t*.13]);
  g.strokeRect(pad,pad,Math.max(0,width-pad*2),Math.max(0,height-pad*2));g.setLineDash([]);
  const n=Math.min(t*.20,width*.3,height*.3);g.fillStyle=g.strokeStyle;
  for(const [x,y,dx,dy] of [[pad,pad,1,1],[width-pad,pad,-1,1],[pad,height-pad,1,-1],[width-pad,height-pad,-1,-1]]){
    g.fillRect(x+(dx<0?-n:0),y+(dy<0?-line:0),n,line);
    g.fillRect(x+(dx<0?-line:0),y+(dy<0?-n:0),line,n);
  }
  cache.set(key,c);return c;
}
