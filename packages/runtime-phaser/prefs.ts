/** Browser side of the player's settings, shared by every screen and effect. */
import {loadPlayerPrefs,savePlayerPrefs,PLAYER_PREFS_KEY} from '../core/player-prefs.ts';
import type {PlayerPrefs} from '../core/player-prefs.ts';
const storage=()=>{try{return localStorage;}catch{return undefined;}};
/** The settings are asked for many times per frame (every thing on screen asks its quality), and
 *  reading them from the browser means reading and decoding the same text again each time. The
 *  answer is kept while the stored text is the same, so another tab or window changing it is
 *  still seen. Whoever reads must not change the object. */
let kept:{text:string|null;prefs:PlayerPrefs}|undefined;
const stored=()=>{try{return storage()?.getItem(PLAYER_PREFS_KEY)??null;}catch{return null;}};
export const playerPrefs=()=>{
  const text=stored();
  if(kept&&kept.text===text)return kept.prefs;
  const prefs=loadPlayerPrefs(storage());
  kept={text,prefs};return prefs;
};
export const setPlayerPrefs=(patch:Partial<PlayerPrefs>)=>{savePlayerPrefs({...playerPrefs(),...patch},storage());kept=undefined;};

/** Menus are always glass. Light quality keeps the translucency and drops
 *  the blur, which is the expensive part on a big window. */
export const applyMenuQuality=(root:HTMLElement)=>{
  root.classList.toggle('gh-glass-lite',playerPrefs().quality==='leve');};
