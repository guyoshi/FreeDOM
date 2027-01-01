/** The one icon resolver every player surface shares: HUD, balloons, dialogue,
 *  notifications, Jornada/collection, bell history, map, house, build, gathering.
 *
 *  A project brings its own catalogue (`settings.icons.catalog`, a JSON file in
 *  its media: semantic id -> local art + Unicode aliases) and the pictures it
 *  already embeds (`daily.emotes`). The engine kit answers controls and any
 *  project without art. The emoji itself is only the last fallback. Nothing is
 *  preloaded: art loads on first use, one file per icon actually shown, and a
 *  file that fails is remembered so redraws never ask for it again.
 *  See docs/ICONSET.md. */
import {IconResolver,normalizeIconToken,parseIconCatalog,skyIconState,SKY_ICON_LABELS,
  type IconChoice,type IconResolveOptions,type ResolvedIcon,type SkyIconState,type SkyStateInput} from '../core/iconset.ts';
import {mediaGame,mediaUrl,onMediaGame} from './game-media.ts';
import {el,icon,icons,span} from './ui-kit.ts';

type KitName=keyof typeof icons;

/** Engine tokens -> kit drawing. Generic meanings only: a project's own ids and
 *  aliases come from its catalogue, never from this table. */
const KIT_BY_TOKEN:Record<string,KitName>={
  '🎒':'hud-bag','📦':'box','📖':'book','❤':'heart','♥':'heart','💔':'broken-heart',
  '🌿':'sprout','🌱':'sprout','🏁':'flag','🔭':'telescope','🔔':'bell','♻':'recycle',
  '🛍':'shop','🍞':'bread','🍔':'bread','🍲':'pot','🍽':'pot','💤':'moon','🛏':'bed',
  '❗':'alert','⚠':'alert','🔒':'lock','🔓':'unlock','✅':'check','❓':'question',
  '🪙':'coin','🐚':'shell','🔨':'hammer','⚒':'hammer','🛠':'hammer','⛏':'pick',
  '📅':'calendar','🕒':'clock','🏠':'home','🎁':'gift','⭐':'star','★':'star',
  '💬':'chat','🎵':'music','💡':'idea','🔥':'flame','🌳':'sprout','🌊':'water',
  '☀':'sun','🌙':'moon','🌕':'full-moon','☁':'cloud','🌧':'rain','⛈':'bolt',
  '🌠':'meteor','🌈':'rainbow','🌫':'mist','💨':'wind','⛅':'partly-cloudy','🌤':'partly-cloudy',
  '🌡':'thermometer','🥵':'thermometer','🧺':'basket','✨':'star','👋':'chat','😊':'happy','😄':'great',
  '😢':'sad','😌':'happy','😳':'meh','😲':'great','💢':'alert','💥':'bolt','💧':'water',
  '🍾':'bottle','🎣':'fish','🐟':'fish','🍳':'pot','🪵':'wood','🪨':'rock','🏆':'trophy',
  '🗑':'trash','🚧':'alert','🍴':'pot','🧂':'pot','⚙':'gear','🥰':'happy',
  /* Controls written as text symbols, not pictographs: the kit already draws
     them, so they resolve like any other token instead of staying raw text. */
  '⏸':'pause','▶':'play','↻':'sync','✓':'check','➜':'right','✕':'close',
  '▼':'down','▲':'up','●':'dot','−':'minus'};
const KIT_BY_WEATHER:Record<SkyIconState,KitName>={
  clearDay:'sun',clearNight:'moon',fullMoon:'full-moon',cloudy:'cloud',cloudyNight:'cloud-moon',
  rain:'rain',storm:'bolt',heat:'thermometer',meteors:'meteor',rainbow:'rainbow',mist:'mist',
  wind:'wind',partlyCloudy:'partly-cloudy'};

const kitFor=(token:string):string|undefined=>{
  if(token.startsWith('weather:'))return KIT_BY_WEATHER[token.slice(8) as SkyIconState];
  if(token in icons)return token;
  return KIT_BY_TOKEN[normalizeIconToken(token)];
};

