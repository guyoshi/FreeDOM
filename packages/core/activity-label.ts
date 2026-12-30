/** What a resident is doing, as one honest line over their head and in the HUD.
 *
 * Every system that knows something about a resident offers a candidate with a
 * priority; this board picks one and, just as important, keeps showing it for a
 * while. Without the hold, a butterfly, a neighbour and the routine would take
 * turns every tick and the line would flicker instead of telling a story.
 *
 * Priority bands (higher wins; a challenger must beat the current line by more
 * than the margin to interrupt it before its hold runs out, urgent lines always
 * interrupt):
 *   100 urgent    starving, exhausted, no bed
 *    85 order     work the player asked for, building, fishing, eating
 *    75 social    talking, a little scene, a gathering, falling out
 *    60 routine   the daily-life activity, sleeping, rain shelter
 *    45 errand    waste bag, fetching a tool, waiting on ingredients
 *    35 sighting  a butterfly, a bird, another small animal nearby
 *    25 ambience  admiring the sea, the sunset, stars, flowers, shade
 *    10 idle      strolling, standing about (the honest fallback)
 *
 * To expand: offer another candidate from the game (see `activityCandidates`
 * in game.ts), or add a sighting/ambience line to the catalogues below. A game
 * may override sighting lines per creature id through `sightingLabel`. */
export const ACTIVITY_PRIORITY={urgent:100,order:85,social:75,routine:60,errand:45,sighting:35,ambience:25,idle:10} as const;
export type ActivityCandidate={/** Stable identity: the same doing keeps the same id, so the hold can recognise it. */
  id:string;label:string;priority:number};
export type ShownActivity=ActivityCandidate&{since:number};
/** Ticks a line stays up at least (300 ms each: about four seconds). */
export const ACTIVITY_HOLD_TICKS=14;
/** How much stronger a challenger must be to cut a line short. */
export const ACTIVITY_MARGIN=15;

const strongest=(list:readonly ActivityCandidate[])=>list.reduce<ActivityCandidate|undefined>(
  (best,c)=>c.label&&(!best||c.priority>best.priority)?c:best,undefined);

/** Pure choice: given what is shown now and what could be shown, what shows next. */
export function chooseActivity(current:ShownActivity|undefined,candidates:readonly ActivityCandidate[],tick:number,
  hold=ACTIVITY_HOLD_TICKS,margin=ACTIVITY_MARGIN):ShownActivity|undefined{
  const best=strongest(candidates);
  if(!best)return current&&tick-current.since<hold?current:undefined;
  if(!current)return {...best,since:tick};
  const same=candidates.find(c=>c.id===current.id);
  if(same&&same.id===best.id)return {...same,since:current.since};
  const held=tick-current.since<hold;
  // Urgent news and clearly stronger doings cut in; the rest waits its turn,
  // and a line whose doing just ended still finishes its few seconds.
  if(best.priority>=ACTIVITY_PRIORITY.urgent||best.priority>current.priority+margin||!held&&best.priority>=current.priority||!same&&!held)
    return {...best,since:tick};
  return same?{...same,since:current.since}:current;
}

/** One shown line per resident, updated once per tick at most. */
export class ActivityLabels{
  private shown=new Map<string,ShownActivity>();private at=new Map<string,number>();
  label(id:string,candidates:readonly ActivityCandidate[],tick:number):string{
    if(this.at.get(id)!==tick){
      this.at.set(id,tick);
      const next=chooseActivity(this.shown.get(id),candidates,tick);
      if(next)this.shown.set(id,next);else this.shown.delete(id);
    }
    return this.shown.get(id)?.label??'';
  }
  forget(id:string){this.shown.delete(id);this.at.delete(id);}
}

/** Lines for a small animal noticed nearby, by wildlife behaviour. */
export const SIGHTING_LABELS:Record<string,string>={
  flit:'Viu uma borboleta',bird:'Viu um passarinho',gull:'Olhando as gaivotas',
  hive:'Ouvindo as abelhas',hover:'Viu uma libélula',hop:'Viu um sapinho',
  crawl:'Viu uma joaninha',bask:'Viu um lagarto no sol',walk:'Viu um bichinho',
  swim:'Olhando os peixes',
};
/** The line for one creature: the game's own wording for that id wins, then the
 * behaviour catalogue, then a plain honest line. */
export function sightingLabel(creature:{id:string;behavior:string},overrides?:Record<string,string>):string{
  return overrides?.[creature.id]??SIGHTING_LABELS[creature.behavior]??'Viu um bichinho';
}

export type AmbienceContext={hour:number;weather:string;dark:boolean;nearWater:boolean;nearFlowers:boolean;
  nearTree:boolean;nearFire:boolean;heat?:boolean};
/** Quiet lines for standing in a place, from what is actually around. The choice
 * rotates slowly (one window a minute) and differs per resident, so two people
 * by the sea do not read the same line in lockstep, and nobody flickers. */
export function ambienceLabel(id:string,tick:number,ctx:AmbienceContext):string|undefined{
  const lines:string[]=[];
  if(ctx.weather!=='clear')lines.push(ctx.weather==='storm'?'Ouvindo a tempestade':'Olhando a chuva');
  if(ctx.nearWater&&ctx.hour>=17&&ctx.hour<19.5)lines.push('Vendo o pôr do sol no mar');
  else if(ctx.nearWater)lines.push('Admirando o mar','Ouvindo as ondas');
  if(ctx.dark&&ctx.weather==='clear')lines.push('Olhando as estrelas','Procurando vagalumes');
  if(ctx.nearFire)lines.push('Aquecendo as mãos na fogueira','Olhando o fogo');
  if(ctx.nearFlowers&&!ctx.dark)lines.push('Cheirando as flores','Olhando as flores');
  if(ctx.nearTree&&!ctx.dark)lines.push(ctx.heat?'Descansando na sombra':'Ouvindo as folhas');
  if(ctx.heat&&!ctx.dark)lines.push('Procurando uma sombra');
  if(!lines.length)return undefined;
  let hash=0;const seed=id+':'+Math.floor(tick/200);
  for(let i=0;i<seed.length;i++)hash=(Math.imul(hash,31)+seed.charCodeAt(i))>>>0;
  return lines[hash%lines.length];
}
