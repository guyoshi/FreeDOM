/** Story milestones: each one asks for a few things done and, once reached, unlocks buildings, shop offers and
 *  things on the map. Pure data and rules (`settings.milestones`); the game feeds in what happened. */
import * as z from 'zod';
import {t as tx,tf} from './strings.ts';
const id=z.string().min(1).max(80),text=z.string().min(1).max(160),int=z.number().int().min(0).max(1_000_000);
export const goalSchema=z.strictObject({label:text,
  /** What is counted. `built`: finished buildings (`of` one building, absent all). `residents`: people
   *  here. `stock`: items kept (`items` together, or `of` a category/collection group such as
   *  `minerals`, or neither for everything kept). `placed`: things placed on the ground (`items`).
   *  `tally`: a running counter the game feeds (`of` its name: harvest, dishes, sales, crafted,
   *  tools, toolUpgrades, windowBuys). `houses`: houses at level `of` or above. `species`: kinds
   *  caught. `dishes`: distinct dishes made. `collection`: distinct collection entries first seen.
   *  `hearts`: relationship hearts (`of:'max'` the most trust hearts with one resident, absent the
   *  total earned: friendship hearts plus trust hearts beyond the starting one). `skills`: resident×trade pairs at level `of` or above.
   *  `weather`: distinct skies lived through (clear/cloudy/rain/storm; `of` one sky counts 1 once
   *  lived). `seasons`: distinct seasons lived through. `decor`: decoration placed (house decor and
   *  furniture beyond the kit, decorative pieces and painted decorative ground). `animals`: farm
   *  animals kept. Every kind measures current state, so old saves earn retroactively where the
   *  state proves it; tallies only count from when the counter started being fed. */
  kind:z.enum(['built','residents','stock','placed','tally','houses','species','dishes','collection','hearts','skills','weather','seasons','decor','animals']),
  count:int.min(1),/** Building/level/tally name/category/sky, per kind above. */ of:id.optional(),
  /** Items counted together, for `stock` and `placed`. */ items:z.array(id).min(1).max(1000).optional(),
  /** Picture of the goal in a balloon, an emoji the game draws with its own art (daily.emotes). */
  icon:z.string().min(1).max(8).optional()});
export type Goal=z.infer<typeof goalSchema>;
/** Namespaced unlock key, e.g. `house:<key>`, `building:<id>`, `offer:<id>`; any string is accepted for future kinds. */
const key=z.string().min(1).max(160);
const uniqueIds=(list:{id:string}[])=>new Set(list.map(e=>e.id)).size===list.length;
/** Where an unlock really comes from. With an origin, the milestone number stops being the real lock:
 *  only `source:'milestone'` gates by milestone; the others need the achievement/discovery earned or the
 *  namespaced key granted into `state.unlocks` (by a reward). `available:false` parks it: nothing grants it yet. */
export const unlockOriginSchema=z.strictObject({
  source:z.enum(['milestone','discovery','achievement','shop','craft','event','exploration','relationship','merchant']),
  /** For `source:'milestone'`: the milestone it opens at (falls back to the plain milestone gate). */ milestone:int.optional(),
  /** Achievement/discovery id for those sources. */ ref:id.optional(),
  /** Player-facing source text for the collection; absent, a generic text per source is shown. */ label:text.optional(),
  /** `false` = prepared in data but not obtainable yet, whatever else was earned. */ available:z.boolean().optional()});
export type UnlockOrigin=z.infer<typeof unlockOriginSchema>;
/** What an achievement/discovery hands over once earned: namespaced unlock keys plus items for the game to deliver. */
export const progressRewardsSchema=z.strictObject({
  house:z.array(id).max(100).optional(),buildings:z.array(id).max(100).optional(),offers:z.array(id).max(100).optional(),
  items:z.record(id,int).optional(),/** Raw namespaced keys, for kinds beyond house/building/offer. */ unlocks:z.array(key).max(100).optional()});
export type ProgressRewards=z.infer<typeof progressRewardsSchema>;
/** One achievement or discovery: a condition over the same goals milestones use, measured against current state,
 *  so it is retroactive by nature. `secret` only affects presentation (name/description masking), never earning. */
export const progressEntrySchema=z.strictObject({id,name:text,description:z.string().min(1).max(500).optional(),
  icon:z.string().min(1).max(8).optional(),secret:z.boolean().optional(),
  /** Presentation hint only: around which milestone the player may first hear of it. Never a lock. */ milestoneHint:int.optional(),
  condition:z.strictObject({all:z.array(goalSchema).max(32).optional(),any:z.array(goalSchema).max(32).optional(),
    /** How many of `any` are enough (default 1). */ choose:int.min(1).optional()})
    .refine(c=>!!(c.all?.length||c.any?.length),'A condition needs all or any goals.'),
  rewards:progressRewardsSchema.optional()});
