/** First steps: discoveries the island teaches by situation, never by obligation.
 * Pure state; the game feeds in what already happened, in any order. No step blocks
 * a menu, an order or exploration, and a learnt step never hints again. */
import * as z from 'zod';
import {t as tx} from './strings.ts';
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
/** Sub-steps of discoveries that take more than one act: N05 bench built and
 * something made at it; N06 planted, watered (by hand or rain) and harvested
 * ripe; N08 growth discovered and the first house ready. */
export const FIRST_STEP_PARTS=['bench','madeAtBench','cropPlant','cropWater','cropHarvest','houseSeen','houseDone','sold','gathered','areaOrdered'] as const;
export type FirstStepPart=typeof FIRST_STEP_PARTS[number];
export const firstStepsStateSchema=z.strictObject({
  learnt:z.partialRecord(z.enum(FIRST_STEPS),z.number().int().min(1)),
  parts:z.partialRecord(z.enum(FIRST_STEP_PARTS),z.number().int().min(1)).optional()});
export type FirstStepsState=z.infer<typeof firstStepsStateSchema>;
export const newFirstSteps=():FirstStepsState=>({learnt:{},parts:{}});
const PARTS_OF:Partial<Record<FirstStep,FirstStepPart[]>>={
  N05:['bench','madeAtBench'],N06:['cropPlant','cropWater','cropHarvest'],N08:['houseSeen','houseDone']};
/** Records one sub-step once; the discovery is learnt when its parts are all in, in any order. */
export function learnFirstStepPart(state:FirstStepsState,part:FirstStepPart,day:number):boolean{
  state.parts??={};
  if(state.parts[part])return false;
  state.parts[part]=Math.max(1,day);
  for(const [step,parts] of Object.entries(PARTS_OF))
    if(parts!.every(p=>state.parts![p]))learnFirstStep(state,step as FirstStep,day);
  return true;
}
/** One short contextual suggestion, icon first. Shown only where the player asks
 * (the milestones screen), never as a permanent arrow or a wall of text. */
/** Short player-facing name of each discovery for the journey timeline (the hint below is the long suggestion). */
export const FIRST_STEP_NAMES:Record<FirstStep,string>={N01:tx('dica.conhecer_um_morador'),N02:tx('dica.dar_a_primeira_ordem'),N03:tx('dica.abrir_a_mochila'),N04:tx('dica.madeira_e_pedra'),N05:tx('dica.bancada_e_fabricacao'),N06:tx('dica.plantar_e_colher'),N07:tx('dica.comer_e_descansar'),N08:tx('dica.crescimento_e_casa')};
export const FIRST_STEP_HINTS:Record<FirstStep,{icon:string;text:string}>={
  N01:{icon:'👋',text:tx('dica.toque_em_alguem_da_ilha')},
  N02:{icon:'🧺',text:tx('dica.peca_para_recolher_algo_por_perto')},
  N03:{icon:'🎒',text:tx('dica.veja_o_que_cabe_na_mochila')},
  N04:{icon:'🪵',text:tx('dica.uma_arvore_pode_fornecer_madeira_uma_rocha_pedra')},
  N05:{icon:'🔨',text:tx('dica.madeira_vira_bancada_bancada_vira_tabua')},
  N06:{icon:'🌱',text:tx('dica.grama_livre_e_uma_semente_convidam_a_plantar')},
  N07:{icon:'🍞',text:tx('dica.fome_e_cansaco_se_resolvem_com_comida_e_descanso')},
  N08:{icon:'🏠',text:tx('dica.uma_casa_e_uma_conquista_para_mais_tarde')}};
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
export const requestsIntroduced=(state:FirstStepsState)=>['N01','N02','N03','N04'].every(id=>state.learnt[id as FirstStep])||!!state.parts?.bench;

/** Context, not a mandatory order of lessons. Earlier work always counts. */
export const DISCOVERY_LINES=['select','order','wood','stone','bag','build','craft','plant','sell','area'] as const;
export type DiscoveryLine=typeof DISCOVERY_LINES[number];
export type DiscoveryHint={kind:DiscoveryLine;item?:string;have?:number;need?:number;building?:string;site?:string};
export function discoveryHint(s:FirstStepsState,context:{wood:string;stone:string;woodHave:number;stoneHave:number;woodNeed:number;stoneNeed:number;bagReady:boolean;benchPlanned:boolean;benchReady:boolean;seed:boolean;sellable:boolean}):DiscoveryHint|undefined{
 const c=context,p=s.parts??{};
 if(!c.benchReady){
  if(c.benchPlanned)return;
  if(!s.learnt.N01)return {kind:'select'};
  // Once a first gather worked, show that a whole area can be marked (one short hint, never required).
  if(p.gathered&&!p.areaOrdered)return {kind:'area'};
  if(c.woodHave<c.woodNeed)return {kind:s.learnt.N02?'wood':'order',item:c.wood,have:c.woodHave,need:c.woodNeed};
  if(c.stoneHave<c.stoneNeed)return {kind:s.learnt.N02?'stone':'order',item:c.stone,have:c.stoneHave,need:c.stoneNeed};
  if(!c.bagReady)return {kind:'bag'};
  return {kind:'build'};
 }
 if(!p.madeAtBench&&!s.learnt.N05)return {kind:'craft'};
 if(!p.cropPlant&&!s.learnt.N06&&c.seed)return {kind:'plant'};
 if(!p.sold&&c.sellable)return {kind:'sell'};
 return;
}
