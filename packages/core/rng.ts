/** Sorteio com semente (fase 3 do plano "FreeDOM pronta para IA").
 *  O `Game` já aceita um `random` de fora; com esta função, uma sessão de teste pode
 *  repetir a mesma sequência de sorteios (o mesmo mundo) — e o replay cobra isso.
 *  Não é a única fonte de aleatoriedade da engine: clima (weather.ts), relâmpago
 *  (lightning.ts), eventos (events.ts) e a tela de título ainda sorteiam por
 *  Math.random; o modo de teste precisa saber disso e não promete o que não garante. */
export function seededRandom(seed:number):()=>number{
  let state=(Math.floor(seed)>>>0)||1;
  return ()=>{
    /* mulberry32: rápido, determinístico e com período bom para jogos. */
    state=(state+0x6D2B79F5)>>>0;
    let t=state;
    t=Math.imul(t^(t>>>15),t|1);
    t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}

/** Fontes de sorteio que ainda não seguem a semente do `Game` (declaradas, não escondidas). */
export const UNSEEDED_SOURCES=['weather.ts','lightning.ts','events.ts','title-screen.ts'] as const;
