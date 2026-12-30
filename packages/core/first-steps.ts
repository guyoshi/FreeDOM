/** First steps: discoveries the island teaches by situation, never by obligation.
 * Pure state; the game feeds in what already happened, in any order. No step blocks
 * a menu, an order or exploration, and a learnt step never hints again. */
import * as z from 'zod';
export const FIRST_STEPS=['N01','N02','N03','N04','N05','N06','N07','N08'] as const;
export type FirstStep=typeof FIRST_STEPS[number];
export const firstStepsSchema=z.strictObject({
  /** Set false to silence the whole thing; absent means on. */ enabled:z.boolean().optional(),
  /** Item ids that count as wood and stone for N04. */ wood:z.string().min(1).max(80).optional(),
  stone:z.string().min(1).max(80).optional(),
  /** Building that counts as the workbench for N05, and what it makes. */
  bench:z.string().min(1).max(80).optional(),made:z.string().min(1).max(80).optional(),
  /** Building whose option means "the island can grow" for N08. */ house:z.string().min(1).max(80).optional()});
export type FirstStepsRules=z.infer<typeof firstStepsSchema>;
export const firstStepsStateSchema=z.strictObject({learnt:z.partialRecord(z.enum(FIRST_STEPS),z.number().int().min(1))});
export type FirstStepsState=z.infer<typeof firstStepsStateSchema>;
export const newFirstSteps=():FirstStepsState=>({learnt:{}});
/** One short contextual suggestion, icon first. Shown only where the player asks
 * (the milestones screen), never as a permanent arrow or a wall of text. */
export const FIRST_STEP_HINTS:Record<FirstStep,{icon:string;text:string}>={
  N01:{icon:'👋',text:'Toque em alguém da ilha.'},
  N02:{icon:'🧺',text:'Peça para recolher algo por perto.'},
  N03:{icon:'🎒',text:'Veja o que cabe na mochila.'},
  N04:{icon:'🪵',text:'Uma árvore pode fornecer madeira. Uma rocha, pedra.'},
  N05:{icon:'🔨',text:'Madeira vira bancada. Bancada vira tábua.'},
  N06:{icon:'🌱',text:'Grama livre e uma semente convidam a plantar.'},
  N07:{icon:'🍞',text:'Fome e cansaço se resolvem com comida e descanso.'},
  N08:{icon:'🏠',text:'Uma casa pronta chama gente nova.'}};
/** Records a discovery once; returns true only the first time. */
export function learnFirstStep(state:FirstStepsState,id:FirstStep,day:number):boolean{
  if(state.learnt[id])return false;state.learnt[id]=Math.max(1,day);return true;
}
/** The next unlearnt discovery in the suggested route, or nothing when all are known. */
export function nextFirstStep(state:FirstStepsState):{id:FirstStep;icon:string;text:string}|undefined{
  const id=FIRST_STEPS.find(s=>!state.learnt[s]);return id?{id,...FIRST_STEP_HINTS[id]}:undefined;
}

/** Resident exchange requests arrive mid-route, once the player already knows how to
 * select someone, give an order, use the bag and gather wood and stone (N01-N04).
 * Before that they are only noise; nothing else is blocked by waiting. */
export const requestsIntroduced=(state:FirstStepsState)=>['N01','N02','N03','N04'].every(id=>state.learnt[id as FirstStep]);
