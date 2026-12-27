/** The player's own volume settings. Separate from recipe mix, so fx.clear never resets them. */
import {buses,defaultMix} from './effects.ts';
import type {AudioMix} from './effects.ts';
export const AUDIO_PREFS_KEY='freedom:audio:v1';
type Store={getItem(k:string):string|null;setItem(k:string,v:string):void};
export const fullVolume=():AudioMix=>({master:1,music:1,ambience:1,sfx:1,voice:1});
export function loadAudioPrefs(store?:Store):AudioMix{
 const prefs=fullVolume();
 try{const raw=JSON.parse(store?.getItem(AUDIO_PREFS_KEY)??'{}');for(const k of ['master',...buses] as const)if(typeof raw[k]==='number'&&raw[k]>=0&&raw[k]<=1)prefs[k]=raw[k];}catch{/* corrupted settings fall back to full volume */}
 return prefs;
}
export function saveAudioPrefs(prefs:AudioMix,store?:Store){try{store?.setItem(AUDIO_PREFS_KEY,JSON.stringify(prefs));return true;}catch{return false;}}
export const effectiveMix=(mix:AudioMix=defaultMix(),prefs:AudioMix=fullVolume()):AudioMix=>({master:mix.master*prefs.master,music:mix.music*prefs.music,ambience:mix.ambience*prefs.ambience,sfx:mix.sfx*prefs.sfx,voice:mix.voice*prefs.voice});
