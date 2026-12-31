/** The game's loading screen, in numbers: the boat's place on its route is the
 *  real share of the preload that is done, and only finishing puts it at the
 *  island. Pure, so the bands and the ceiling are testable without a browser. */
/** What the screen says at each share of the way. The last line is arrival. */
export function loadingMessage(at:number){
  if(at>=1)return 'Chegamos à ilha!';
  if(at<.22)return 'Carregando as artes';
  if(at<.65)return 'Carregando os cenários';
  if(at<.9)return 'Preparando os moradores';
  return 'Últimos ajustes';
}
/** A step never claims the whole way: 100% belongs to `finish()` alone, when
 *  the game behind the screen is really ready to be shown. */
export function loadingProgress(at:number,finished=false){
  if(finished)return 1;
  return Number.isFinite(at)?Math.min(.99,Math.max(0,at)):0;
}