export type ProgressEntry=z.infer<typeof progressEntrySchema>;
/** Preparatory registry of places/islands/systems that do not exist yet (a square, a harbour, another island).
 *  Pure bookkeeping: it unlocks nothing and is never shown to the player. When the system lands, flip
 *  `state`/`ref` here in one place and wire the real gate through `origins`/rewards. */
export const futureEntrySchema=z.strictObject({id,name:text,milestone:int,
  kind:z.enum(['place','island','system']),state:z.enum(['planned','prepared','available']),
  ref:id.optional(),note:z.string().min(1).max(500).optional()});
export type FutureEntry=z.infer<typeof futureEntrySchema>;
export const milestonesSchema=z.strictObject({
  /** Testing: everything is available whatever was reached. The player may switch it in the game. */ open:z.boolean().optional(),
  list:z.array(z.strictObject({name:text,
    /** Picture of the milestone, an emoji the game draws with its own art (daily.emotes). */ icon:z.string().min(1).max(8).optional(),
    /** Optional project-media artwork, relative to media/. Emoji remains a fallback. */
    image:z.string().max(240).regex(/^(?:[\w-]+\/)*[\w-]+\.(?:svg|png|webp)$/i).optional(),
    /** Not before this day of the game. */ day:int.optional(),required:z.array(goalSchema).max(8).optional(),
    optional:z.array(goalSchema).max(8).optional(),/** How many of the optional ones are enough. */ choose:int.optional(),
    /** Shown, but it cannot be reached yet. */ soon:z.boolean().optional(),
    /** Items handed to the player once, when this milestone is reached. */
    grants:z.record(id,int).optional()})).min(1).max(30),
  /** The milestone (1 is the first) from which each thing is available; what is left out is always there. */
  buildings:z.record(id,int).optional(),offers:z.record(id,int).optional(),house:z.record(id,int).optional(),
  nature:z.strictObject({hives:int.optional(),anthills:int.optional()}).optional(),
  /** Offers only sold at some moments: in these seasons, by day or night, or in the rain. */
  when:z.record(id,z.strictObject({seasons:z.array(id).max(12).optional(),night:z.boolean().optional(),rain:z.boolean().optional(),fromDay:int.optional(),hours:z.tuple([z.number().min(0).lt(24),z.number().min(0).max(24)]).optional()})).optional(),
  /** Real origin of each unlock, keyed `house:<key>`/`building:<id>`/`offer:<id>` (any string, for future kinds).
   *  Without an origin the plain milestone gate above decides, exactly as before. */
  origins:z.record(key,unlockOriginSchema).optional(),
  achievements:z.array(progressEntrySchema).max(500).refine(uniqueIds,'Duplicate achievement id').optional(),
  discoveries:z.array(progressEntrySchema).max(500).refine(uniqueIds,'Duplicate discovery id').optional(),
  /** Registry of what is coming; unlocks nothing and never reaches the player. */
  future:z.array(futureEntrySchema).max(500).refine(uniqueIds,'Duplicate future id').optional()
});
export type Milestones=z.infer<typeof milestonesSchema>;
export const milestoneStateSchema=z.strictObject({reached:int.min(1),open:z.boolean().optional(),
  tally:z.record(id,int),dishes:z.array(id).max(1000),/** Reached and not shown to the player yet. */ news:int.optional(),
  /** Highest milestone whose grants were already handed over. */ granted:int.optional(),
  /** Day each milestone was reached (Jornada timeline); absent in old saves. */ reachedDay:z.record(z.string(),int).optional(),
  /** Day each achievement/discovery was earned; absent in old saves. */ achievements:z.record(id,int).optional(),
  discoveries:z.record(id,int).optional(),
  /** Namespaced unlock keys granted by rewards (`house:<key>`, `building:<id>`, `offer:<id>`, …). */ unlocks:z.array(key).max(1000).optional(),
  /** Earned and not shown to the player yet: namespaced keys (`discovery:<id>`,
   *  `achievement:<id>`) in earn order, so simultaneous earnings announce one by
   *  one instead of the second vanishing behind the first. */ newsQueue:z.array(key).max(1000).optional(),
  /** Legacy head markers, kept in sync with `newsQueue` (first pending of each
   *  kind); a save from before the queue carries only these and still announces. */
  newsAchievement:id.optional(),newsDiscovery:id.optional()});
