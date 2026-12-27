import {spriteManifestSchema,validateAnimations} from '../core/sprite-animation.ts';
import type {Animation} from '../core/sprite-animation.ts';
export function initSprites(){
const el=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const input=(id:string)=>el<HTMLInputElement>(id);
const btn=(id:string)=>el<HTMLButtonElement>(id);
let normal='',source='',sourceUrl='',packed='',image:HTMLImageElement|undefined,manifest:ReturnType<typeof spriteManifestSchema.parse>|undefined,sequence:number[]=[],clips:Animation[]=[],cursor=0,timer:number|undefined,busy=false;
const canvas=el<HTMLCanvasElement>('preview'),ctx=canvas.getContext('2d')!;
const number=(id:string)=>Number(input(id).value);
function status(text:string,error=false){el('status').textContent=text;el('status').className=error?'error':'';}
async function call(data:unknown){const response=await fetch('/__freedom/sprites',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});const result=await response.json();if(!response.ok||!result.ok)throw Error(result.error??'Erro no pipeline');return result;}
function stop(){if(timer!==undefined)window.clearInterval(timer);timer=undefined;btn('play').textContent='Reproduzir';}
function draw(target:CanvasRenderingContext2D,index:number,width:number,height:number,pivot=false){
 target.clearRect(0,0,width,height);if(!image||!manifest)return;const r=manifest.frames[index]?.atlasRect;if(!r)return;
 const scale=Math.min((width-12)/r.w,(height-12)/r.h),w=r.w*scale,h=r.h*scale,x=(width-w)/2,y=(height-h)/2;
 target.imageSmoothingEnabled=false;target.drawImage(image,r.x,r.y,r.w,r.h,x,y,w,h);
 if(pivot){const px=x+w*Math.max(0,Math.min(1,number('ax'))),py=y+h*Math.max(0,Math.min(1,number('ay')));target.strokeStyle='#ffce55';target.beginPath();target.moveTo(px-6,py);target.lineTo(px+6,py);target.moveTo(px,py-6);target.lineTo(px,py+6);target.stroke();}
}
function refreshPreview(){draw(ctx,sequence[cursor]??sequence[0]??0,canvas.width,canvas.height,true);}
function update(){
 btn('normal').disabled=busy||!manifest;btn('normal-export').disabled=busy||!normal;btn('process').disabled=busy||!source;btn('sheet').disabled=!manifest||busy;btn('export').disabled=!manifest||busy;
 for(const id of ['play','clear','save-clip'])btn(id).disabled=busy||!sequence.length;
 btn('review').disabled=busy||sequence.length<2||sequence.length>64;
 el('sequence').replaceChildren(...sequence.map((index,i)=>{const wrap=document.createElement('span');const b=document.createElement('button');b.textContent=String(index+1)+' ×';b.title='Remover quadro '+(i+1);b.onclick=()=>{stop();sequence.splice(i,1);cursor=0;update();};const move=(delta:number)=>{const a=document.createElement('button');a.textContent=delta<0?'←':'→';a.disabled=i+delta<0||i+delta>=sequence.length;a.onclick=()=>{stop();[sequence[i],sequence[i+delta]]=[sequence[i+delta],sequence[i]];cursor=i+delta;update();};return a;};wrap.append(move(-1),b,move(1));return wrap;}));
 for(const b of Array.from(el('atlas').querySelectorAll<HTMLButtonElement>('button')))b.setAttribute('aria-pressed',String(sequence.includes(Number(b.dataset.frame))));
 el('clips').replaceChildren(...clips.map((c,i)=>{const wrap=document.createElement('div');wrap.className='bar';const load=document.createElement('button');load.textContent=c.id+' · '+c.frames.length+' quadros';load.onclick=()=>{stop();sequence=[...c.frames];input('clip-id').value=c.id;input('fps').value=String(c.fps);input('loop').checked=c.loop;input('ax').value=String(c.anchor.x);input('ay').value=String(c.anchor.y);cursor=0;update();};const remove=document.createElement('button');remove.textContent='Excluir';remove.onclick=()=>{clips.splice(i,1);update();};wrap.append(load,remove);return wrap;}));
 refreshPreview();
}
function renderAtlas(){
 el('atlas').replaceChildren(...manifest!.frames.map((_,i)=>{const b=document.createElement('button');b.dataset.frame=String(i);const c=document.createElement('canvas');c.width=64;c.height=64;draw(c.getContext('2d')!,i,64,64);b.append(c,document.createTextNode(String(i+1)));b.onclick=()=>{if(sequence.length>=1024){status('Limite de 1024 quadros na animação.',true);return;}stop();sequence.push(i);cursor=sequence.length-1;update();};return b;}));
}
input('sprite-file').onchange=async()=>{const f=input('sprite-file').files?.[0];if(!f)return;if(f.size>12_000_000){status('Imagem excede 12 MB.',true);return;}stop();if(sourceUrl)URL.revokeObjectURL(sourceUrl);sourceUrl=URL.createObjectURL(f);const img=el<HTMLImageElement>('source');img.src=sourceUrl;img.hidden=false;
 source=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=reject;r.readAsDataURL(f);});status('Imagem pronta para processar.');update();};
