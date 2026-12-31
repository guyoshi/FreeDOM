/** Central catalogue of the situations that make residents speak, and the real
 *  coverage each one has. Pure rules: every text stays in the game's data, and
 *  the catalogue only says where to find it. No renderer, no clock, no files. */
import * as z from 'zod';
import {DISCOVERY_LINES} from './first-steps.ts';
import type {DiscoveryLines} from './progression-profile.ts';
import {VISITOR_LINES,type VisitorDialogues} from './visit.ts';
import {TALK_KINDS} from './dialogues.ts';
import type {TalkTree} from './dialogues.ts';
/** Situation and resident ids: they start lowercase and may carry dots to group and the
 *  camelCase of a routine key (talk.fight, mood.rainSoon). Changing one loses its history. */
const id=z.string().regex(/^[a-z][a-zA-Z0-9._-]*$/);
/** Keys of `daily.routines[who].mood.says`, exactly as the engine reads them. */
export const MOOD_SAYS=['content','upset','bed','rain','rainSoon','rainEnd','overwork','overworkSoon','overworkEnd','talent','fire','cold','heat','moon'] as const;
/** Other places a routine keeps a line. */
export const ROUTINE_SAYS=['wake','rain','checks','hungry','first','activity','content','upset'] as const;
const slots:[string,...string[]]=[...ROUTINE_SAYS,...MOOD_SAYS.map(k=>'mood.'+k)];
/** Where the lines of a situation live: one probe for each shape the engine reads. */
export const lineSourceSchema=z.discriminatedUnion('where',[
  /** Conversation trees of `daily.talks`. `who` absent is the common line, which is a
   *  fallback for whoever has none of their own: it never counts as somebody's line. */
  z.strictObject({where:z.literal('talk'),kind:z.enum(TALK_KINDS).optional(),stage:z.enum(['first','early']).optional(),
    /** `true`: only the trees that ask something; `false`: only the loose ones with no answers. */
    answers:z.boolean().optional(),/** The item a `teach` tree explains. */item:id.optional(),
    /** The common line itself, the one written for whoever happens to be there. */
    generic:z.boolean().optional()}),
  /** A line of `daily.routines[who]`: a wake phrase, a mood word, the says of an activity. */
  z.strictObject({where:z.literal('routine'),slot:z.enum(slots)}),
  /** The daily present, said while handing it over. */
  z.strictObject({where:z.literal('present')}),
  /** The present of a new heart of trust. */
  z.strictObject({where:z.literal('heart')}),
  /** The arrival greeting: `settings.start.greeting[who]` opens a recipe with its lines. */
  z.strictObject({where:z.literal('greeting')}),
  /** The new-house cutscene: the recipe casa-nova-<who>, as the Studio builds it. */
  z.strictObject({where:z.literal('house')}),
  /** Signs residents trade in a scene of `daily.scenes` (pictures, not text). */
  z.strictObject({where:z.literal('scene')}),
  z.strictObject({where:z.literal('visitor'),slot:z.enum(VISITOR_LINES)}),
  z.strictObject({where:z.literal('discovery'),slot:z.enum(DISCOVERY_LINES)})]);
export type LineSource=z.infer<typeof lineSourceSchema>;
export const SITUATION_STATES=['implemented','partial','planned'] as const;
export const REQUIREMENTS=['all','profile','character','any'] as const;
/** Variables a line may use; the engine fills them at display time. */
export const TEXT_VARS=['eu','outro','item','n','motivo'] as const;
export const situationSchema=z.strictObject({
  /** Permanent id: changing it loses the history of that situation. */
  id,
  /** What the player sees happen. */ what:z.string().min(1).max(240),
  /** The fact that produces the line. */ trigger:z.string().min(1).max(240),
  /** Facts that must be true first; absent means only the trigger. */
  when:z.array(z.string().min(1).max(90)).max(8).optional(),
  requires:z.enum(REQUIREMENTS),
  /** Who must have it, for `profile` and `character`; all residents otherwise. */
  who:z.array(id).max(200).optional(),
  /** Fewest lines each applicable resident needs. */
  min:z.number().int().min(0).max(20),
  /** What `min` counts: lines (phrases) or trees (whole conversations). */
  unit:z.enum(['line','tree']).default('line'),
  /** Longest text allowed here; absent takes the limit of the engine's own schema. */
  maxChars:z.number().int().min(20).max(600).optional(),
  /** Faces of the dialogue portrait that fit (character expression ids). */
  expressions:z.array(id).max(9).optional(),
  emotions:z.array(z.string().min(1).max(40)).max(12).optional(),
  repeat:z.strictObject({days:z.number().int().min(0).max(9999).optional(),perDay:z.number().int().min(1).max(50).optional(),once:z.boolean().optional()}).optional(),
  vars:z.array(z.enum(TEXT_VARS)).max(5).optional(),
  /** The game already fires this trigger today; false means the lines wait for a feature. */
  inGame:z.boolean(),
  /** Declared state. The report measures it again and names any disagreement. */
  state:z.enum(SITUATION_STATES),
  note:z.string().max(400).optional(),
  source:lineSourceSchema});
