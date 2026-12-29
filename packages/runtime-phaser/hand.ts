/** The item in the player's hand, shared by giving, gifting and placing on the ground.
 * Using one (or a chosen amount) does not put the rest away: while the inventory
 * still holds the item it stays in hand, ready for the next click; the amount
 * handed over next time never exceeds what is left. When it runs out, the hand
 * is empty on its own. Right click / Esc is what puts it away early. */
import type {Counts} from '../core/storage.ts';

/** What stays in hand after a use, or undefined when nothing is left. */
export function handLeft(item:string,inventory:Counts,amount=1):{item:string;amount:number}|undefined{
  const left=inventory[item]??0;
  return left>0?{item,amount:Math.max(1,Math.min(amount,left))}:undefined;
}
