/** The game's loading screen, in numbers: the boat's place on its route is the
 *  real share of the preload that is done, and only finishing puts it at the
 *  island. Pure, so the ceiling, the glide and the tips are testable without
 *  a browser. The screen itself is packages/studio/preload.ts. */

/** What the screen says once the boat has really docked. */
export const LOADING_ARRIVAL='Chegamos à ilha!';

/** The tips the screen shows while it loads, one at a time, drawn at random
 *  and swapped every few seconds. These are the island game's own; a game
 *  replaces them with its own list in `settings.loading.tips` (the same
 *  place its loading art lives), and only then do these stop showing. */
export const LOADING_TIPS:readonly string[]=[
  'Fome zerada vira mau humor. Ninguém trabalha bem de barriga vazia, nem morador fofo.',
  'Casa vazia, comida guardada e boa reputação chamam visitante de barco. Prepare o tapete de areia.',
  'Receita só entra na Coleção depois de feita uma vez. Ler o cardápio não conta como cozinhar.',
  'Faltou ferramenta? Se tiver no armazém, o morador busca sozinho. Se não tiver, o balão entrega o drama.',
  'Dá pra enfileirar até três ordens clicando nos lugares. Seu dedo vira gerente da ilha.',
  'Mercado abastecido deixa morador contente. Pirulito também é política de bem-estar.',
  'Colmeia na árvore tem mel, mas as abelhas cobram pedágio em perseguição.',
  'Vagalume só aparece com a noite fechada. Ele não gosta de plateia no entardecer.',
  'Na onda de calor, sombra vale ouro. Morador no sol trabalha mais devagar e cansa mais rápido.',
  'Peixe gosta de manhãzinha e fim de tarde. No sol do meio-dia, ele também tira folga.',
  'Habilidade de nível 2 é escolha pra vida toda. Pense antes de assinar o contrato com a ilha.',
  'Amizade sobe conversando e presenteando. Coração não se compra no mercado, infelizmente.',
  'Chuva longa pede abrigo. Morador molhado e faminto é combo de reclamação.',
  'Ferramenta desgasta, mas não quebra de vez. Consertar tudo numa ida economiza perna.',
  'A cachoeira do norte marca o começo do rio. Chegue perto pra ouvir a água contando segredo.',
  'Animal de fazenda raro é só estilo. A produção continua igual, sem truque de cor.',
  'Mural aparece depois da primeira casa e de cuidar da comida. Burocracia de ilha, mas com madeira.',
  'Areia escura perto da água é a maré baixa deixando recado. A praia também tem memória.',
  'Morador cansado sem cama reclama com razão. Banco e cama são tecnologia de ponta.',
  'Botão direito cancela a escolha de ordens. É o freio de emergência do dedo gerente.',
];

/** The game's own tips when it brings a usable list, the defaults otherwise.
 *  Blanks and repeats are dropped, so the draw below never lands on nothing
 *  or on the same line twice through a duplicated entry. */
export function loadingTips(custom?:readonly string[]|null):readonly string[]{
  const clean=[...new Set((custom??[]).map(tip=>typeof tip==='string'?tip.trim():'').filter(Boolean))];
  return clean.length?clean:LOADING_TIPS;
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

/** One tip drawn at random, never the one already on screen when there is
 *  another to show. A broken random source still lands on a real tip. */
export function pickLoadingTip(tips:readonly string[],previous?:string,random:()=>number=Math.random):string{
  const list=loadingTips(tips.length?tips:undefined);
  const pool=list.length>1?list.filter(tip=>tip!==previous):list;
  const roll=random();
  const at=Number.isFinite(roll)?Math.min(pool.length-1,Math.max(0,Math.floor(roll*pool.length))):0;
  return pool[at];
}

/** What the screen says: the tip while it loads, arrival only at the end. */
export function loadingMessage(at:number,tip?:string){
  if(Number.isFinite(at)&&at>=1)return LOADING_ARRIVAL;
  return tip?.trim()||LOADING_TIPS[0];
}

/** A step never claims the whole way: 100% belongs to `finish()` alone, when
 *  the game behind the screen is really ready to be shown. */
export function loadingProgress(at:number,finished=false){
  if(finished)return 1;
  return Number.isFinite(at)?Math.min(.99,Math.max(0,at)):0;
}

/** One frame of the boat's glide toward its target. The frame time is held
 *  between 0 and 100ms: a timestamp earlier than the last frame (the clock
 *  stepping back, a first frame stamped before the screen was built) used
 *  to make it negative, sail the boat backwards past the start and show a
 *  negative percentage. The boat also never moves backwards, never passes
 *  its target and never leaves the route, whatever it is handed. */
export function loadingStep(shown:number,target:number,dtMs:number){
  const from=Number.isFinite(shown)?Math.min(1,Math.max(0,shown)):0;
  const to=Number.isFinite(target)?Math.min(1,Math.max(0,target)):from;
  if(to<=from)return from;
  const dt=Number.isFinite(dtMs)?Math.min(100,Math.max(0,dtMs)):0;
  const next=from+(to-from)*Math.min(1,dt/160);
  return Math.abs(to-next)<.001?to:Math.min(to,Math.max(from,next));
}

/** The percentage on screen: always 0–100, and 100 only once finishing has
 *  really docked the boat — a share above the whole way, below nothing or
 *  not a number at all can never reach the player. */
export function loadingPercent(shown:number,finished=false){
  if(finished&&Number.isFinite(shown)&&shown>=1)return 100;
  return Math.floor(loadingProgress(shown)*100);
}
