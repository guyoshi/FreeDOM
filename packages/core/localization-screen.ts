/** A localização numa tela (Lote D, item D7): os textos do projeto (falas, itens, missões, marcos,
 *  telas e personagens) com a chave de cada um, o texto original e a tradução por idioma, com queda
 *  para pt-BR. Mesmo validador do resto (`validateProject`). Dai puro, sem DOM. */
import * as z from 'zod';
import {validateProject} from './model.ts';
import type {Project} from './model.ts';
import {baseLanguage,localizationSchema,localize,textCatalog} from './localization.ts';
import type {Localization,RecipeLike,TextEntry} from './localization.ts';

const locale=z.string().regex(/^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/).max(24);
type Projectish=Parameters<typeof textCatalog>[0]&Pick<Project,'localization'|'settings'>;

export type TextRow=TextEntry&{translation:string|undefined;done:boolean;fallbackUsed:boolean};
export type LanguageRow={id:string;total:number;done:number;missing:string[]};
export type LocalizationScreen={language:string;fallback:string;keys:TextRow[];languages:LanguageRow[];problems:string[]};

/** O idioma em uso: o escolhido nas configurações do projeto, ou o português. */
export const activeLanguage=(project:{settings?:{language?:string}})=>project.settings?.language??baseLanguage;

/** Lê a localização: cada chave com o texto original, a tradução no idioma pedido e o que falta. */
export function localizationScreen(project:Projectish,language=activeLanguage(project),recipes?:readonly RecipeLike[]):LocalizationScreen{
  const loc=project.localization,entries=textCatalog(project,recipes),fallback=loc?.fallback??baseLanguage;
  const keys:TextRow[]=entries.map(entry=>{
    const own=loc?.translations[language]?.[entry.key],fallbackText=loc?.translations[fallback]?.[entry.key];
    return {...entry,translation:own,fallbackUsed:own===undefined&&fallbackText!==undefined,done:own!==undefined||language===fallback};
  });
  const table=loc?.translations[language]??{};
  const known=new Set(entries.map(e=>e.key));
  const problems:string[]=[];
  if(loc&&loc.fallback!==loc.fallback.trim())problems.push('Idioma de queda com espaço sobrando.');
  if(language!==fallback){
    const missing=keys.filter(k=>!k.done).map(k=>k.key);
    if(missing.length)problems.push(`${missing.length} texto(s) sem tradução em ${language} — o jogo mostra o português.`);
  }
  for(const key of Object.keys(table))if(!known.has(key))problems.push(`A tradução tem uma chave que não existe no projeto: ${key}.`);
  const languages:LanguageRow[]=Object.keys(loc?.translations??{}).map(id=>{
    const total=entries.length,done=entries.filter(e=>loc!.translations[id]?.[e.key]!==undefined).length;
    return {id,total,done,missing:entries.filter(e=>loc!.translations[id]?.[e.key]===undefined).map(e=>e.key)};
  });
  return {language,fallback,keys,languages,problems};
}

/** As edições da tela e da linha de comando. Tudo ou nada, como o resto. */
export const localizationCommandSchema=z.discriminatedUnion('type',[
  z.strictObject({type:z.literal('text.set'),language:locale,key:z.string().min(1).max(160),text:z.string().min(1).max(4096)}),
  z.strictObject({type:z.literal('text.remove'),language:locale,key:z.string().min(1).max(160)}),
  z.strictObject({type:z.literal('language.ensure'),language:locale})
]);
export type LocalizationCommand=z.input<typeof localizationCommandSchema>;

/** Aplica as edições no projeto e passa pelo mesmo validador (`validateProject`). */
export function editLocalization(project:Project,commands:readonly unknown[]):Project{
  const next=structuredClone(project);
  const loc=()=>next.localization??(next.localization={fallback:baseLanguage,translations:{}} as Localization);
  for(const raw of commands){
    const c=localizationCommandSchema.parse(raw);
    const table=loc().translations;
    if(c.type==='text.set'){
      if(c.language===loc().fallback)
        throw Error(`O idioma ${c.language} é o de queda: o texto original mora no projeto.`);
      (table[c.language]??={})[c.key]=c.text;
    }else if(c.type==='text.remove'){
      const own=table[c.language];if(own)delete own[c.key];
      if(own&&!Object.keys(own).length)delete table[c.language];
    }else{
      table[c.language]??={};
    }
  }
  next.localization=localizationSchema.parse(next.localization);
  validateProject(next);
  return next;
}

/** O tradutor que o motor usa nas telas: por chave (widgets e botões) e por texto de origem. */
export const translatorFor=(project:Projectish)=>(key:string,source:string)=>localize(project.localization,activeLanguage(project),key,source);
