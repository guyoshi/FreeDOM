/** Camping out: who sometimes pitches their own tent far from the village and
 * sleeps there, even with a house. The engine only reads the character sheet:
 * `profile.camp` (0 to 1, the chance on a given night) wins when the game
 * sets it; without it the chance comes from the traits already on the sheet,
 * so no game data has to change for adventurers to exist. Nobody without an
 * adventurer's trait (and no explicit chance) ever camps: not everyone is an
 * adventurer, and among those who are, some go more often than others. */
import type {Character} from './characters.ts';

type Profile=NonNullable<Character['profile']>;
const plain=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
/** Trait words that mark an adventurer, strongest first, with the nightly chance each carries. */
const MARKS:[RegExp,number][]=[
  [/aventureir|desbravador|explorador|nomade|viajante|andarilh|adventur|explorer|wanderer|nomad/,0.45],
  [/curios|inquiet|sonhador|natureza|ar livre|curious|restless|dreamer|outdoors/,0.18],
];
/** Chance (0 to 1) that this character camps out on a given night, tent in bag permitting. */
export function campChance(profile:Profile|undefined):number{
  if(!profile)return 0;
  if(profile.camp!==undefined)return Math.min(1,Math.max(0,profile.camp));
  const traits=profile.traits.map(plain);
  let chance=0;
  for(const [mark,value] of MARKS)if(traits.some(t=>mark.test(t)))chance=Math.max(chance,value);
  if(!chance)return 0;
  // A second adventurer mark, or a love of the outdoors in the interests, goes more often.
  const marks=MARKS.filter(([mark])=>traits.some(t=>mark.test(t))).length;
  const outdoors=Object.entries(profile.interests??{}).some(([topic,value])=>value>=2&&/natureza|aventura|explor|viagem|outdoors|adventure/.test(plain(topic)));
  return Math.min(0.75,chance+(marks>1?0.12:0)+(outdoors?0.1:0));
}