let resolver=new IconResolver({mediaUrl,kitFor});
let projectId='';
let version=0;
let loadToken=0;
let catalogCache:{projectId:string;path:string;catalog:ReturnType<typeof parseIconCatalog>}|undefined;
let lastSignature='';
/** Pictures that failed once in this project: never requested again. */
const failed=new Set<string>();
/** One loaded image element per picture, shared by canvas/Phaser marks. */
const images=new Map<string,HTMLImageElement>();
/** True when the token names project art, an embedded picture or a kit glyph. */
export const knowsIcon=(token:string)=>resolver.knows(token);
export const iconStats={nodes:0,imageLoads:0};

function reset(nextProject:string){
  projectId=nextProject;version++;loadToken++;
  resolver=new IconResolver({mediaUrl,kitFor});
  failed.clear();images.clear();catalogCache=undefined;lastSignature='';
}
/* Opening another game drops the previous game's catalogue, aliases, cache
   and failed-file memory whole: no art leaks across projects. */
onMediaGame(()=>{if(mediaGame()!==projectId)reset(mediaGame());});

/** Bumps whenever the project's icons change; screens fold it into their
 *  redraw state so a catalogue arriving late repaints once, not per frame. */
export const iconVersion=()=>version;
export const iconResolver=()=>resolver;
export const resolveIcon=(token:string,options?:IconResolveOptions)=>resolver.resolve(token,options);

export type ProjectIconsSource={
  id:string;
  settings?:{icons?:{catalog?:string}};
  daily?:{emotes?:Readonly<Record<string,string>>}};

/** Registers a project's embedded pictures at once and loads its catalogue
 *  (one small JSON) when it names one. A missing or invalid catalogue is not
 *  an error on screen: embedded pictures and the kit carry on. */
export function loadProjectIcons(project:ProjectIconsSource,
  fetchJson:(url:string)=>Promise<unknown>=(url)=>fetch(url).then(r=>{if(!r.ok)throw Error(String(r.status));return r.json();})):Promise<boolean>{
  const signature=project.id+'|'+(project.settings?.icons?.catalog??'')+'|'
    +Object.entries(project.daily?.emotes??{}).map(([k,v])=>k+':'+v.length+':'+v.slice(0,48)+v.slice(-48)).join('|');
  if(signature===lastSignature&&project.id===projectId)return Promise.resolve(!!catalogCache);
  lastSignature=signature;
  if(project.id!==projectId||mediaGame()!==project.id)reset(project.id);
  lastSignature=signature;
  const token=++loadToken;
  resolver.set({emotes:project.daily?.emotes});
  version++;
  const catalogPath=project.settings?.icons?.catalog;
  if(!catalogPath)return Promise.resolve(false);
  if(catalogCache?.projectId===project.id&&catalogCache.path===catalogPath){
    resolver.set({catalog:catalogCache.catalog,emotes:project.daily?.emotes});
    version++;
    return Promise.resolve(true);
  }
  return fetchJson(mediaUrl(catalogPath)).then(raw=>{
    if(token!==loadToken||projectId!==project.id)return false;
    const catalog=parseIconCatalog(raw);
    catalogCache={projectId:project.id,path:catalogPath,catalog};
    resolver.set({catalog,emotes:project.daily?.emotes});
    version++;
    return true;
  }).catch(()=>false);
}

/** Test/Studio seam: register catalogue + emotes already in hand. */
export function setProjectIcons(id:string,catalog:unknown,emotes?:Readonly<Record<string,string>>){
  reset(id);
  resolver.set({catalog:catalog?parseIconCatalog(catalog):undefined,emotes});
  version++;
}

const choiceNode=(choice:IconChoice,token:string,size:number|undefined,label:string|undefined):HTMLElement=>{
  if(choice.kind==='kit'&&choice.kit&&choice.kit in icons)
    return icon(choice.kit as KitName,size??24);
  if((choice.kind==='art'||choice.kind==='emote')&&choice.src&&!failed.has(choice.src)){
    const img=el('img',{src:choice.src,alt:'',draggable:false,decoding:'async'});
    if(label)img.alt=label;
    return img;
  }
  return span('gh-icon-emoji-text',choice.text??token);
};

export type IconNodeOptions=IconResolveOptions&{
  /** Pixel size; absent follows the surrounding font size (1em). */
  size?:number;className?:string;
  /** Accessible name. Absent: decorative (the words beside it already say it). */
  label?:string;color?:string};

