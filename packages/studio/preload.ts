/** Loading screen of the player: everything the game draws or plays is fetched and decoded before it starts. */
import {loadingScreen} from '../runtime-phaser/loading.ts';
import {houseArtReady} from '../runtime-phaser/house-art.ts';
import {setMediaGame,mediaUrl} from '../runtime-phaser/game-media.ts';
import {imageOf} from './canvas.ts';
import {GAME_SOUNDS} from './game-sfx.ts';
import './preload.css';

/** A file that never answers cannot hold the player outside the game. */
const PATIENCE=15000;
export function showLoading(){
  const root=document.createElement('div');root.className='game-loading';root.setAttribute('role','status');
  root.innerHTML='<img src="/brand/freedom-logo-animated.svg" alt=""><i><b></b></i><p></p>';
  document.body.append(root);
  const screen=loadingScreen(root);screen.step('Abrindo o jogo…',.05);
  return screen;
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
/** Lets the first frames, where the textures go to the video card, happen behind the screen. */
export const settle=(frames=20)=>new Promise<void>(done=>{const next=()=>{if(--frames<=0)done();else requestAnimationFrame(next);};requestAnimationFrame(next);});