export type MilestoneState=z.infer<typeof milestoneStateSchema>;
export const newMilestones=():MilestoneState=>({reached:1,tally:{},dishes:[]});
export const everythingOpen=(rules:Milestones|undefined,state:MilestoneState)=>!rules||(state.open??rules.open??false);
/** Whether something that starts at this milestone is available. */
export const available=(rules:Milestones|undefined,state:MilestoneState,from:number|undefined)=>everythingOpen(rules,state)||!from||state.reached>=from;
export type UnlockKind='house'|'building'|'offer';
/** The namespaced key an unlock is registered/granted under. */
export const unlockKey=(kind:UnlockKind|string,key:string)=>`${kind}:${key}`;
/** Whether one unlock is available, honouring its origin when the game declared one. `fromMilestone` is the
 *  plain milestone gate (buildings/offers/house record) and only decides when there is no origin, or as the
 *  fallback milestone of a `source:'milestone'` origin. A key granted into `state.unlocks` (by an
 *  achievement/discovery reward or the owning system) always opens its unlock, origin or not: a reward the
 *  player earned must not stay locked behind a milestone the data never declared as its origin. The one
 *  exception is a parked origin (`available:false`, prepared future content): even a granted key does not
 *  open it. Everything-open (testing) frees even parked unlocks. */
export function unlockAvailable(rules:Milestones|undefined,state:MilestoneState,kind:UnlockKind|string,key:string,fromMilestone?:number):boolean{
  if(everythingOpen(rules,state))return true;
  const origin=rules?.origins?.[unlockKey(kind,key)];
  if(origin?.available===false)return false;
  const granted=state.unlocks?.includes(unlockKey(kind,key))??false;
  if(granted)return true;
  if(!origin)return available(rules,state,fromMilestone);
  switch(origin.source){
    case 'milestone':return available(rules,state,origin.milestone??fromMilestone);
    case 'achievement':return origin.ref!==undefined&&state.achievements?.[origin.ref]!==undefined;
    case 'discovery':return origin.ref!==undefined&&state.discoveries?.[origin.ref]!==undefined;
    // Shop/craft/event/exploration/relationship/merchant: the system that sells/crafts/meets grants the key.
    default:return false;
  }
}
/** Player-facing source of an unlock for the collection. Authored `label` wins; otherwise a generic text per
 *  source, so a secret achievement/discovery never leaks its name or condition through here. */
export function originLabel(origin:UnlockOrigin|undefined):string{
  if(origin?.label)return origin.label;
  switch(origin?.source){
    case 'milestone':return origin.milestone?tf('jornada.marco_n',{n:origin.milestone}):tx('jornada.marco');
    case 'achievement':return tx('jornada.conquista');
    case 'discovery':return tx('jornada.descoberta');
    case 'shop':return tx('jornada.loja');
    case 'craft':return tx('jornada.fabricacao');
    case 'event':return tx('jornada.evento');
    case 'exploration':return tx('jornada.exploracao');
    case 'relationship':return tx('jornada.relacionamento');
    case 'merchant':return tx('jornada.mercador');
    default:return tx('jornada.coleta_fabricacao_ou_exploracao');
  }
}
/** Origin label safe to show the player: while the achievement/discovery behind the origin is secret and
 *  not yet earned, the label stays generic even when the authored `label` names it (data commonly writes
 *  `Conquista: <name>`); once earned, the authored label shows as written. Presentation must go through
 *  here, never through `originLabel` alone, or a secret leaks through the collection/locked message. */
export function safeOriginLabel(rules:Milestones|undefined,state:MilestoneState,origin:UnlockOrigin|undefined):string{
  const kind=origin?.source==='achievement'?'achievements':origin?.source==='discovery'?'discoveries':undefined;
  if(kind&&origin?.ref){
    const def=rules?.[kind]?.find(d=>d.id===origin.ref);
    if(def?.secret&&state[kind]?.[origin.ref]===undefined)return tx('jornada.ainda_nao_descoberto');
  }
  return originLabel(origin);
}
/** Tally counters the game actually feeds (`game.ts`); a `tally` goal naming anything else counts zero
 *  forever, because no system ever increments it. */