/** One icon as a node. If the chosen picture fails to load, the node swaps
 *  itself to the next choice (embedded picture, kit, emoji) and the failed
 *  file is remembered for the rest of the project. */
export function iconNode(token:string,options:IconNodeOptions={}):HTMLElement{
  return nodeFromResolved(resolveIcon(token,options),options);
}
function nodeFromResolved(resolved:ResolvedIcon,options:IconNodeOptions={}):HTMLElement{
  iconStats.nodes++;
  const token=resolved.token;
  const label=options.label;
  const node=span('gh-icon-resolved'+(options.className?' '+options.className:''));
  if(options.size)node.style.width=node.style.height=options.size+'px';
  if(options.color)node.style.color=options.color;
  node.dataset.icon=resolved.id??token;
  if(label){node.setAttribute('role','img');node.setAttribute('aria-label',label);node.title=label;}
  else node.setAttribute('aria-hidden','true');
  const choices=[resolved,...resolved.fallbacks];
  let at=0;
  const show=()=>{
    while(at<choices.length){
      const choice=choices[at];
      if((choice.kind==='art'||choice.kind==='emote')&&choice.src&&failed.has(choice.src)){at++;continue;}
      const child=choiceNode(choice,token,options.size,label);
      if(child instanceof HTMLImageElement){
        child.addEventListener('error',()=>{
          if(choice.src)failed.add(choice.src);
          at++;show();
        },{once:true});
      }
      node.replaceChildren(child);
      return;
    }
    node.replaceChildren(span('gh-icon-emoji-text','❓'));
  };
  show();
  return node;
}

/** The clock's sky: main picture 20px, real extra events 16px beside it, with
 *  the condition as tooltip and accessible name. No state is invented here:
 *  the caller passes what the game already knows (see `skyIconState`). */
export function weatherNode(input:SkyStateInput):HTMLElement{
  const {main,extras}=skyIconState(input);
  const label=[main,...extras].map(state=>SKY_ICON_LABELS[state]).join(' · ');
  const node=span('gh-weather');
  node.title=label;node.setAttribute('role','img');node.setAttribute('aria-label',label);
  node.append(nodeFromResolved(resolver.resolveWeather(main),{size:20}));
  for(const extra of extras)
    node.append(span('gh-weather-extra',nodeFromResolved(resolver.resolveWeather(extra),{size:16})));
  return node;
}

/** A loaded picture for canvas/Phaser marks, or undefined while it loads / when
 *  only the emoji can answer. The kit answers as a monochrome SVG image.
 *  One element per picture per project. */
export function iconImage(token:string):HTMLImageElement|undefined{
  const resolved=resolveIcon(token);
  for(const choice of [resolved,...resolved.fallbacks]){
    if(choice.kind==='kit'&&choice.kit&&choice.kit in icons){
      const src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#211d3a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${icons[choice.kit as KitName]}</svg>`);
      let img=images.get(src);
      if(!img){img=new Image();img.src=src;iconStats.imageLoads++;images.set(src,img);}
      return img.complete&&img.naturalWidth?img:undefined;
    }
    if((choice.kind!=='art'&&choice.kind!=='emote')||!choice.src||failed.has(choice.src))continue;
    let img=images.get(choice.src);
    if(!img){
      img=new Image();img.decoding='async';
      img.addEventListener('error',()=>{failed.add(choice.src!);images.delete(choice.src!);},{once:true});
      img.src=choice.src;iconStats.imageLoads++;
      images.set(choice.src,img);
    }
    return img.complete&&img.naturalWidth?img:undefined;
  }
  return undefined;
}

/** Splits a leading icon token from a label ("🔨 Construir" -> icon + words),
 *  for tips and buttons authored as one string. Free speech is never passed
 *  through here: only engine labels that start with a pictograph. */
export function leadingIcon(text:string):{icon?:string;text:string}{
  const m=/^(\p{Extended_Pictographic}[\uFE0E\uFE0F]?(?:\u200D\p{Extended_Pictographic}[\uFE0E\uFE0F]?)*)\s+([\s\S]+)$/u.exec(text);
  return m?{icon:m[1],text:m[2]}:{text};
}
export type {ResolvedIcon,SkyIconState,SkyStateInput};
