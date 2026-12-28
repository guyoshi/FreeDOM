/** Browser side of the player's settings, shared by every screen and effect. */
import {loadPlayerPrefs,savePlayerPrefs} from '../core/player-prefs.ts';
import type {PlayerPrefs} from '../core/player-prefs.ts';
const storage=()=>{try{return localStorage;}catch{return undefined;}};
export const playerPrefs=()=>loadPlayerPrefs(storage());
export const setPlayerPrefs=(patch:Partial<PlayerPrefs>)=>{savePlayerPrefs({...playerPrefs(),...patch},storage());};