export const TALLY_NAMES=['harvest','dishes','sales','crafted','tools','toolUpgrades','windowBuys'] as const;
/** Skies a `weather` goal can name (weather.ts `Sky`). */
const SKIES=['clear','cloudy','rain','storm'];
/** Static audit of authored progression data: traps that parse fine but can never work in play. Returns one
 *  line per problem, empty when the data is coherent. It checks what the schema cannot: an origin pointing
 *  at an achievement/discovery that does not exist (or in the wrong list, or with no `ref` and no reward
 *  granting the key, so nothing can ever open it), the same reward handed over by two entries, a reward
 *  aimed at a parked (`available:false`) unlock, a `choose` larger than its list (entry `any` or milestone
 *  `optional`, which `milestoneGoalsDone` would silently clamp), a milestone gate beyond the milestone
 *  list with no origin to open it instead (gate 99 WITH an origin is the authored parking pattern and
 *  stays quiet), a `source:'milestone'` origin beyond the list that no reward grants, goal counts or
 *  names above/outside what the measure can ever reach (distinct skies/seasons, trust hearts with one
 *  resident, house level above the 6 house levels, trade level above the 5 trade levels, an unknown sky
 *  or tally counter, a `hearts` variant that does not exist) in entries AND in the milestone list itself,
 *  dead data the measure silently ignores (a `placed` goal with no `items`, `items`/`of` on a kind that
 *  never reads them, `stock` with both `items` and `of` where `of` is ignored, an empty sale window in
 *  `when` — equal hours, or no seasons outside the rain shortcut — an origin/reward key with no
 *  `kind:` namespace that `unlockAvailable` never consults, a zero-quantity grant or item reward,
 *  an origin `ref` on a source that never reads it, an empty `when` window that restricts nothing,
 *  a `when` field that never restricts — `hours:[0,24]`, `fromDay` at or before day 1, `rain:false`,
 *  `night` beside the rain shortcut with no seasons — a repeated item in a goal's `items` or season
 *  in a window, the same measure twice in a choice list (`any`/`optional`, where one accomplishment
 *  would count twice toward `choose`; a larger count of the same measure implies the smaller),
 *  a milestone list that can never be walked as written (a `soon` milestone before the end blocks
 *  every later one, because `advance` stops instead of skipping; a minimum day earlier than the
 *  previous milestone's can never bind, because milestones are reached in order; `choose:0` makes
 *  the whole `optional` list dead), and a future entry marked `available` without the `ref` of the
 *  real system. Cross-references into the
 *  project catalogs (a reward/origin/gate/goal naming a building, offer, house piece or item that does
 *  not exist, a sale season the calendar never declares) need the project, so `applyProgression`
 *  checks those. Secret names inside authored origin
 *  labels are not flagged: `safeOriginLabel` masks them until earned. */