export const dialogueCatalogSchema=z.strictObject({version:z.literal(1),title:z.string().max(120).optional(),
  /** How to read this file and where the texts live. */
  note:z.string().max(600).optional(),situations:z.array(situationSchema).min(1).max(200)});
export type Situation=z.infer<typeof situationSchema>;
export type DialogueCatalog=z.infer<typeof dialogueCatalogSchema>;
export type SituationState=typeof SITUATION_STATES[number];

/** The slice of a game the catalogue reads. The whole project file fits here. */
export type CatalogWorld={discoveryDialogues?:DiscoveryLines;visitorDialogues?:VisitorDialogues;project?:{characters?:readonly{id:string;expressions?:readonly{id:string}[]}[];
  economy?:{items?:readonly{id:string}[]};
  daily?:{talks?:readonly TalkTree[];routines?:Record<string,CatalogRoutine>;presentSays?:Record<string,readonly string[]>;
    heartSays?:Record<string,string>;scenes?:{list?:readonly{kind:string;signs:readonly string[]}[]}};
  settings?:{start?:{greeting?:Record<string,string>}}};
  rules?:{tools?:Record<string,string>};
  recipes?:readonly{id:string;steps:readonly unknown[]}[]};
export type CatalogRoutine={wakeSays?:readonly string[];rainSays?:string;checks?:string;
  quirks?:{first?:string;hungry?:string;content?:{says?:readonly string[]};upset?:{says?:readonly string[]}};
  mood?:{says?:Record<string,string>};periods?:readonly{activities:readonly{says?:readonly string[]}[]}[]};
export type ProblemKind='catalog'|'situation'|'gap'|'text'|'repeat'|'state'|'wired'|'orphan';
export type DialogueProblem={kind:ProblemKind;where:string;detail:string};
/** One text found in the project, with where it came from. */
export type FoundLine={text:string;where:string};
export type SituationRow={id:string;what:string;trigger:string;unit:'line'|'tree';requires:string;min:number;declared:SituationState;measured:SituationState;inGame:boolean;
  /** Count of each resident; only the applicable ones count towards a gap. */
  residents:Record<string,number>;generic:number;applicable:string[];gaps:string[];lines:number};
export type DialogueCoverage={ok:boolean;title:string;residents:string[];rows:SituationRow[];problems:DialogueProblem[];
  totals:{situations:number;mandatory:number;gaps:number;missing:number;lines:number}};

