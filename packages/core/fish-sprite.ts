/** The engine ships no fish: a game's species are items of its own economy, with their pictures. */
import type {Economy} from './storage.ts';
type FishItem=Economy['items'][number];
let items:readonly FishItem[]=[];
/** The screen that opens a game hands over its items. */
export const useGameItems=(list:readonly FishItem[]|undefined)=>{items=list??[];};
/** Generic stand-in for a catch whose item has no picture. */
export const fishSprite='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="48" height="32"><path d="M6 16c8-13 22-13 30 0-8 13-22 13-30 0z" fill="#8fb6c9" stroke="#2f3b4a" stroke-width="2"/><path d="M36 16l9-9v18z" fill="#8fb6c9" stroke="#2f3b4a" stroke-width="2"/><circle cx="14" cy="13" r="2" fill="#2f3b4a"/></svg>');
/** Older documents may still call their first fish `fish`. */
export const fishArt=(id:string)=>items.find(i=>i.id===id)??(id==='fish'?items.find(i=>i.id==='peixe'):undefined);
export const fishDisplay=(item:FishItem):FishItem=>item;