export function auditProgression(rules:Milestones|undefined):string[]{
  if(!rules)return [];
  const issues:string[]=[];
  const entries=[...(rules.achievements??[]).map(e=>({kind:'achievement' as const,entry:e})),
    ...(rules.discoveries??[]).map(e=>({kind:'discovery' as const,entry:e}))];
  const rewardKeys=(e:ProgressEntry)=>[
    ...(e.rewards?.house??[]).map(k=>unlockKey('house',k)),
    ...(e.rewards?.buildings??[]).map(k=>unlockKey('building',k)),
    ...(e.rewards?.offers??[]).map(k=>unlockKey('offer',k)),
    ...(e.rewards?.unlocks??[])];
  const grantedBy=new Map<string,string>();
  const auditGoal=(owner:string,goal:Goal)=>{
    // Fields the measure never reads for this kind (game.ts `measure`): authored
    // intent that silently counts something else, or nothing at all.
    if(goal.kind==='placed'&&!goal.items?.length)
      issues.push(`${owner} pede placed sem items: a medida filtra pelo conjunto vazio e conta zero para sempre`);
    if(goal.items?.length&&goal.kind!=='stock'&&goal.kind!=='placed')
      issues.push(`${owner} pede ${goal.kind} com items: items só é lido em stock/placed, aqui é ignorado na medida`);
    if(goal.of!==undefined&&['residents','species','dishes','collection','seasons','decor','placed'].includes(goal.kind))
      issues.push(`${owner} pede ${goal.kind} of:${goal.of}: esse tipo ignora o of na medida`);
    if(goal.kind==='stock'&&goal.items?.length&&goal.of!==undefined)
      issues.push(`${owner} pede stock com items e of:${goal.of}: com items a medida ignora o of`);
    for(const item of new Set(goal.items??[]))
      if((goal.items??[]).filter(i=>i===item).length>1)
        issues.push(`${owner} repete o item ${item} em items: a medida usa conjunto, a repetição não conta`);
    if(goal.kind==='weather'){
      if(goal.of&&!SKIES.includes(goal.of))
        issues.push(`${owner} pede o céu ${goal.of}: os céus são ${SKIES.join('/')}, esse nunca acontece`);
      else if(goal.of?goal.count>1:goal.count>4)
        issues.push(`${owner} pede ${goal.count} céu(s)${goal.of?` (${goal.of})`:''}: só existem 4 céus distintos`);
    }
    if(goal.kind==='seasons'&&goal.count>4)
      issues.push(`${owner} pede ${goal.count} estações: só existem 4`);
    if(goal.kind==='hearts'){
      if(goal.of!==undefined&&goal.of!=='max')
        issues.push(`${owner} pede corações of:${goal.of}: só existe o total (sem of) ou of:max, o resto é ignorado na medida`);
      else if(goal.of==='max'&&goal.count>5)
        issues.push(`${owner} pede ${goal.count} corações de confiança com um morador: o máximo é 5`);
    }
    if(goal.kind==='tally'&&!(TALLY_NAMES as readonly string[]).includes(goal.of??''))
      issues.push(`${owner} pede o contador ${goal.of??'(sem of)'}: nenhum sistema alimenta esse contador (${TALLY_NAMES.join('/')}), fica em zero para sempre`);
    if(goal.kind==='houses'||goal.kind==='skills'){
      const max=goal.kind==='houses'?6:5,level=Number(goal.of??1);
      if(!Number.isInteger(level)||level<1||level>max)
        issues.push(`${owner} pede ${goal.kind==='houses'?'casas':'habilidades'} no nível ${goal.of}: os níveis vão de 1 a ${max}, esse nunca é alcançado`);
    }
  };
  // A choice list (`any`/`optional`) counts each listed goal toward `choose`,
  // so the same measure listed twice lets one accomplishment count twice; a
  // larger count of the same measure implies the smaller, so count is not
  // part of the identity. The label is presentation, never part of it either.
  const auditChoice=(owner:string,goals:Goal[],list:string)=>{
    const seen=new Map<string,Goal>();
    for(const goal of goals){
      const identity=goal.items?.length?`${goal.kind}|${[...goal.items].sort().join(',')}`
        :`${goal.kind}|${goal.of??''}`;
      if(seen.has(identity))
        issues.push(`${owner} repete a mesma medida (${goal.kind}${goal.of?` of:${goal.of}`:''}) na lista ${list}: um feito só conta duas vezes para o choose`);
      else seen.set(identity,goal);
    }
  };
  for(const {kind,entry} of entries){
    for(const key of rewardKeys(entry)){
      const first=grantedBy.get(key);
      if(first&&first!==`${kind}:${entry.id}`)issues.push(`recompensa ${key} concedida por ${first} e por ${kind}:${entry.id}`);
      else grantedBy.set(key,`${kind}:${entry.id}`);
      if(rules.origins?.[key]?.available===false)
        issues.push(`recompensa ${key} de ${kind}:${entry.id} aponta para origem estacionada (available:false) e nunca abre`);
    }
    for(const key of entry.rewards?.unlocks??[])
      if(!/^[^:\s]+:.+/.test(key))
        issues.push(`recompensa de ${kind}:${entry.id} concede a chave ${key} sem namespace (tipo:chave): nunca é consultada`);
    for(const [item,count] of Object.entries(entry.rewards?.items??{}))
      if(count===0)issues.push(`recompensa de ${kind}:${entry.id} entrega ${item} em quantidade 0: não entrega nada`);
    const {all,any,choose}=entry.condition;
    if(choose!==undefined&&choose>(any?.length??0))
      issues.push(`${kind}:${entry.id} pede choose ${choose} de ${any?.length??0} objetivos any: impossível`);
    for(const goal of [...(all??[]),...(any??[])])auditGoal(`${kind}:${entry.id}`,goal);
    auditChoice(`${kind}:${entry.id}`,any??[],'any');
  }
  const last=rules.list.length;
  rules.list.forEach((milestone,i)=>{
    const owner=`marco ${i+1} (${milestone.name})`,optional=milestone.optional??[];
    if(milestone.soon&&i<last-1)
      issues.push(`${owner} está soon antes do fim da lista: advance para nele e os ${last-i-1} marco(s) seguintes nunca são alcançados`);
    const previousDay=Math.max(0,...rules.list.slice(0,i).map(m=>m.day??0));
    if(milestone.day!==undefined&&milestone.day<previousDay)
      issues.push(`${owner} abre no dia ${milestone.day}, antes do dia ${previousDay} de um marco anterior: marcos são alcançados em ordem, esse dia nunca segura nada`);
    if(milestone.choose===0&&optional.length)
      issues.push(`${owner} pede choose 0 com ${optional.length} objetivos optional: nenhum optional conta, a lista está morta`);
    if(milestone.choose!==undefined&&milestone.choose>optional.length)
      issues.push(`${owner} pede choose ${milestone.choose} de ${optional.length} objetivos optional: impossível como escrito (a medida grampeia para ${optional.length})`);
    for(const goal of [...(milestone.required??[]),...optional])auditGoal(owner,goal);
    auditChoice(owner,optional,'optional');
    for(const [item,count] of Object.entries(milestone.grants??{}))
      if(count===0)issues.push(`${owner} entrega ${item} em quantidade 0: não entrega nada`);
  });
  for(const [item,when] of Object.entries(rules.when??{})){
    if(!Object.keys(when).length)
      issues.push(`janela de venda de ${item} vazia ({}): não restringe nada, a oferta vende sempre`);
    if(when.hours&&when.hours[0]===when.hours[1])
      issues.push(`janela de venda de ${item} com hours [${when.hours[0]},${when.hours[1]}]: janela vazia, a oferta nunca entra`);
    if(when.seasons!==undefined&&!when.seasons.length&&!when.rain)
      issues.push(`janela de venda de ${item} com seasons vazio: fora da chuva a oferta nunca entra`);
    // Fields `onSale` can never feel: authored restriction that restricts nothing.
    if(when.hours&&when.hours[0]===0&&when.hours[1]===24)
      issues.push(`janela de venda de ${item} com hours [0,24]: cobre o dia inteiro, não restringe nada`);
    if(when.fromDay!==undefined&&when.fromDay<=1)
      issues.push(`janela de venda de ${item} com fromDay ${when.fromDay}: o jogo começa no dia 1, não restringe nada`);
    if(when.rain===false)
      issues.push(`janela de venda de ${item} com rain:false: chuva desligada nunca muda a venda, campo morto`);
    if(when.rain&&when.night!==undefined&&!when.seasons?.length)
      issues.push(`janela de venda de ${item} com rain e night sem seasons: na chuva vende a qualquer hora e sem chuva não vende, o night é ignorado`);
    for(const season of new Set(when.seasons??[]))
      if((when.seasons??[]).filter(s=>s===season).length>1)
        issues.push(`janela de venda de ${item} repete a estação ${season}: a repetição não muda a venda`);
  }
  for(const [record,kind] of [[rules.buildings,'building'],[rules.offers,'offer'],[rules.house,'house']] as const)
    for(const [id,gate] of Object.entries(record??{}))
      if(gate>last&&!rules.origins?.[unlockKey(kind,id)])
        issues.push(`portão ${unlockKey(kind,id)} no marco ${gate}, mas só existem ${last} marcos e nenhuma origem abre a chave: nunca abre`);
  for(const [name,gate] of Object.entries(rules.nature??{}))
    if(gate!==undefined&&gate>last)
      issues.push(`natureza ${name} no marco ${gate}, mas só existem ${last} marcos: nunca aparece`);
  for(const [key,origin] of Object.entries(rules.origins??{})){
    if(!/^[^:\s]+:.+/.test(key))
      issues.push(`origem ${key} sem namespace (tipo:chave): nunca é consultada`);
    if(origin.ref!==undefined&&origin.source!=='achievement'&&origin.source!=='discovery')
      issues.push(`origem ${key} (${origin.source}) com ref ${origin.ref}: ref só é lido em achievement/discovery, aqui é ignorado`);
    if(origin.source==='milestone'){
      if(origin.milestone!==undefined&&origin.milestone>last&&!grantedBy.has(key))
        issues.push(`origem ${key} abre no marco ${origin.milestone}, mas só existem ${last} marcos e nenhuma recompensa concede a chave: nunca abre`);
      continue;
    }
    if(origin.source!=='achievement'&&origin.source!=='discovery')continue;
    const list=origin.source==='achievement'?rules.achievements:rules.discoveries;
    const other=origin.source==='achievement'?rules.discoveries:rules.achievements;
    if(!origin.ref){
      if(!grantedBy.has(key))issues.push(`origem ${key} (${origin.source}) sem ref e sem recompensa que conceda a chave: nunca abre`);
    }else if(!list?.some(e=>e.id===origin.ref)){
      issues.push(other?.some(e=>e.id===origin.ref)
        ?`origem ${key} aponta para ${origin.ref}, que está na lista errada para ${origin.source}`
        :`origem ${key} aponta para ${origin.source} inexistente: ${origin.ref}`);
    }
  }
  for(const future of rules.future??[])
    if(future.state==='available'&&!future.ref)
      issues.push(`future ${future.id} marcado available sem ref do sistema real`);
  return issues;
}
export type Moment={season?:string;night:boolean;rain:boolean;day?:number;hour?:number};
export function onSale(rules:Milestones|undefined,state:MilestoneState,item:string,now:Moment):boolean{
  if(!rules||everythingOpen(rules,state))return true;
  if(!unlockAvailable(rules,state,'offer',item,rules.offers?.[item]))return false;
  const when=rules.when?.[item];if(!when)return true;
  if(when.fromDay!==undefined&&(now.day??1)<when.fromDay)return false;
  if(when.hours){const [from,to]=when.hours,h=now.hour??12;if(!(from<=to?h>=from&&h<to:h>=from||h<to))return false;}
  // Rain is one more chance for a seasonal thing, not one more condition.
  if(when.rain&&now.rain)return true;
  if(when.seasons&&!(now.season&&when.seasons.includes(now.season)))return false;
  if(when.night!==undefined&&when.night!==now.night)return false;
  return !when.rain||!!when.seasons;
}
/** Whether a milestone's goals are all met, ignoring its minimum day. Instrumentation
 *  (progression-metrics.ts) uses it to tell calendar waiting apart from goal waiting. */