const residentsOf=(w:CatalogWorld)=>[...new Set((w.project?.characters??[]).map(c=>c.id))];
/** Whether a source claims this tree. A common line belongs to the kind it was written for. */
export function claimsTalk(src:LineSource,t:TalkTree):boolean{
  if(src.where!=='talk')return false;
  if(src.kind!==undefined&&t.kind!==src.kind)return false;
  if(src.stage!==undefined&&t.stage!==src.stage)return false;
  // A staged tree (first contact, early) is never loose talk again.
  if(src.stage===undefined&&t.stage)return false;
  if(src.item!==undefined&&t.item!==src.item)return false;
  if(src.answers===true&&!t.answers.length)return false;
  if(src.answers===false&&t.answers.length)return false;
  return true;
}
/** Texts of one tree: what the resident says (the question and every answer and reply). */
const treeLines=(t:TalkTree):string[]=>[t.ask,...t.answers.flatMap(a=>[a.text,...[a.reply].flat()])];
/** Texts of one routine slot. */
export function routineLines(r:CatalogRoutine|undefined,slot:string):string[]{
  if(!r)return [];
  if(slot==='wake')return [...r.wakeSays??[]];
  if(slot==='rain')return r.rainSays?[r.rainSays]:[];
  if(slot==='checks')return r.checks?[r.checks]:[];
  if(slot==='hungry')return r.quirks?.hungry?[r.quirks.hungry]:[];
  if(slot==='first')return r.quirks?.first?[r.quirks.first]:[];
  if(slot==='activity')return (r.periods??[]).flatMap(p=>p.activities.flatMap(a=>[...a.says??[]]));
  if(slot==='content')return [...r.quirks?.content?.says??[]];
  if(slot==='upset')return [...r.quirks?.upset?.says??[]];
  if(slot.startsWith('mood.')){const say=r.mood?.says?.[slot.slice(5)];return say?[say]:[];}
  return [];
}
/** Every line a recipe speaks (`dialogue.show` and the question of `dialogue.choose`), however its steps are nested. */
export function recipeLines(steps:readonly unknown[]):string[]{
  const out:string[]=[];
  const walk=(value:unknown)=>{
    if(Array.isArray(value)){value.forEach(walk);return;}
    if(!value||typeof value!=='object')return;
    const step=value as {action?:unknown;text?:unknown;[k:string]:unknown};
    if((step.action==='dialogue.show'||step.action==='dialogue.choose')&&typeof step.text==='string')out.push(step.text);
    for(const v of Object.values(step))if(v&&typeof v==='object')walk(v);
  };
  walk([...steps]);
  return out;
}
export type Found={trees:TalkTree[];lines:FoundLine[]};
/** Everything a source reaches in the project, for one resident or for the whole island. */
export function foundOf(world:CatalogWorld,src:LineSource,who?:string):Found{
  const d=world.project?.daily??{},out:Found={trees:[],lines:[]};
  const push=(text:string,where:string)=>{out.lines.push({text,where});};
  if(src.where==='talk'){
    const trees=(d.talks??[]).filter(t=>claimsTalk(src,t)&&(src.generic?!t.who:true)&&(who===undefined||t.who===who));
    out.trees.push(...trees);
    for(const t of trees)for(const text of treeLines(t))push(text,'daily.talks '+t.id);
    return out;
  }
  const each=(who===undefined?residentsOf(world):[who]);
  if(src.where==='discovery'){for(const r of each){const line=world.discoveryDialogues?.[r]?.[src.slot];if(line)push(line,'progression.guide.'+r+'.'+src.slot);}return out;}
  if(src.where==='visitor'){for(const r of each){const line=world.visitorDialogues?.[r]?.[src.slot];if(line)push(line,'visitorDialogues.'+r+'.'+src.slot);}return out;}
  if(src.where==='routine'){
    for(const r of each)for(const text of routineLines(d.routines?.[r],src.slot))push(text,'daily.routines.'+r+' '+src.slot);
    return out;
  }
  if(src.where==='present'){
    for(const r of each)for(const text of d.presentSays?.[r]??[])push(text,'daily.presentSays.'+r);
    return out;
  }
  if(src.where==='heart'){
    for(const r of each){const text=d.heartSays?.[r];if(text)push(text,'daily.heartSays.'+r);}
    return out;
  }
  if(src.where==='greeting'){
    const greetings=world.project?.settings?.start?.greeting??{};
    for(const r of each){const recipe=greetings[r],found=(world.recipes??[]).find(x=>x.id===recipe);if(!recipe||!found)continue;
      for(const text of recipeLines(found.steps))push(text,'recipe '+recipe+' ('+r+')');}
    return out;
  }
  if(src.where==='house'){
    for(const r of each){const found=(world.recipes??[]).find(x=>x.id==='casa-nova-'+r);if(!found)continue;
      for(const text of recipeLines(found.steps))push(text,'recipe casa-nova-'+r);}
    return out;
  }
  // A scene trades signs, never text: each sign counts as one line of the island.
  for(const scene of d.scenes?.list??[])for(const sign of scene.signs)push(sign,'daily.scenes '+scene.kind);
  return out;
}
/** Longest text each shape of line allows, when the situation does not say. */
const DEFAULT_MAX:Record<string,number>={talk:300,routine:60,present:200,heart:200,greeting:240,house:240};
const PLACEHOLDER=/\{([^{}]*)\}/g,ICON=/\[icon=([a-z0-9._-]+)\]/gi;
/** How many times each string is written anywhere in the project file. */
function stringsOf(value:unknown,out:Map<string,number>){
  if(typeof value==='string'){out.set(value,(out.get(value)??0)+1);return;}
  if(Array.isArray(value)){value.forEach(v=>stringsOf(v,out));return;}
  if(!value||typeof value!=='object')return;
  for(const v of Object.values(value))stringsOf(v,out);
}
/** Measures the catalogue against the game: what each resident really has, and what is missing. */
export function checkDialogueCatalog(world:CatalogWorld,catalogInput:unknown):DialogueCoverage{
  const catalog=dialogueCatalogSchema.parse(catalogInput);
  const residents=residentsOf(world),problems:DialogueProblem[]=[];
  const items=new Set<string>([...(world.project?.economy?.items??[]).map(i=>i.id),...Object.values(world.rules?.tools??{})]);
  const faces=new Set<string>((world.project?.characters??[]).flatMap(c=>(c.expressions??[]).map(e=>e.id)));
  const complain=(kind:ProblemKind,where:string,detail:string)=>{problems.push({kind,where,detail});};
  const count=(found:Found,unit:string)=>unit==='tree'?found.trees.length:found.lines.length;
  // The catalogue itself: repeated ids, unknown residents, unknown faces, missing "who".
  const known=new Set<string>();
  for(const s of catalog.situations){
    if(known.has(s.id))complain('catalog',s.id,'identificador de situação repetido');
    known.add(s.id);
    for(const w of s.who??[])if(!residents.includes(w))complain('catalog',s.id,'morador desconhecido em "who": '+w);
    for(const e of s.expressions??[])if(faces.size&&!faces.has(e))complain('catalog',s.id,'expressão que nenhum morador tem: '+e);
    if((s.requires==='profile'||s.requires==='character')&&!(s.who??[]).length)complain('catalog',s.id,'situação de perfil sem "who"');
  }
  // One row per situation: who has it, who is short, and what the state really is.
  const rows:SituationRow[]=[];
  for(const s of catalog.situations){
    const applicable=s.requires==='all'?residents:s.requires==='any'?[]:(s.who??[]).filter(w=>residents.includes(w));
    const counts:Record<string,number>={};
    for(const r of residents)counts[r]=count(foundOf(world,s.source,r),s.unit);
    const generic=s.source.where==='talk'&&!s.source.generic?count(foundOf(world,{...s.source,generic:true},undefined),s.unit):0;
    const total=s.requires==='any'?count(foundOf(world,s.source,undefined),s.unit):applicable.reduce((n,r)=>n+(counts[r]??0),0);
    const gaps=applicable.filter(r=>(counts[r]??0)<s.min);
    if(s.requires==='any'&&total<s.min)gaps.push('(qualquer morador)');
    const what=s.unit==='tree'?'árvores':'falas';
    for(const r of gaps)complain('gap',s.id,r==='(qualquer morador)'?`a ilha tem ${total} ${what}; o mínimo é ${s.min}`:`${r}: ${counts[r]??0} de ${s.min} ${what}`);
    const hasLines=total>0,incomplete=gaps.length>0||(s.min>0&&!hasLines);
    const measured:SituationState=s.inGame?(incomplete?'partial':'implemented'):(hasLines?'partial':'planned');
    if(measured!==s.state)complain('state',s.id,`declarado "${s.state}", medido "${measured}"`);
    if(!s.inGame&&hasLines)complain('wired',s.id,`${total} ${what} cadastradas, mas o jogo ainda não dispara esta situação`);
    rows.push({id:s.id,what:s.what,trigger:s.trigger,unit:s.unit,requires:s.requires,min:s.min,declared:s.state,measured,inGame:s.inGame,
      residents:counts,generic,applicable,gaps,lines:total});
    for(const p of textProblems(world,s,items))problems.push(p);
    // The same sentence in two mouths: reacting to the same situation is each one's own words.
    // Only what the resident says counts: the player's answers are the same for everybody.
    if(applicable.length>1){
      const said=new Map<string,string[]>();
      for(const r of applicable)for(const text of spokenBy(world,s.source,r)){
        const key=text.trim().toLowerCase();if(!key)continue;
        const who=said.get(key)??[];if(!who.includes(r))who.push(r);said.set(key,who);
      }
      for(const [text,who] of said)if(who.length>1)complain('repeat',s.id,`a mesma frase em ${who.join(', ')}: "${text}"`);
    }
  }
  return finish(world,catalog,residents,rows,problems);
}

