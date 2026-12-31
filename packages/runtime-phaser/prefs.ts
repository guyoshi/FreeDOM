/** Browser side of the player's settings, shared by every screen and effect. */
import {loadPlayerPrefs,savePlayerPrefs,PLAYER_PREFS_KEY} from '../core/player-prefs.ts';
import type {PlayerPrefs} from '../core/player-prefs.ts';
const storage=()=>{try{return localStorage;}catch{return undefined;}};
/** One in-memory snapshot: hot render paths must not call synchronous
 * localStorage for each sprite. Settings writes and cross-tab events update it.
 * Never mutate the returned snapshot. */
let kept:PlayerPrefs|undefined;
if(typeof window!=='undefined')window.addEventListener('storage',e=>{
  if(e.key===PLAYER_PREFS_KEY||e.key===null)kept=undefined;
});
export const playerPrefs=()=>kept??=loadPlayerPrefs(storage());
export const setPlayerPrefs=(patch:Partial<PlayerPrefs>)=>{
  kept={...playerPrefs(),...patch};savePlayerPrefs(kept,storage());
};

/** Menus are always glass. Light quality keeps the translucency and drops
 *  the blur, which is the expensive part on a big window. */
export const applyMenuQuality=(root:HTMLElement)=>{
  root.classList.toggle('gh-glass-lite',playerPrefs().quality==='leve');};