export function milestoneGoalsDone(milestone:Milestones['list'][number],measure:(g:Goal)=>number):boolean{
  const done=(g:Goal)=>measure(g)>=g.count,optional=milestone.optional??[];
  const need=Math.min(milestone.choose??optional.length,optional.length);
  return (milestone.required??[]).every(done)&&optional.filter(done).length>=need;
}
/** Moves on while the next milestone is done; returns the names newly reached. */
export function advance(rules:Milestones,state:MilestoneState,measure:(g:Goal)=>number,day:number):string[]{
  const names:string[]=[];
  for(let next=rules.list[state.reached];next&&!next.soon;next=rules.list[state.reached]){
    if(day<(next.day??0)||!milestoneGoalsDone(next,measure))break;
    state.reached++;names.push(next.name);
  }
  return names;
}
export type ProgressResult={achievements:ProgressEntry[];discoveries:ProgressEntry[];items:Record<string,number>};
/** Earns every achievement/discovery not yet earned whose condition already holds (`all` every goal, `any`
 *  at least `choose||1`; both present, both must hold). Retroactive by nature: it measures current state, so
 *  loading an old save earns what was already done. Earned day is stamped, reward unlocks land in
 *  `state.unlocks` as namespaced keys without duplicates, and the newly earned definitions plus summed item
 *  rewards come back for the game to deliver items and notify. `secret` is presentation only, ignored here. */