/** What one resident himself says in a situation: a tree's question and its replies, never the player's answers. */
function spokenBy(world:CatalogWorld,src:LineSource,who:string):string[]{
  const found=foundOf(world,src,who);
  if(src.where==='talk')return found.trees.flatMap(t=>[t.ask,...t.answers.flatMap(a=>[a.reply].flat())]);
  return found.lines.map(l=>l.text);
}
/** Length, allowed variables and item pictures of one situation's lines. */
function textProblems(world:CatalogWorld,s:Situation,items:Set<string>):DialogueProblem[]{
  const out:DialogueProblem[]=[];
  if(s.source.where==='scene')return out;
  const limit=s.maxChars??DEFAULT_MAX[s.source.where]??240;
  const check=(text:string,where:string,max:number)=>{
    const length=[...text.replace(ICON,'xx')].length;
    if(length>max)out.push({kind:'text',where:s.id,detail:`${where}: ${length} letras (máximo ${max})`});
    for(const m of text.matchAll(PLACEHOLDER)){
      const name=m[1];
      if(!(TEXT_VARS as readonly string[]).includes(name))out.push({kind:'text',where:s.id,detail:`${where}: variável desconhecida {${name}}`});
      else if(!((s.vars??[]) as readonly string[]).includes(name))out.push({kind:'text',where:s.id,detail:`${where}: variável {${name}} não permitida nesta situação`});
    }
    for(const m of text.matchAll(ICON))if(items.size&&!items.has(m[1]))out.push({kind:'text',where:s.id,detail:`${where}: item desconhecido em [icon=${m[1]}]`});
  };
  const found=foundOf(world,s.source,undefined);
  if(s.source.where==='talk'){
    for(const t of found.trees){
      check(t.ask,'daily.talks '+t.id,limit);
      for(const a of t.answers){
        check(a.text,'daily.talks '+t.id+' resposta',Math.min(60,limit));
        for(const reply of [a.reply].flat())check(reply,'daily.talks '+t.id+' réplica',limit);
      }
    }
  }else for(const line of found.lines)check(line.text,line.where,limit);
  return out;
}

