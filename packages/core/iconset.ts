/** Shared icon resolution: a project's own icon catalogue (semantic id -> local art,
 *  with Unicode aliases for migration), the pictures already embedded in the project
 *  (`daily.emotes`, by emoji) and the engine's monochrome UI kit, behind one resolver.
 *
 *  Pure data and logic: no DOM, no fetching, no game rules. The logical token a
 *  system already uses (an emoji, a semantic id, `icon:<kit>`) is never rewritten;
 *  only its presentation is resolved here. Art that belongs to a game stays in the
 *  game: the catalogue names files under the project's own media, and this module
 *  only validates and resolves those names. */
import * as z from 'zod';

/** Semantic icon id: stable, lowercase, authored by the project. */
export const iconIdSchema=z.string().regex(/^[a-z][a-z0-9_-]*$/).max(64);

/** A media-relative art path. Absolute paths, schemes, `..`, backslashes, queries
 *  and anything that is not a plain image file are refused, so a catalogue can
 *  never point outside the project's media or at a script. */
const ART_PATH=/^[A-Za-z0-9][A-Za-z0-9._/-]*\.(svg|png|webp|jpe?g|gif)$/i;
export function isSafeArtPath(path:unknown):path is string{
  return typeof path==='string'&&path.length<=200&&ART_PATH.test(path)
    &&!path.includes('//')&&!path.split('/').some(part=>part==='.'||part==='..'||part.startsWith('.'));
}
export const artPathSchema=z.string().refine(isSafeArtPath,'caminho de arte precisa ser relativo à mídia do projeto, sem sair dela');
/** The catalogue file itself, also media-relative. */
export const iconCatalogPathSchema=z.string().max(200).refine(
  p=>/^[A-Za-z0-9][A-Za-z0-9._/-]*\.json$/i.test(p)&&!p.includes('//')&&!p.split('/').some(part=>part==='.'||part==='..'||part.startsWith('.')),
  'catálogo de ícones precisa ser um .json relativo à mídia do projeto');

/** An embedded picture (`daily.emotes`). Only image data URIs, and an SVG one may
 *  not carry script, event handlers, foreign objects or external references:
 *  presentation must never become code. */