export function evaluateProgress(rules:Milestones|undefined,state:MilestoneState,measure:(g:Goal)=>number,day:number):ProgressResult{
  const result:ProgressResult={achievements:[],discoveries:[],items:{}};
  if(!rules)return result;
  const done=(g:Goal)=>measure(g)>=g.count;
  const passes=(entry:ProgressEntry)=>{
    const {all,any,choose}=entry.condition;
    if(!all?.length&&!any?.length)return false;
    return (all??[]).every(done)&&(any??[]).filter(done).length>=(any?.length?(choose??1):0);
  };
  const grant=(namespaced:string)=>{
    state.unlocks??=[];
    if(!state.unlocks.includes(namespaced))state.unlocks.push(namespaced);
  };
  const earn=(entries:ProgressEntry[]|undefined,which:'achievements'|'discoveries',into:ProgressEntry[])=>{
    if(!entries?.length)return;
    const earned=state[which]??={};
    for(const entry of entries){
      if(earned[entry.id]!==undefined||!passes(entry))continue;
      earned[entry.id]=day;into.push(entry);
      const rewards=entry.rewards;if(!rewards)continue;
      for(const k of rewards.house??[])grant(unlockKey('house',k));
      for(const k of rewards.buildings??[])grant(unlockKey('building',k));
      for(const k of rewards.offers??[])grant(unlockKey('offer',k));
      for(const k of rewards.unlocks??[])grant(k);
      for(const [item,count] of Object.entries(rewards.items??[]))result.items[item]=(result.items[item]??0)+count;
    }
  };
  earn(rules.achievements,'achievements',result.achievements);
  earn(rules.discoveries,'discoveries',result.discoveries);
  return result;
}
/** Playtest snapshot of where progression stands right now (P137 reading aid): the authored
 *  denominators the timing summary cannot know (earned of how many), the next milestone with
 *  each goal's have/count, and the unearned entries closest to earning, so one query answers
 *  "how much is left and what is near" instead of only "how long did it take". Read-only and
 *  descriptive: it earns nothing, retunes nothing, and secret entries never appear in
 *  `closest` (not even by id), so the reading cannot spoil what the player has not found.
 *  `future` is counted, never named: prepared content stays parked and unannounced. */