/** Lines nobody reads and recipes nobody opens: added to the problems before the totals. */
function finish(world:CatalogWorld,catalog:DialogueCatalog,residents:string[],rows:SituationRow[],problems:DialogueProblem[]):DialogueCoverage{
  const complain=(kind:ProblemKind,where:string,detail:string)=>{problems.push({kind,where,detail});};
  const talkSources=catalog.situations.map(s=>s.source).filter(src=>src.where==='talk');
  for(const t of world.project?.daily?.talks??[])if(!talkSources.some(src=>claimsTalk(src,t)))
    complain('orphan','daily.talks '+t.id,`conversa sem situação no catálogo (kind ${t.kind}${t.stage?', '+t.stage:''})`);
  const slots=new Set(catalog.situations.flatMap(s=>s.source.where==='routine'?[s.source.slot]:[]));
  for(const slot of [...ROUTINE_SAYS,...MOOD_SAYS.map(k=>'mood.'+k)]){
    if(slots.has(slot))continue;
    const lines=residents.flatMap(r=>routineLines(world.project?.daily?.routines?.[r],slot));
    if(lines.length)complain('orphan','daily.routines '+slot,`${lines.length} falas num lugar que o catálogo não descreve`);
  }
  const daily=world.project?.daily??{};
  if(!catalog.situations.some(s=>s.source.where==='present')&&Object.keys(daily.presentSays??{}).length)complain('orphan','daily.presentSays','presentes sem situação no catálogo');
  if(!catalog.situations.some(s=>s.source.where==='heart')&&Object.keys(daily.heartSays??{}).length)complain('orphan','daily.heartSays','presentes de coração sem situação no catálogo');
  const greetings=world.project?.settings?.start?.greeting??{};
  if(!catalog.situations.some(s=>s.source.where==='greeting')&&Object.keys(greetings).length)complain('orphan','settings.start.greeting','saudação de chegada sem situação no catálogo');
  for(const [who,recipe] of Object.entries(greetings))if(!(world.recipes??[]).some(r=>r.id===recipe))
    complain('wired','settings.start.greeting.'+who,'aponta para uma receita que não existe: '+recipe);
  // A recipe with lines needs someone to open it: an entity, another recipe or a greeting.
  const written=new Map<string,number>();stringsOf(world,written);
  for(const recipe of world.recipes??[]){
    const lines=recipeLines(recipe.steps);if(!lines.length)continue;
    if(recipe.id.startsWith('casa-nova'))continue; // the Studio opens casa-nova-<who> by itself
    if((written.get(recipe.id)??0)<2)complain('wired','receita '+recipe.id,`${lines.length} falas sem gatilho: nenhuma entidade, receita ou saudação abre esta receita`);
  }
  const unique=[...new Map(problems.map(p=>[p.kind+'|'+p.where+'|'+p.detail,p])).values()];
  return {ok:unique.length===0,title:catalog.title??'Diálogos',residents,rows,problems:unique,
    totals:{situations:rows.length,mandatory:rows.filter(r=>r.requires!=='any'&&r.min>0).length,
      gaps:rows.reduce((n,r)=>n+r.gaps.length,0),missing:rows.filter(r=>r.gaps.length).length,lines:rows.reduce((n,r)=>n+r.lines,0)}};
}