btn('process').onclick=async()=>{if(clips.length&&!confirm('Reprocessar a folha substitui as animações desta sessão. Exporte-as antes. Continuar?'))return;busy=true;stop();update();status('Processando localmente…');try{
 const grid=el<HTMLSelectElement>('mode').value==='grid';
 const data=await call({mode:'slice',image:source,...(grid?{cols:number('cols'),rows:number('rows')}:{}),background:input('remove').checked?input('color').value:null,tolerance:number('tolerance'),padding:number('padding')});
 const next=spriteManifestSchema.parse(data.manifest),im=new Image();im.src='data:image/png;base64,'+data.image;await im.decode();
 manifest=next;normal='';el('normal-preview').hidden=true;packed=data.image;image=im;clips=[];sequence=[];cursor=0;input('ax').value=String(next.anchor.x);input('ay').value=String(next.anchor.y);
 renderAtlas();
 el('report').textContent='';status(next.frames.length+' quadros processados. Revise antes de exportar.');
 }catch(e){status(String(e),true);}finally{busy=false;update();}};
el('open-saved').onclick=async()=>{try{
 const config=input('saved-json').files?.[0],sheet=input('saved-sheet').files?.[0];if(!config||!sheet)throw Error('Selecione sprites.json e sheet.png.');
 if(clips.length&&!confirm('Substituir as animações desta sessão?'))return;
 if(sheet.size>12_000_000)throw Error('Atlas excede 12 MB.');
 const raw=JSON.parse(await config.text()),valid=validateAnimations(raw.manifest,raw.animations);
 const encoded=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=reject;r.readAsDataURL(sheet);});
 const im=new Image();im.src='data:image/png;base64,'+encoded;await im.decode();
 for(const frame of valid.manifest.frames){const r=frame.atlasRect;if(r.x+r.w>im.width||r.y+r.h>im.height)throw Error('Atlas não corresponde ao manifesto');}
 stop();manifest=valid.manifest;normal='';el('normal-preview').hidden=true;clips=valid.animations;packed=encoded;image=im;sequence=[];cursor=0;input('ax').value=String(manifest.anchor.x);input('ay').value=String(manifest.anchor.y);renderAtlas();update();status('Atlas e animações reabertos.');
 }catch(e){status(String(e),true);}};
btn('clear').onclick=()=>{stop();sequence=[];cursor=0;update();};
btn('play').onclick=()=>{if(timer!==undefined){stop();return;}if(!sequence.length)return;cursor=0;refreshPreview();const fps=Math.min(60,Math.max(1,number('fps')||8));btn('play').textContent='Pausar';timer=window.setInterval(()=>{if(cursor>=sequence.length-1&&!input('loop').checked){stop();return;}cursor=(cursor+1)%sequence.length;refreshPreview();},1000/fps);};
for(const id of ['ax','ay'])input(id).oninput=refreshPreview;
btn('save-clip').onclick=()=>{try{const clip={id:input('clip-id').value,frames:[...sequence],fps:number('fps'),loop:input('loop').checked,anchor:{x:number('ax'),y:number('ay')}};const next=[...clips.filter(c=>c.id!==clip.id),clip];validateAnimations(manifest,next);clips=next;status('Animação salva na sessão. Exporte para guardar.');update();}catch(e){status(String(e),true);}};
btn('review').onclick=async()=>{if(!manifest)return;busy=true;stop();update();try{const r=await call({mode:'review',image:packed,rects:sequence.map(i=>manifest!.frames[i].atlasRect)});el('report').replaceChildren();const lines=[...(r.review.pairs??[]).filter((p:any)=>p.warning).map((p:any)=>'Quadros '+(p.from+1)+' → '+(p.to+1)+': '+p.warning),...(r.review.warnings??[])];for(const line of lines){const p=document.createElement('p');p.textContent=line;el('report').append(p);}if(!r.review.pairs.some((p:any)=>p.warning))el('report').prepend('Nenhuma repetição suspeita detectada. ');}catch(e){status(String(e),true);}finally{busy=false;update();}};
function download(name:string,url:string){const a=document.createElement('a');a.download=name;a.href=url;a.click();}
btn('normal').onclick=async()=>{if(!manifest)return;busy=true;update();try{const r=await call({mode:'normal',image:packed,strength:number('normal-strength'),soften:number('normal-soften'),invert:input('normal-invert').checked});normal=r.image;const im=el<HTMLImageElement>('normal-preview');im.src='data:image/png;base64,'+normal;im.hidden=false;status('Normal map gerado. Confira o relevo na prévia de iluminação.');}catch(e){status(String(e),true);}finally{busy=false;update();}};
btn('normal-export').onclick=()=>download('sheet-normal.png','data:image/png;base64,'+normal);
btn('sheet').onclick=()=>download('sheet.png','data:image/png;base64,'+packed);
btn('export').onclick=()=>{try{const data=validateAnimations(manifest,clips);const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));download('sprites.json',url);setTimeout(()=>URL.revokeObjectURL(url),2000);}catch(e){status(String(e),true);}};
update();
}
