/** A resident's own little purse: money for personal tastes, apart from the community's money.
 * The player hands it over as a present; a spender goes through it faster than a saver.
 * Nothing here touches the player's store: pure rules only. */
import * as z from 'zod';
export const PURSE_PROFILES=['poupador','equilibrado','gastador'] as const;
export type PurseProfile=typeof PURSE_PROFILES[number];
/** How much of the purse one treat may take at a time: the spender digs deeper than the saver. */
export const PURSE_SHARE:Record<PurseProfile,number>={poupador:.15,equilibrado:.35,gastador:.6};
export const PURSE_LABELS:Record<PurseProfile,string>={poupador:'Poupador',equilibrado:'Equilibrado',gastador:'Gastador'};
/** Money each resident keeps, by character id. */
export const pursesSchema=z.record(z.string().min(1).max(100),z.number().int().min(0).max(999999999));
/** Most are balanced; a few hold on to it and a few go through it. Settled by the character, the
 * same in every game, unless the project chose one in the profile. */
export function purseProfile(id:string,chosen?:PurseProfile):PurseProfile{
  if(chosen)return chosen;
  let hash=0;for(let i=0;i<id.length;i++)hash=(hash*31+id.charCodeAt(i))>>>0;
  return (['poupador','gastador','equilibrado','equilibrado','equilibrado'] as const)[hash%5];
}
/** What one personal treat may take from the purse, never more than it holds. */
export const partOfPurse=(money:number,profile:PurseProfile)=>Math.floor(Math.max(0,money)*PURSE_SHARE[profile]);
/** Pays for something personal; the caller keeps what is left. */
export function spendFromPurse(money:number,amount:number){
  if(!Number.isInteger(amount)||amount<0||amount>money)throw Error('Dinheiro insuficiente.');
  return money-amount;
}