const SHOWS:Record<string,string>={all:'todos',profile:'pelo perfil',character:'por personagem',any:'qualquer morador'};
const STATE_WORD:Record<string,string>={implemented:'pronto',partial:'parcial',planned:'planejado'};
/** The coverage as a Markdown page: situations, matrix by resident and the open gaps. */
export function renderDialogueReport(coverage:DialogueCoverage):string{
  const {residents,rows,problems,totals}=coverage,out:string[]=[];
  const unit=(r:SituationRow)=>(r.unit==='tree'?r.min===1?'árvore':'árvores':r.min===1?'fala':'falas');
  out.push(`# Cobertura dos diálogos — ${coverage.title}`, '',
    `${residents.length} moradores · ${totals.situations} situações · ${totals.mandatory} obrigatórias · ${totals.lines} falas catalogadas.`,'',
    `Lacunas de texto: **${totals.gaps}** em **${totals.missing}** situações.`,'',
    'Documento gerado pelo validador (`npm run dialogues`). Não editar à mão: cada número sai dos textos que existem hoje no jogo.','');
  out.push('## Situações','','| Situação | O que é | Obrigatória | Mínimo | No jogo | Estado | Falas |','|---|---|---|---|---|---|---|');
  for(const r of rows)out.push(`| \`${r.id}\` | ${r.what} | ${SHOWS[r.requires]??r.requires} | ${r.min} ${unit(r)} | ${r.inGame?'sim':'**não**'} | ${STATE_WORD[r.measured]} | ${r.lines} |`);
  out.push('','## Matriz por morador','',
    'Número de falas que cada um tem na situação. `·` é situação que não é dele (ou que ele não tem, nas de qualquer morador); **negrito** é lacuna.','');
  out.push('| Situação | '+residents.join(' | ')+' | total |','|---|'+residents.map(()=>'---').join('|')+'|---|');
  for(const r of rows){
    const cells=residents.map(w=>{
      const n=r.residents[w]??0;
      if(r.requires==='any')return n?String(n):'·';
      if(!r.applicable.includes(w))return '·';
      return n<r.min?`**${n}**`:String(n);
    });
    out.push(`| \`${r.id}\` | ${cells.join(' | ')} | ${r.lines} |`);
  }
  const gaps=rows.filter(r=>r.gaps.length);
  out.push('','## Lacunas de texto','');
  if(!gaps.length)out.push('Nenhuma: todas as situações obrigatórias têm o mínimo para os moradores aplicáveis.');
  for(const r of gaps){
    const who=r.gaps.map(w=>w==='(qualquer morador)'?'o total da ilha':`${w} (${r.residents[w]??0})`).join(', ');
    out.push(`- \`${r.id}\` — ${r.what.replace(/\.$/,'')}: falta em ${who}. Mínimo: ${r.min} ${unit(r)}.`);
  }
  const order:ProblemKind[]=['catalog','situation','gap','text','repeat','state','wired','orphan'];
  const titles:Record<string,string>={catalog:'O próprio catálogo',gap:'Lacunas',text:'Textos',repeat:'A mesma frase em dois moradores',state:'Estado declarado x medido',wired:'Falas sem gatilho',orphan:'Falas fora do catálogo'};
  out.push('','## Problemas','');
  if(!problems.length)out.push('Nenhum.');
  for(const kind of order){
    const list=problems.filter(p=>p.kind===kind);
    if(!list.length)continue;
    out.push(`### ${titles[kind]??kind} (${list.length})`,'');
    for(const p of list)out.push(`- \`${p.where}\` — ${p.detail}`);
    out.push('');
  }
  return out.join('\n').replace(/\n+$/,'')+'\n';
}

