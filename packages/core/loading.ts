/** The game's loading screen, in numbers: the boat's place on its route is the
 *  real share of the preload that is done, and only finishing puts it at the
 *  island. Pure, so the tips and the ceiling are testable without a browser. */
/** A funny little tip in the middle of the screen instead of stage names:
 *  one is drawn at random per loading and swapped every few seconds while
 *  it lasts, never repeating the one on screen. */
export const LOADING_TIPS=[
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
] as const;
/** A tip index that never repeats the one on screen. */
export function nextLoadingTip(previous:number,random=Math.random):number{
  const n=LOADING_TIPS.length;
  if(previous<0||previous>=n)return Math.floor(random()*n)%n;
  return (previous+1+Math.floor(random()*(n-1)))%n;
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
/** The boat glides toward the real progress and never sails backwards: a
 *  frame stamped earlier than the last one (dt<0) must not rewind it. */
export function advanceShown(shown:number,target:number,dt:number):number{
  const from=Number.isFinite(shown)?Math.min(1,Math.max(0,shown)):0;
  const to=Number.isFinite(target)?Math.min(1,Math.max(0,target)):from;
  if(to<=from)return from;
  const step=Number.isFinite(dt)?Math.min(100,Math.max(0,dt)):0;
  const next=from+(to-from)*Math.min(1,step/160);
  return Math.abs(to-next)<.001?to:Math.min(to,Math.max(from,next));
}
/** What the screen counts: always 0-100, and 100 only once really finished. */
export function loadingPercent(shown:number,finished=false):number{
  if(finished&&shown>=1)return 100;
  const at=Number.isFinite(shown)?Math.min(.99,Math.max(0,shown)):0;
  return Math.floor(at*100);
}
