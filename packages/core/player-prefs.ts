/** What the player chooses in Configurações. Volume lives in audio-prefs. Storage is passed in. */
import {cleanBindings} from './key-bindings.ts';
import type {Bindings} from './key-bindings.ts';
export const PLAYER_PREFS_KEY='freedom:player:v1';
type Store={getItem(k:string):string|null;setItem(k:string,v:string):void};
export type PlayerPrefs={textSpeed:'slow'|'normal'|'instant';motion:boolean;weather:'all'|'reduced';pauseOnBlur:boolean;uiScale:90|100|115;swapSticks:boolean;showNames:boolean;vibration:boolean;/** Performance: 'leve' paints the game at a lower resolution. */ quality:'alta'|'leve';/** Menu look: classic opaque panels, or alternative glass over a blurred scene. */ menuStyle:'classico'|'alternativo';lamps:boolean;cursorSpeed:'slow'|'normal'|'fast';bindings:Bindings};
export const defaultPlayerPrefs=():PlayerPrefs=>({textSpeed:'normal',motion:true,weather:'all',pauseOnBlur:true,uiScale:100,swapSticks:false,showNames:false,vibration:true,quality:'alta',menuStyle:'classico',lamps:true,cursorSpeed:'normal',bindings:{}});
const allowed:{[K in Exclude<keyof PlayerPrefs,'bindings'>]:readonly PlayerPrefs[K][]}={textSpeed:['slow','normal','instant'],motion:[true,false],weather:['all','reduced'],pauseOnBlur:[true,false],uiScale:[90,100,115],swapSticks:[true,false],showNames:[true,false],vibration:[true,false],quality:['alta','leve'],menuStyle:['classico','alternativo'],lamps:[true,false],cursorSpeed:['slow','normal','fast']};
export function loadPlayerPrefs(store?:Store):PlayerPrefs{
 const prefs=defaultPlayerPrefs();
 try{const raw=JSON.parse(store?.getItem(PLAYER_PREFS_KEY)??'{}');prefs.bindings=cleanBindings(raw.bindings);for(const k of Object.keys(allowed) as (keyof typeof allowed)[])if((allowed[k] as readonly unknown[]).includes(raw[k]))(prefs as Record<string,unknown>)[k]=raw[k];}catch{/* corrupted settings fall back to the defaults */}
 return prefs;
}
export function savePlayerPrefs(prefs:PlayerPrefs,store?:Store){try{store?.setItem(PLAYER_PREFS_KEY,JSON.stringify(prefs));return true;}catch{return false;}}
