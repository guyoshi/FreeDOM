/** What the player chooses in Configurações. Volume lives in audio-prefs. Storage is passed in. */
import {cleanBindings} from './key-bindings.ts';
import type {Bindings} from './key-bindings.ts';
export const PLAYER_PREFS_KEY='freedom:player:v1';
type Store={getItem(k:string):string|null;setItem(k:string,v:string):void};
export type PlayerPrefs={textSpeed:'slow'|'normal'|'instant';discoveryHints:boolean;motion:boolean;weather:'all'|'reduced';pauseOnBlur:boolean;uiScale:90|100|115;swapSticks:boolean;showNames:boolean;vibration:boolean;/** Performance: 'leve' paints the game at a lower resolution. */ quality:'alta'|'leve';/** Physical render resolution, independent of UI and camera zoom. */renderScale:50|65|85|100;frameLimit:30|60;shadows:boolean;lamps:boolean;cursorSpeed:'slow'|'normal'|'fast';/** Modo DEV: session tooling, never part of a game save. */devMode:boolean;bindings:Bindings};
export const defaultPlayerPrefs=():PlayerPrefs=>({textSpeed:'normal',discoveryHints:true,motion:true,weather:'all',pauseOnBlur:true,uiScale:100,swapSticks:false,showNames:false,vibration:true,quality:'alta',renderScale:85,frameLimit:60,shadows:true,lamps:true,cursorSpeed:'normal',devMode:false,bindings:{}});
const allowed:{[K in Exclude<keyof PlayerPrefs,'bindings'>]:readonly PlayerPrefs[K][]}={textSpeed:['slow','normal','instant'],discoveryHints:[true,false],motion:[true,false],weather:['all','reduced'],pauseOnBlur:[true,false],uiScale:[90,100,115],swapSticks:[true,false],showNames:[true,false],vibration:[true,false],quality:['alta','leve'],renderScale:[50,65,85,100],frameLimit:[30,60],shadows:[true,false],lamps:[true,false],cursorSpeed:['slow','normal','fast'],devMode:[true,false]};
export function loadPlayerPrefs(store?:Store):PlayerPrefs{
 const prefs=defaultPlayerPrefs();
 try{const raw=JSON.parse(store?.getItem(PLAYER_PREFS_KEY)??'{}');prefs.bindings=cleanBindings(raw.bindings);for(const k of Object.keys(allowed) as (keyof typeof allowed)[])if((allowed[k] as readonly unknown[]).includes(raw[k]))(prefs as Record<string,unknown>)[k]=raw[k];}catch{/* corrupted settings fall back to the defaults */}
 return prefs;
}
export function savePlayerPrefs(prefs:PlayerPrefs,store?:Store){try{store?.setItem(PLAYER_PREFS_KEY,JSON.stringify(prefs));return true;}catch{return false;}}

/** Graphics presets change presentation only, never the game save or simulation. */
export type GraphicsPreset='performance'|'balanced'|'quality';
type GraphicsFields=Pick<PlayerPrefs,'quality'|'renderScale'|'frameLimit'|'shadows'|'lamps'|'motion'|'weather'>;
export const GRAPHICS_PRESETS:Record<GraphicsPreset,GraphicsFields>={
  performance:{quality:'leve',renderScale:65,frameLimit:30,shadows:false,lamps:false,motion:false,weather:'reduced'},
  balanced:{quality:'alta',renderScale:85,frameLimit:60,shadows:true,lamps:true,motion:true,weather:'all'},
  quality:{quality:'alta',renderScale:100,frameLimit:60,shadows:true,lamps:true,motion:true,weather:'all'},
};
export function graphicsPresetOf(prefs:PlayerPrefs):GraphicsPreset|'custom'{
  for(const name of Object.keys(GRAPHICS_PRESETS) as GraphicsPreset[]){
    const preset=GRAPHICS_PRESETS[name];
    if((Object.keys(preset) as (keyof GraphicsFields)[]).every(k=>prefs[k]===preset[k]))return name;
  }
  return 'custom';
}
/** Teto do desenho em telas de alta densidade (Fase Final do plano visual, decisão do criador em
 *  31/12/2026): em tela de 200% o jogo não desenha mais do que 1,5 pixel por pixel da página — o
 *  Equilibrado (85%) cai de 1,7× para 1,5× e o Qualidade (100%) de 2× para 1,5×. Em tela normal
 *  (100%) e em 125/150% nada muda: 50/65/85/100% continuam valendo como eram. */
export const MAX_RENDER_SCALE=1.5;
/** Same CSS viewport and hit coordinates at any render resolution. */
export function renderPixelRatio(dpr:number,scale:PlayerPrefs['renderScale']){
  return Math.min(MAX_RENDER_SCALE,Math.min(2,Math.max(1,Number.isFinite(dpr)?dpr:1))*scale/100);
}
/** Next scheduled visual frame; preserve cadence at 120/144 Hz and skip missed
 * frames rather than replaying them. Simulation updates are independent. */
export function frameDeadline(now:number,deadline:number,limit:PlayerPrefs['frameLimit']):number|undefined{
  const period=1000/limit;
  if(deadline&&now+.5<deadline)return undefined;
  if(!deadline||now-deadline>period*4)return now+period;
  return deadline+(Math.floor(Math.max(0,now-deadline)/period)+1)*period;
}
