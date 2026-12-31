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
/** Every loading screen is entered and left through white, smoothly: the
 *  scene before fades to white, the boat appears out of it, and on arrival
 *  the screen fades back to white before the next scene is revealed from
 *  it. One rule for every road (opening, iniciar, continuar, pular, player),
 *  because it lives in the screen itself. The reveal event fires when the
 *  white is full and the next scene starts appearing, so a title waiting
 *  behind the screen only then begins its own born-from-white opening. */
export const LOADING_REVEAL_EVENT='freedom:loading-reveal';
export const WHITE_FADE_MS=600;
/** A step never claims the whole way: 100% belongs to `finish()` alone, when
 *  the game behind the screen is really ready to be shown. */
export function loadingProgress(at:number,finished=false){
  if(finished)return 1;
  return Number.isFinite(at)?Math.min(.99,Math.max(0,at)):0;
}
