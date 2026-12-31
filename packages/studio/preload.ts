/** Loading screen of the game: a boat sails to the island as the preload
 *  advances, so its place on the route is the real share already done and
 *  only `finish()` docks it at 100%, and it is entered and left through a
 *  smooth white veil. In the middle of the screen a tip of the game, drawn
 *  at random and swapped every few seconds — never a stage label.
 *  Everything the game draws or plays is fetched and decoded behind it
 *  before play starts. The art and the tips are the game's own
 *  (`settings.loading`, art in its media folder) with the title's logo; a
 *  game without them, or a file that fails, gets a drawn sea, island and
 *  boat, the default tips, and is never held outside. Before the title
 *  screen the same screen is simplified (`simple`): plain white, the logo
 *  small and pulsing in a corner, no boat, no tip, no percentage — the
 *  boat and the tips only sail once the player has chosen to start. The
 *  FreeDOM opening screen is another screen (packages/brand/boot.ts) and
 *  does not change. */
import {loadingMessage,loadingPercent,loadingProgress,loadingStep,loadingTips,pickLoadingTip,LOADING_REVEAL_EVENT,WHITE_FADE_MS} from '../core/loading.ts';
import type {Project} from '../core/model.ts';
import {houseArtReady} from '../runtime-phaser/house-art.ts';
import {setMediaGame,mediaUrl} from '../runtime-phaser/game-media.ts';
import {playerPrefs} from '../runtime-phaser/prefs.ts';
import {imageOf} from './canvas.ts';
import {GAME_SOUNDS} from './game-sfx.ts';
import './preload.css';

/** A file that never answers cannot hold the player outside the game. */
const PATIENCE=15000;
/** How long one tip stays up before another is drawn, if loading drags on. */
const TIP_MS=4000;
type LoadingProject=Pick<Project,'id'|'title'|'settings'>;
type Art='boat'|'terrain'|'palm'|'tree'|'shell';
/* The scene the preview was composed in; it is scaled to the window and the
   sea fills whatever is left around it. */
const W=720,H=405,ROUTE={from:87,to:495,y:237};
const ISLAND=[[508,202],[523,186],[549,181],[560,171],[601,174],[615,184],[641,188],[657,206],[653,229],[666,245],[650,268],[626,275],[612,286],[572,284],[560,274],[532,273],[514,255],[497,251],[488,229],[496,214]] as const;
const GRASS=[[522,211],[533,197],[557,196],[570,185],[599,188],[614,197],[633,202],[644,216],[640,233],[650,244],[637,257],[615,262],[602,273],[577,269],[561,260],[539,260],[524,247],[509,240],[507,226]] as const;