export function isSafeDataImage(src:unknown):src is string{
  if(typeof src!=='string'||src.length>200000)return false;
  const m=/^data:image\/(svg\+xml|png|webp|jpeg|gif)(;charset=[\w-]+)?(;base64)?,([\s\S]*)$/.exec(src);
  if(!m)return false;
  if(m[1]!=='svg+xml')return true;
  let text=m[4];
  try{text=m[3]?atob(text.replace(/\s/g,'')):decodeURIComponent(text);}catch{return false;}
  // Every href must be a same-document fragment (quoted, so entities and
  // unquoted values cannot smuggle a scheme past), and no style element,
  // @import or non-fragment url() may pull anything from outside.
  const hrefs=[...text.matchAll(/(?:xlink:)?href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)];
  return !/<\s*(script|foreignObject|iframe|object|embed|style)\b/i.test(text)
    &&!/\bon[a-z]+\s*=/i.test(text)
    &&!/javascript\s*:/i.test(text)
    &&!/@import/i.test(text)
    &&!/url\(\s*['"]?\s*(?!#)/i.test(text)
    &&hrefs.every(m=>{const v=(m[1]??m[2]??'').trim();return v.startsWith('#')&&!/[\s"'<>]/.test(v);});
}

/** Alias lookup key: presentation selectors (FE0F emoji / FE0E text) do not change
 *  which picture a token means, so they are dropped; the rest of the grapheme,
 *  ZWJ sequences included, is kept exactly. */
export const normalizeIconToken=(token:string)=>token.replace(/[\uFE0E\uFE0F]/g,'');

/** The thirteen sky states a catalogue may name art for. Only states the game
 *  really has are ever derived (see `skyIconState`); the rest wait in the
 *  catalogue until a real state exists, and are never invented for show. */
export const SKY_ICON_STATES=['clearDay','clearNight','fullMoon','cloudy','cloudyNight','rain','storm',
  'heat','meteors','rainbow','mist','wind','partlyCloudy'] as const;
export type SkyIconState=typeof SKY_ICON_STATES[number];
export const SKY_ICON_LABELS:Record<SkyIconState,string>={
  clearDay:'Céu limpo',clearNight:'Noite limpa',fullMoon:'Lua cheia',cloudy:'Nublado',
  cloudyNight:'Noite nublada',rain:'Chuva',storm:'Tempestade',heat:'Onda de calor',
  meteors:'Chuva de estrelas',rainbow:'Arco-íris',mist:'Névoa',wind:'Vento forte',
  partlyCloudy:'Sol entre nuvens'};

const entrySchema=z.strictObject({
  label:z.string().min(1).max(80),
  path:artPathSchema,
  aliases:z.array(z.string().min(1).max(16)).max(8).default([]),
  /** Authoring note from the game (existing / art-only / …); presentation ignores it. */
  state:z.string().max(32).optional()});
export const iconCatalogSchema=z.strictObject({
  version:z.literal(1),
  usage:z.string().max(300).optional(),
  iconViewBox:z.string().max(40).optional(),
  weather:z.partialRecord(z.enum(SKY_ICON_STATES),iconIdSchema).optional(),
  entries:z.record(iconIdSchema,entrySchema)}).superRefine((catalog,ctx)=>{
    if(Object.keys(catalog.entries).length>512)
      ctx.addIssue({code:'custom',message:'catálogo de ícones com entradas demais (máximo 512)'});
    for(const [state,id] of Object.entries(catalog.weather??{}))
      if(!catalog.entries[id])
        ctx.addIssue({code:'custom',message:`clima ${state} aponta para ícone que não existe: ${id}`});
  });
export type IconCatalog=z.infer<typeof iconCatalogSchema>;
export type IconEntry=z.infer<typeof entrySchema>;

/** Parses and validates a catalogue read from a project's media. Throws with the
 *  schema's reasons; callers fall back to embedded pictures and the kit. */
export const parseIconCatalog=(raw:unknown):IconCatalog=>iconCatalogSchema.parse(raw);

export type IconKind='art'|'emote'|'kit'|'emoji';
export type IconChoice={kind:IconKind;/** Media URL or data URI for art/emote. */src?:string;/** UI-kit icon name. */kit?:string;/** Plain text for the emoji fallback (an alias, never a semantic id). */text?:string};
export type ResolvedIcon=IconChoice&{
  /** The token exactly as the caller gave it: logic keeps its own value. */
  token:string;
  /** Semantic catalogue id, when the token named one (by id or by alias). */
  id?:string;
  /** Human name for tooltip / screen reader, when the catalogue has one. */
  label?:string;
  /** Next choices if the first picture fails to load, best first, ending in the
   *  plain emoji only when no art and no kit icon exist. */
  fallbacks:IconChoice[]};
export type IconResolveOptions={
  /** `control`: the monochrome kit first (buttons, tabs, locks). Default: the
   *  project's coloured art first (balloons, cards, collection). */
  variant?:'art'|'control';
  /** A picture the caller already knows is the real thing (an item's own image):
   *  it always wins and is never replaced by catalogue art. */
  image?:string;
  label?:string};

export type IconResolverDeps={
  catalog?:IconCatalog;
  /** Embedded pictures by emoji token, as authored in `daily.emotes`. */
  emotes?:Readonly<Record<string,string>>;
  /** Turns a media-relative catalogue path into a URL. */
  mediaUrl:(path:string)=>string;
  /** The engine kit's answer for a token/id, when it has one. */
  kitFor?:(token:string,id:string|undefined)=>string|undefined;
};

/** One resolver per project. Resolution is cached by token and variant, so a
 *  screen redrawn every frame resolves each icon once and loads no art it does
 *  not show; `clear` (project change) drops catalogue, aliases and cache whole. */
export class IconResolver{
  private byId=new Map<string,IconEntry>();
  private byAlias=new Map<string,string>();
  private emotes=new Map<string,string>();
  private weather=new Map<SkyIconState,string>();
  private cache=new Map<string,ResolvedIcon>();
  private mediaUrl:(path:string)=>string;
  private kitFor:IconResolverDeps['kitFor'];
  /** Measured, never guessed: resolutions asked, cache hits, pictures chosen. */
  readonly stats={asked:0,cacheHits:0,art:0,emote:0,kit:0,emoji:0};

  constructor(deps:IconResolverDeps){this.mediaUrl=deps.mediaUrl;this.kitFor=deps.kitFor;this.set(deps);}

  /** Replaces the project's catalogue/emotes (a catalogue that arrives after the
   *  game opens) and drops every cached resolution. */
  set(deps:Pick<IconResolverDeps,'catalog'|'emotes'>){
    this.byId.clear();this.byAlias.clear();this.emotes.clear();this.weather.clear();this.cache.clear();
    for(const [id,entry] of Object.entries(deps.catalog?.entries??{})){
      if(!isSafeArtPath(entry.path))continue;
      this.byId.set(id,entry);
      for(const alias of entry.aliases){
        const key=normalizeIconToken(alias);
        // First entry wins an alias: one source of truth, no silent swapping.
        if(key&&!this.byAlias.has(key))this.byAlias.set(key,id);
      }
    }
    for(const [state,id] of Object.entries(deps.catalog?.weather??{}))
      if(this.byId.has(id))this.weather.set(state as SkyIconState,id);
    for(const [token,src] of Object.entries(deps.emotes??{})){
      const key=normalizeIconToken(token);
      if(key&&isSafeDataImage(src)&&!this.emotes.has(key))this.emotes.set(key,src);
    }
  }

  clear(){this.set({});}

  get size(){return this.byId.size;}
  get cached(){return this.cache.size;}
  /** Does the catalogue know this semantic id? (No art is loaded to answer.) */
  has(id:string){return this.byId.has(id);}
  /** True when the token names catalogue art, an embedded picture or a kit
   *  glyph, so a caller can tell a known id from an authoring mistake. */
  knows(token:string){
    if(token.startsWith('icon:'))return !!this.kitFor?.(token.slice(5),undefined);
    const id=this.idOf(token);
    return !!id||this.emotes.has(normalizeIconToken(token))||!!this.kitFor?.(token,id);
  }

  resolve(token:string,options:IconResolveOptions={}):ResolvedIcon{
    this.stats.asked++;
    const variant=options.variant??'art';
    // A caller-owned real picture is not cached against the token: the same
    // token may stand for different items on different screens.
    if(options.image)
      return {kind:'art',src:options.image,token,label:options.label,fallbacks:this.chain(token,variant)};
    const key=variant+'\n'+token;
    const hit=this.cache.get(key);
    if(hit){this.stats.cacheHits++;
      // A caller's label is per call, never cached against the token.
      return options.label&&options.label!==hit.label?{...hit,label:options.label}:hit;}
    const [first,...fallbacks]=this.chain(token,variant);
    const id=this.idOf(token);
    const resolved:ResolvedIcon={...first,token,...(id?{id}:{}),
      label:id?this.byId.get(id)?.label:undefined,fallbacks};
    this.cache.set(key,resolved);
    this.stats[first.kind]++;
    return options.label&&options.label!==resolved.label?{...resolved,label:options.label}:resolved;
  }

  /** The semantic id a token names, by id or by normalized alias. */
  private idOf(token:string):string|undefined{
    if(this.byId.has(token))return token;
    return this.byAlias.get(normalizeIconToken(token));
  }

  /** Every presentation choice for a token, best first. Project art, then the
   *  embedded picture, then the kit, then the emoji itself — reversed art/kit
   *  for controls. An explicit `icon:<kit>` token is a control by construction. */
  private chain(token:string,variant:'art'|'control'):IconChoice[]{
    const choices:IconChoice[]=[];
    const push=(choice:IconChoice|undefined)=>{
      if(choice&&!choices.some(c=>c.kind===choice.kind&&c.src===choice.src&&c.kit===choice.kit))choices.push(choice);};
    if(token.startsWith('icon:')){
      const kit=this.kitFor?.(token.slice(5),undefined);
      push(kit?{kind:'kit',kit}:undefined);
      push({kind:'emoji',text:'❓'});
      return choices;
    }
    const id=this.idOf(token),entry=id?this.byId.get(id):undefined;
    const art:IconChoice|undefined=entry?{kind:'art',src:this.mediaUrl(entry.path)}:undefined;
    // Embedded picture: by the token itself, or by any alias of the entry it
    // names, so a semantic id still finds the picture the game embedded.
    let emoteSrc=this.emotes.get(normalizeIconToken(token));
    if(!emoteSrc&&entry)for(const alias of entry.aliases){
      emoteSrc=this.emotes.get(normalizeIconToken(alias));if(emoteSrc)break;}
    const emote:IconChoice|undefined=emoteSrc?{kind:'emote',src:emoteSrc}:undefined;
    const kitName=this.kitFor?.(token,id)
      ??entry?.aliases.map(alias=>this.kitFor?.(alias,id)).find(Boolean);
    const kit:IconChoice|undefined=kitName?{kind:'kit',kit:kitName}:undefined;
    if(variant==='control'){push(kit);push(art);push(emote);}
    else{push(art);push(emote);push(kit);}
    // The emoji itself is the last resort. A semantic id falls back to its
    // first alias, never to the id written on screen; an id with no alias
    // (a milestone emblem) falls back to a plain question mark.
    push({kind:'emoji',text:entry?.aliases[0]
      ??(/^[a-z][a-z0-9_:-]*$/i.test(token)?'❓':token)});
    return choices;
  }

  /** Weather art by sky state, through the catalogue's own weather map. Without
   *  a catalogue entry the kit answers (see the runtime's kit map by state). */
  resolveWeather(state:SkyIconState):ResolvedIcon{
    const id=this.weather.get(state);
    if(id){
      const resolved=this.resolve(id);
      return {...resolved,label:SKY_ICON_LABELS[state]};
    }
    return {...this.resolve('weather:'+state),label:SKY_ICON_LABELS[state]};
  }
}

/** The sky as the clock should show it, from state the game already knows.
 *  Rain and storm outrank everything; a cloudy night has its own picture; the
 *  full moon only shows on a clear night. Heat, meteors, rainbow and strong
 *  wind are extra indicators beside the main picture, never instead of rain,
 *  and only when the caller confirms they are really happening now. */
export type SkyStateInput={
  weather:'clear'|'rain'|'storm';cloudy?:boolean;night?:boolean;fullMoon?:boolean;
  heat?:boolean;meteors?:boolean;rainbow?:boolean;windStrong?:boolean;
  mist?:boolean;partlyCloudy?:boolean};
export function skyIconState(input:SkyStateInput):{main:SkyIconState;extras:SkyIconState[]}{
  const main:SkyIconState=input.weather==='storm'?'storm'
    :input.weather==='rain'?'rain'
    :input.cloudy?(input.night?'cloudyNight':'cloudy')
    :input.mist?'mist'
    :input.partlyCloudy&&!input.night?'partlyCloudy'
    :input.night?(input.fullMoon?'fullMoon':'clearNight')
    :'clearDay';
  const extras:SkyIconState[]=[];
  const wet=input.weather!=='clear';
  if(input.heat&&!wet&&!input.night)extras.push('heat');
  if(input.meteors&&!wet&&!input.cloudy&&input.night)extras.push('meteors');
  if(input.rainbow&&!wet&&!input.night)extras.push('rainbow');
  if(input.windStrong&&main!=='storm')extras.push('wind');
  return {main,extras:extras.slice(0,2)};
}