export function progressionSnapshot(rules:Milestones|undefined,state:MilestoneState,
  measure:(g:Goal)=>number,day:number){
  if(!rules)return null;
  const round2=(n:number)=>Math.round(n*100)/100;
  const goalView=(g:Goal,required:boolean)=>{
    const have=Math.min(g.count,measure(g));
    return {label:g.label,have,count:g.count,required,done:have>=g.count};};
  const nextDef=rules.list[state.reached];
  const next=nextDef?(()=>{
    const goals=[...(nextDef.required??[]).map(g=>goalView(g,true)),
      ...(nextDef.optional??[]).map(g=>goalView(g,false))];
    const goalsDone=milestoneGoalsDone(nextDef,measure);
    return {n:state.reached+1,name:nextDef.name,soon:!!nextDef.soon,
      ...(nextDef.day?{minDay:nextDef.day}:{}),
      ...(nextDef.choose!==undefined?{choose:nextDef.choose}:{}),
      goalsDone,waitingOnCalendar:goalsDone&&!nextDef.soon&&day<(nextDef.day??0),goals};})():null;
  const fraction=(g:Goal)=>Math.min(1,measure(g)/g.count);
  const closestOf=(kind:'achievement'|'discovery',entries:ProgressEntry[]|undefined,
    earned:Record<string,number>|undefined)=>(entries??[])
    .filter(e=>!e.secret&&earned?.[e.id]===undefined).map(entry=>{
      const all=entry.condition.all??[],any=entry.condition.any??[];
      const parts:number[]=[];
      if(all.length)parts.push(all.reduce((n,g)=>n+fraction(g),0)/all.length);
      if(any.length){
        const need=Math.min(entry.condition.choose??1,any.length);
        const best=any.map(fraction).sort((a,b)=>b-a).slice(0,need);
        parts.push(best.reduce((n,f)=>n+f,0)/need);}
      const progress=parts.length?parts.reduce((n,p)=>n+p,0)/parts.length:0;
      const missingAll=all.filter(g=>measure(g)<g.count).map(g=>goalView(g,true));
      const anyDone=any.filter(g=>measure(g)>=g.count).length;
      const missingAny=anyDone>=(entry.condition.choose??1)?[]
        :any.filter(g=>measure(g)<g.count)
          .sort((a,b)=>fraction(b)-fraction(a))
          .slice(0,(entry.condition.choose??1)-anyDone).map(g=>goalView(g,false));
      return {kind,id:entry.id,name:entry.name,progress:round2(progress),
        missing:[...missingAll,...missingAny]};})
    .filter(e=>e.progress>0);
  const earnedCount=(entries:ProgressEntry[]|undefined,earned:Record<string,number>|undefined)=>
    (entries??[]).filter(e=>earned?.[e.id]!==undefined).length;
  const future=rules.future??[];
  return {
    milestones:{reached:state.reached,total:rules.list.length,next},
    achievements:{earned:earnedCount(rules.achievements,state.achievements),
      total:rules.achievements?.length??0},
    discoveries:{earned:earnedCount(rules.discoveries,state.discoveries),
      total:rules.discoveries?.length??0},
    future:{total:future.length,
      planned:future.filter(f=>f.state==='planned').length,
      prepared:future.filter(f=>f.state==='prepared').length,
      available:future.filter(f=>f.state==='available').length,
      parkedOrigins:Object.values(rules.origins??{}).filter(o=>o.available===false).length},
    closest:[...closestOf('achievement',rules.achievements,state.achievements),
      ...closestOf('discovery',rules.discoveries,state.discoveries)]
      .sort((a,b)=>b.progress-a.progress||a.kind.localeCompare(b.kind)||a.id.localeCompare(b.id))
      .slice(0,5)};
}
export type ProgressionSnapshot=ReturnType<typeof progressionSnapshot>;

/** Pending achievement/discovery news as namespaced keys, in announcement order.
 *  The queue is the truth; a pre-queue save's lone `newsDiscovery`/`newsAchievement`
 *  still count, discovery first, as they always announced. */
export function pendingProgressNews(state:MilestoneState):string[]{
  const keys=[...(state.newsQueue??[]),
    ...(state.newsDiscovery?['discovery:'+state.newsDiscovery]:[]),
    ...(state.newsAchievement?['achievement:'+state.newsAchievement]:[])];
  return [...new Set(keys)];
}
function syncProgressNews(state:MilestoneState,queue:string[]){
  if(queue.length)state.newsQueue=queue;else delete state.newsQueue;
  const head=(prefix:string)=>queue.find(k=>k.startsWith(prefix))?.slice(prefix.length);
  const discovery=head('discovery:'),achievement=head('achievement:');
  if(discovery)state.newsDiscovery=discovery;else delete state.newsDiscovery;
  if(achievement)state.newsAchievement=achievement;else delete state.newsAchievement;
}
/** Queues every newly earned achievement/discovery for announcement, discoveries
 *  first (they pop up and pause; achievements are top notices), earn order kept
 *  inside each kind. Nothing already pending is dropped or duplicated. */
export function queueProgressNews(state:MilestoneState,found:ProgressResult){
  if(!found.discoveries.length&&!found.achievements.length)return;
  const queue=pendingProgressNews(state);
  for(const def of found.discoveries)if(!queue.includes('discovery:'+def.id))queue.push('discovery:'+def.id);
  for(const def of found.achievements)if(!queue.includes('achievement:'+def.id))queue.push('achievement:'+def.id);
  syncProgressNews(state,queue);
}
/** Marks pending news as shown: one key when that notice was presented, or all
 *  of it when the player opened the milestones screen. */
export function seenProgressNews(state:MilestoneState,key?:string){
  syncProgressNews(state,key?pendingProgressNews(state).filter(k=>k!==key):[]);
}
/** What the milestones screen shows. */
export type MilestoneUnlock={kind:'buildings'|'offers'|'house'|'shelf'|'nature'|'grants'|'tasks';label:string;items:string[]};
export type MilestonesView={news?:{name:string;unlocked:string[];unlocks:MilestoneUnlock[]};reached:number;open:boolean;day:number;
  list:{name:string;icon?:string;image?:string;day:number;soon:boolean;done:boolean;secret?:boolean;choose?:number;
    goals:{label:string;icon?:string;have:number;count:number;required:boolean}[];
    unlocks:MilestoneUnlock[]}[]};
