/** Localização (Lote D, item D7): os textos do projeto fora do código, numa tabela por idioma com
 *  queda para pt-BR. Mesma forma que o pacote de evento já usa (`fallback` + `translations`), agora no
 *  próprio projeto: `project.localization`. O catálogo dá a cada texto autoral uma chave estável e
 *  guarda o texto de origem (pt-BR); a tradução entra por idioma. Dai puro, sem DOM. */
import * as z from 'zod';
import type {Quest} from './quests.ts';
import {engineCatalog} from './strings.ts';

const locale=z.string().regex(/^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/).max(24);
export const localizationSchema=z.strictObject({
  /** Idioma de onde os textos saem (o texto original do projeto). */
  fallback:locale,
  /** Por idioma, cada chave com o texto traduzido. */
  translations:z.record(locale,z.record(z.string().min(1).max(160),z.string().min(1).max(4096)))
});
export type Localization=z.infer<typeof localizationSchema>;
/** Os idiomas que o Studio oferece, com o nome que aparece na tela. */
export const languages=[['pt-BR','Português (Brasil)'],['en-GB','English (UK)']] as const;
export const baseLanguage='pt-BR';

type TextLike={id:string;name:string;description?:string};
type WidgetLike={id:string;type:string;text?:string;label?:string};
type ScreenLike={id:string;name:string;groups:readonly {widgets:readonly WidgetLike[]}[]};
/** O mínimo que o projeto precisa ter para o catálogo de textos. */
export type WithTexts={
  economy?:{items?:readonly TextLike[];shop?:{title?:string}};
  quests?:readonly Quest[];
  settings?:{milestones?:{list?:readonly {name:string}[]}};
  ui?:{screens?:readonly ScreenLike[]};
  characters?:readonly {id:string;name:string}[];
  recipes?:readonly {id:string;steps:readonly {action?:string;text?:string;choices?:readonly {id:string;text:string}[]}[]}[];
};
export type TextEntry={key:string;where:'fala'|'item'|'missão'|'marco'|'tela'|'personagem'|'motor';label:string;text:string};

/** Todas as chaves de texto do projeto, com o texto original (pt-BR) e onde ele mora. */
export type RecipeLike={id:string;steps:readonly unknown[]};
export function textCatalog(project:WithTexts,recipes:readonly RecipeLike[]=project.recipes??[]):TextEntry[]{
  const out:TextEntry[]=[];
  const add=(key:string,where:TextEntry['where'],label:string,text:string)=>out.push({key,where,label,text});
  for(const recipe of recipes){
    let n=0;
    for(const step of recipe.steps as readonly {action?:string;text?:string;choices?:readonly {id:string;text:string}[]}[]){
      if(step.action==='dialogue.show'&&typeof step.text==='string'){
        n++;add(`fala:${recipe.id}:${n}`,'fala',`Fala ${n} de ${recipe.id}`,step.text);
      }
      // Os rótulos das escolhas de uma pergunta também são texto do projeto: uma chave por escolha.
      if(step.action==='dialogue.choose'&&Array.isArray(step.choices))
        for(const c of step.choices)add(`escolha:${recipe.id}:${c.id}`,'fala',`Escolha ${c.id} de ${recipe.id}`,c.text);
    }
  }
  for(const item of project.economy?.items??[]){
    add(`item:${item.id}:name`,'item',`Nome de ${item.name}`,item.name);
    if(item.description)add(`item:${item.id}:description`,'item',`Descrição de ${item.name}`,item.description);
  }
  for(const quest of project.quests??[]){
    add(`missao:${quest.id}:name`,'missão',`Missão ${quest.name}`,quest.name);
    if(quest.summary)add(`missao:${quest.id}:summary`,'missão',`Resumo de ${quest.name}`,quest.summary);
    for(const step of quest.steps){
      add(`missao:${quest.id}:passo:${step.id}:name`,'missão',`Passo ${step.name}`,step.name);
      if(step.hint)add(`missao:${quest.id}:passo:${step.id}:hint`,'missão',`Ajuda de ${step.name}`,step.hint);
      step.goals.forEach((goal,i)=>add(`missao:${quest.id}:passo:${step.id}:objetivo:${i+1}`,'missão',`Objetivo de ${step.name}`,goal.label));
    }
  }
  (project.settings?.milestones?.list??[]).forEach((m,i)=>add(`marco:${i+1}:name`,'marco',`Marco ${i+1}`,m.name));
  for(const screen of project.ui?.screens??[]){
    add(`tela:${screen.id}:name`,'tela',`Nome da tela ${screen.id}`,screen.name);
    for(const group of screen.groups)for(const widget of group.widgets){
      if(widget.type==='text'&&widget.text)add(`tela:${screen.id}:${widget.id}:text`,'tela',`Texto ${widget.id} de ${screen.id}`,widget.text);
      if(widget.type==='button'&&widget.label)add(`tela:${screen.id}:${widget.id}:label`,'tela',`Botão ${widget.id} de ${screen.id}`,widget.label);
    }
  }
  for(const c of project.characters??[])add(`personagem:${c.id}:name`,'personagem',`Nome de ${c.id}`,c.name);
  // As frases do próprio motor (pausa, configurações): traduzíveis como qualquer texto do jogo.
  return [...out,...engineCatalog()];
}
/** A tradução de uma chave: o idioma pedido, depois a queda, depois o próprio texto de origem. */
export function localize(loc:Localization|undefined,language:string,key:string,source:string):string{
  if(!loc)return source;
  const wanted=loc.translations[language],fallback=loc.translations[loc.fallback];
  return wanted?.[key]??fallback?.[key]??source;
}
/** Traduz por texto de origem: serve para o motor aplicar a tabela onde só recebe a frase pronta. */
export function textTranslator(loc:Localization|undefined,language:string,catalog:readonly TextEntry[]){
  if(!loc)return (text:string)=>text;
  const byText=new Map(catalog.map(entry=>[entry.text,entry.key]));
  return (text:string)=>{
    const key=byText.get(text);
    return key?localize(loc,language,key,text):text;
  };
}