/** Every text of the project, by a stable key: what another language file must fill, key by key. */
export function dialogueKeys(world:CatalogWorld):Record<string,string>{
  const out:Record<string,string>={},d=world.project?.daily??{};
  for(const t of d.talks??[]){
    out[`talk.${t.id}.ask`]=t.ask;
    t.answers.forEach((a,i)=>{
      out[`talk.${t.id}.answer.${i+1}.text`]=a.text;
      [a.reply].flat().forEach((reply,j)=>{out[`talk.${t.id}.answer.${i+1}.reply.${j+1}`]=reply;});
    });
  }
  const greetings=world.project?.settings?.start?.greeting??{};
  for(const who of residentsOf(world)){
    for(const slot of DISCOVERY_LINES){const line=world.discoveryDialogues?.[who]?.[slot];if(line)out[`discovery.${who}.${slot}`]=line;}
    for(const slot of VISITOR_LINES){const line=world.visitorDialogues?.[who]?.[slot];if(line)out[`visitor.${who}.${slot}`]=line;}
    const routine=d.routines?.[who];
    if(routine){
      for(const slot of ROUTINE_SAYS)routineLines(routine,slot).forEach((text,i)=>{out[`routine.${who}.${slot}.${i+1}`]=text;});
      for(const key of MOOD_SAYS){const text=routine.mood?.says?.[key];if(text)out[`routine.${who}.mood.${key}`]=text;}
    }
    (d.presentSays?.[who]??[]).forEach((text,i)=>{out[`present.${who}.${i+1}`]=text;});
    const heart=d.heartSays?.[who];if(heart)out[`heart.${who}`]=heart;
    const greeting=greetings[who],arrival=greeting&&(world.recipes??[]).find(r=>r.id===greeting);
    if(arrival)recipeLines(arrival.steps).forEach((text,i)=>{out[`greeting.${who}.${i+1}`]=text;});
    const house=(world.recipes??[]).find(r=>r.id==='casa-nova-'+who);
    if(house)recipeLines(house.steps).forEach((text,i)=>{out[`house.${who}.${i+1}`]=text;});
  }
  return out;
}

export type TextDiff={missing:string[];extra:string[];placeholders:{key:string;detail:string}[]};
/** Compares a translation with the texts it was made from: same keys, same placeholders. */
export function compareTexts(base:Record<string,string>,other:Record<string,string>):TextDiff{
  const missing=Object.keys(base).filter(k=>!(k in other)),extra=Object.keys(other).filter(k=>!(k in base));
  const vars=(text:string)=>[...text.matchAll(PLACEHOLDER)].map(m=>m[1]).sort().join(',');
  const placeholders=Object.keys(base).filter(k=>k in other&&vars(base[k])!==vars(other[k]))
    .map(key=>({key,detail:`original usa {${vars(base[key])||''}}, tradução usa {${vars(other[key])||''}}`}));
  return {missing,extra,placeholders};
}