export function showLoading(project?:LoadingProject,options?:{simple?:boolean}){
  let simple=!!options?.simple;
  const root=document.createElement('div');root.className='game-loading'+(simple?' simple':'');
  const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');
  const logo=document.createElement('div');logo.className='game-loading-logo';
  const status=document.createElement('div');status.className='game-loading-status';
  const message=document.createElement('p');message.setAttribute('role','status');
  const percent=document.createElement('span');percent.setAttribute('aria-hidden','true');
  /* The white veil every loading screen is entered and left through: it
     covers the boat at birth and fades off it, and covers it again on the
     way out before the next scene is revealed from white. */
  const veil=document.createElement('div');veil.className='game-loading-veil';veil.setAttribute('aria-hidden','true');
  status.append(message,percent);root.append(canvas,logo,status,veil);document.body.append(root);
  /* Reduced motion, the player's own setting or the system's: the boat still
     travels with the progress, but nothing bobs, waves or glides. */
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches||!playerPrefs().motion;
  if(reduced)root.classList.add('reduced');
  const art:Partial<Record<Art,HTMLImageElement>>={},asked:Partial<Record<Art,string>>={};
  let target=0,shown=0,done=false,failed=false,gone=false,finishedAt=0,last=performance.now(),said='',counted=-1;
  /* One tip drawn as the screen goes up; the project may bring its own list
     late (the player reads its file behind the screen), like the art. */
  let tips=loadingTips(project?.settings?.loading?.tips),tip=pickLoadingTip(tips),tipAt=last;
  const picture=(src:string)=>src.startsWith('data:')?src:mediaUrl(src);
  const wordmark=(name:string)=>{const h=document.createElement('h1');h.className='game-loading-name';
    h.append(name,document.createElement('span'));logo.replaceChildren(h);};
  /* Before the project is known the corner already pulses the FD reserve;
     the game's own logo replaces it as soon as the project arrives. */
  if(simple&&!project)wordmark('FD');
  /** The project may only be known after the screen is up (the player reads
      its file behind it), so logo and art can arrive late and just appear. */
  const applyProject=(next?:LoadingProject)=>{
    if(!next)return;
    setMediaGame(next.id);
    const name=next.settings?.title?.name||next.title||'FD',logoSrc=next.settings?.title?.logo;
    if(logoSrc){const img=document.createElement('img');img.alt=name;img.onerror=()=>wordmark(name);
      img.src=picture(logoSrc);logo.replaceChildren(img);}
    else wordmark(name);
    /* A game without a title has no before-the-title: once that is known,
       the white corner gives way to the boat with its tips, revealed from
       the same white. */
    if(simple&&next.settings?.title?.enabled===false){simple=false;root.classList.remove('simple');}
    /* The simplified screen is only the logo on white: no tips to draw and
       no boat art to fetch behind it. */
    if(simple)return;
    if(next.settings?.loading?.tips){
      tips=loadingTips(next.settings.loading.tips);
      if(!tips.includes(tip)){tip=pickLoadingTip(tips,tip);tipAt=performance.now();}
    }
    for(const key of ['boat','terrain','palm','tree','shell'] as Art[]){
      const src=next.settings?.loading?.[key];
      if(!src||asked[key]===src)continue;
      asked[key]=src;const img=new Image();
      img.onload=()=>{art[key]=img;};img.onerror=()=>{delete art[key];};
      img.src=picture(src);
    }
  };
  const step=(_text:string,at:number)=>{
    if(done||failed)return;
    target=Math.max(target,loadingProgress(at));
    if(reduced)shown=target;
  };
  const hide=(instant=false)=>{
    if(gone)return;gone=true;
    /* Instant is for leaving the test or giving up, where no next screen
       is being revealed from white. */
    if(instant){window.dispatchEvent(new CustomEvent(LOADING_REVEAL_EVENT));
      root.hidden=true;root.remove();return;}
    /* Out through white: the veil covers the boat smoothly, only then the
       whole screen fades and the scene behind is revealed from white. The
       reveal event tells a waiting title its opening may begin now, not
       hidden behind this screen. Reduced motion skips the white. */
    root.classList.add('leaving');
    setTimeout(()=>{
      root.classList.add('done');
      window.dispatchEvent(new CustomEvent(LOADING_REVEAL_EVENT));
      setTimeout(()=>{root.hidden=true;root.remove();},reduced?60:WHITE_FADE_MS+80);
    },reduced?0:WHITE_FADE_MS);
  };
  const finish=()=>{
    if(done||failed)return;
    done=true;target=1;finishedAt=performance.now();
    if(reduced)shown=1;
  };
  const fail=(error:unknown)=>{
    if(done)return;failed=true;root.classList.add('failed');
    message.textContent='Não foi possível iniciar: '+(error instanceof Error?error.message:String(error));
    percent.textContent='';
  };
  const draw=(now:number)=>{
    const width=canvas.clientWidth||W,height=canvas.clientHeight||H,dpr=Math.min(devicePixelRatio||1,2);
    if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){
      canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);}
    const g=canvas.getContext('2d')!;g.setTransform(dpr,0,0,dpr,0,0);g.imageSmoothingEnabled=false;
    const scale=Math.min(width/W,height/H),ox=(width-W*scale)/2,oy=(height-H*scale)/2;
    const time=reduced?0:now;
    /* The sea, over the whole window. The terrain atlas carries its water in
       48px cells from row 480; without it, a plain sea with drawn waves. */
    g.fillStyle='#219bb0';g.fillRect(0,0,width,height);
    const terrain=art.terrain,atlas=terrain&&terrain.naturalWidth>=576&&terrain.naturalHeight>=624?terrain:undefined;
    if(atlas){const tile=30*scale;
      for(let y=0,row=0;y<height;y+=tile,row++)for(let x=0,col=0;x<width;x+=tile,col++)
        g.drawImage(atlas,48*((col*7+row*11)%12),480+48*((col+row)%3),48,48,x,y,tile,tile);}
    const shade=g.createLinearGradient(0,0,0,height);
    shade.addColorStop(0,'rgba(24,118,153,.28)');shade.addColorStop(.55,'rgba(44,150,178,.09)');
    shade.addColorStop(1,'rgba(13,72,109,.72)');g.fillStyle=shade;g.fillRect(0,0,width,height);
    g.save();g.strokeStyle='rgba(230,250,244,.35)';g.lineWidth=Math.max(1.5,2*scale);g.lineCap='round';
    for(let row=0;row<9;row++){const y=(row*52+26)*scale+oy%52-26,drift=(time/28+row*37)%72*scale;
      for(let x=-72*scale+drift;x<width;x+=72*scale){
        g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+18*scale,y-5*scale,x+36*scale,y);g.stroke();}}
    g.restore();
    g.translate(ox,oy);g.scale(scale,scale);
    const path=(points:readonly (readonly number[])[])=>{g.beginPath();
      points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();};
    const ground=(points:readonly (readonly number[])[],sy:number,fill:string)=>{
      path(points);g.save();g.clip();g.fillStyle=fill;g.fillRect(480,165,200,140);
      if(atlas)for(let y=168;y<309;y+=24)for(let x=480;x<680;x+=24)
        g.drawImage(atlas,0,sy,48,48,x,y,24,24);
      g.restore();};
    g.save();g.lineJoin='round';path(ISLAND);g.strokeStyle='#bbe8cb';
    g.globalAlpha=.68;g.lineWidth=7;g.stroke();g.restore();
    ground(ISLAND,192,'#f8dc92');ground(GRASS,48,'#a8cd4c');
    if(art.shell){g.drawImage(art.shell,539,249,14,14);g.drawImage(art.shell,632,245,12,12);}
    if(art.tree)g.drawImage(art.tree,579,180,51,76);
    else{g.fillStyle='#8a5a33';g.fillRect(601,224,7,30);g.fillStyle='#4e9a3d';
      for(const [x,y,r] of [[604,206,24],[588,218,16],[620,218,16]] as const){
        g.beginPath();g.arc(x,y,r,0,7);g.fill();}}
    const palm=(x:number,y:number,w:number,h:number)=>{
      if(art.palm){g.drawImage(art.palm,x,y,w,h);return;}
      g.strokeStyle='#8a5a33';g.lineWidth=5;g.lineCap='round';g.beginPath();
      g.moveTo(x+w/2,y+h);g.quadraticCurveTo(x+w/2-4,y+h/2,x+w/2+3,y+8);g.stroke();
      g.strokeStyle='#3f9e4d';g.lineWidth=4;
      for(const bend of [-1,-.5,0,.5,1]){g.beginPath();g.moveTo(x+w/2+3,y+8);
        g.quadraticCurveTo(x+w/2+3+bend*w*.45,y-4,x+w/2+3+bend*w*.62,y+12);g.stroke();}};
    palm(522,176,48,72);palm(610,204,36,54);
    /* The route and the boat: its place is the progress, nothing else moves it. */
    const bx=ROUTE.from+(ROUTE.to-ROUTE.from)*shown,by=ROUTE.y+(reduced?0:Math.sin(time/460)*2);
    for(let x=ROUTE.from;x<=ROUTE.to;x+=15){if(Math.abs(x-bx)<30)continue;
      g.fillStyle=x<bx?'#fff5d5':'rgba(214,241,228,.56)';g.fillRect(x-2,ROUTE.y+2,5,3);}
    g.save();g.globalAlpha=.72;g.fillStyle='#d9f6ec';
    for(let j=0;j<4;j++){const off=reduced?0:(time/75)%12,x=bx-28-j*11-off;
      g.fillRect(x,by-5-j*2,8,2);g.fillRect(x,by+9+j*2,8,2);}
    g.restore();
    if(art.boat)g.drawImage(art.boat,bx-30,by-30,60,60);
    else{g.fillStyle='#fff6e3';g.beginPath();g.moveTo(bx+2,by-28);g.lineTo(bx+2,by+2);
      g.lineTo(bx+24,by+2);g.closePath();g.fill();
      g.fillStyle='#f2e3c2';g.beginPath();g.moveTo(bx-2,by-22);g.lineTo(bx-2,by+2);
      g.lineTo(bx-18,by+2);g.closePath();g.fill();
      g.strokeStyle='#8a5a33';g.lineWidth=3;g.beginPath();g.moveTo(bx,by-30);g.lineTo(bx,by+8);g.stroke();
      g.fillStyle='#b06a35';g.beginPath();g.moveTo(bx-26,by+6);g.lineTo(bx+28,by+6);
      g.lineTo(bx+18,by+18);g.lineTo(bx-16,by+18);g.closePath();g.fill();}
  };
  const loop=(now:number)=>{
    if(!root.isConnected)return;
    /* The glide holds the frame time between 0 and 100ms and the boat
       between the start and its target: a frame stamped earlier than the
       last one can no longer sail it backwards into a negative percentage. */
    const dt=now-last;last=now;
    shown=reduced?target:loadingStep(shown,target,dt);
    if(!simple)draw(now);
    if(!simple&&!failed){
      if(!done&&now-tipAt>=TIP_MS){tip=pickLoadingTip(tips,tip);tipAt=now;}
      const at=done&&shown>=1?1:loadingProgress(shown),text=loadingMessage(at,tip),count=loadingPercent(shown,done);
      if(text!==said){said=text;message.textContent=text;
        message.classList.remove('tip-in');void message.offsetWidth;message.classList.add('tip-in');}
      if(count!==counted){counted=count;percent.textContent=count+'%';}}
    /* Arrived and read, then the same fade out as always. */
    if(done&&shown>=1&&now-finishedAt>350)hide();
    if(root.isConnected)requestAnimationFrame(loop);
  };
  applyProject(project);step('',0);requestAnimationFrame(loop);
  return {get done(){return done;},step,finish,hide,fail,project:applyProject};
}
/** Every picture and sound named anywhere in the project, plus the sounds of the engine. */
export function assetsOf(data:unknown){
  const images=new Set<string>(),sounds=new Set<string>(Object.values(GAME_SOUNDS).map(s=>s.src));
  const walk=(v:unknown)=>{
    if(typeof v==='string'){
      if(v.startsWith('data:image/')||/^[^\n]{1,300}\.(png|jpe?g|webp|gif|svg)$/i.test(v))images.add(v);
      else if(/^[^\n]{1,300}\.(ogg|wav|mp3|m4a)$/i.test(v))sounds.add(v);
    }else if(v&&typeof v==='object')for(const x of Object.values(v))walk(x);
  };
  walk(data);
  return {images:[...images],sounds:[...sounds]};
}
export async function preload(project:{id:string},data:unknown,progress:(text:string,at:number)=>void){
  setMediaGame(project.id);
  const {images,sounds}=assetsOf(data),total=images.length+sounds.length+2;
  let ready=0;
  const track=(text:string,work:Promise<unknown>)=>Promise.race([work,new Promise(r=>setTimeout(r,PATIENCE))])
    .catch(()=>{}).then(()=>{progress(text,.1+.8*(++ready/total));});
  await Promise.all([
    // The same cache the map is drawn from, so nothing is decoded again in play.
    ...images.map(src=>track('Carregando imagens…',imageOf({image:src}).decode())),
    // Read to the end, so the browser keeps the file for when it is first played.
    ...sounds.map(src=>track('Carregando sons…',fetch(mediaUrl(src)).then(r=>r.blob()))),
    track('Carregando casas…',houseArtReady()),
    track('Carregando fontes…',Promise.all(['600 16px Fredoka','400 16px Nunito','700 16px Nunito'].map(f=>document.fonts.load(f))))
  ]);
}
/** Let the first rendered frames warm their textures behind the loading screen.
 * A slow GPU must not turn a fixed 30-frame wait into half a minute. */
export const settle=(frames=20,maxMs=1500)=>new Promise<void>(done=>{
  const deadline=performance.now()+maxMs;
  const next=()=>{if(--frames<=0||performance.now()>=deadline)done();else requestAnimationFrame(next);};
  requestAnimationFrame(next);
});
