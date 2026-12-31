/** Browser side of the player's settings, shared by every screen and effect. */
import {loadPlayerPrefs,savePlayerPrefs} from '../core/player-prefs.ts';
import type {PlayerPrefs} from '../core/player-prefs.ts';
const storage=()=>{try{return localStorage;}catch{return undefined;}};
export const playerPrefs=()=>loadPlayerPrefs(storage());
export const setPlayerPrefs=(patch:Partial<PlayerPrefs>)=>{savePlayerPrefs({...playerPrefs(),...patch},storage());};

/** Alternative menus on a screen root (the title): same glass classes the
 *  HUD toggles, so title buttons match the windows. Light quality keeps the
 *  translucency and drops the blur. */
export const applyMenuStyle=(root:HTMLElement)=>{const prefs=playerPrefs(),glass=prefs.menuStyle==='alternativo';
  root.classList.toggle('gh-glass',glass);root.classList.toggle('gh-glass-lite',glass&&prefs.quality==='leve');};
