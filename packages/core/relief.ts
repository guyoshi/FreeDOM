/** Relevo com luz (normal maps) para a arte do mapa: qual arte veste qual mapa normal, com que
 *  força e por qual família de material. Genérico: o motor só sabe casar arte → mapa → intensidade
 *  e acender o que está perto de uma luz; a arte e a lista de materiais são do jogo
 *  (`project.settings.relief`, opt-in). Nada aqui toca em regra, save ou simulação.
 *
 *  Convenção de cor: a mesma de `tools/sprites/normal_map.py` e do pipeline de luz do Phaser —
 *  R = +x (direita), G = +y para cima na tela, B = +z (para quem olha).
 */
import {z} from 'zod';

const materialId=z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/);
/** Arte de uma folha: `imagem` quando o desenho é a folha inteira, ou `imagem#x,y,w,h` (células). */
const artId=z.string().regex(/^[a-z0-9_][a-z0-9_.-]{0,79}(?:#\d{1,4},\d{1,4},\d{1,4},\d{1,4})?$/i);
/** Só arquivo do próprio jogo (`media/...`), nunca URL nem caminho para fora. */
const reliefPath=z.string().regex(/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.(?:png|webp)$/i).max(200);
const amount=z.number().min(0).max(2);

export const reliefSchema=z.strictObject({
  /** Desligado, nada muda no jogo (como se o projeto não tivesse relevo). */
  enabled:z.boolean(),
  /** Multiplicador geral sobre todos os materiais (1 = como a arte foi gerada). */
  intensity:amount,
  /** Multiplicador por família de material (pedra, madeira, telha…). */
  categories:z.record(materialId,amount),
  materials:z.array(z.strictObject({
    id:materialId,
    /** Mapa normal, mesma dimensão e layout da arte (pixels transparentes neutros). */
    normal:reliefPath,
    category:materialId.optional(),
    intensity:amount,
    /** Toda arte que veste este material: variantes de cor com a mesma geometria dividem o mapa. */
    arts:z.array(artId).min(1).max(4000),
  })).min(1).max(400),
  /** As luzes que acendem o relevo: alcance e teto de sprites acesos ao mesmo tempo. */
  lights:z.strictObject({radius:z.number().min(0.2).max(4),max:z.number().int().min(0).max(200)}),
});
export type Relief=z.infer<typeof reliefSchema>;
/** Padrões dos campos opcionais, para o jogo escrever só o que quer mudar. */
export const RELIEF_DEFAULTS={enabled:true,intensity:1,categories:{},lights:{radius:1,max:48}} as const;
/** Valida o que o projeto trouxe; nada quando o projeto não optou pelo relevo. */
export function reliefOf(project:{settings?:{relief?:unknown}}):Relief|undefined{
  const parsed=reliefSchema.safeParse(project.settings?.relief);
  return parsed.success?parsed.data:undefined;
}
export type ReliefEntry={art:string;normal:string;intensity:number;category?:string};
export type ReliefPlan={entries:Map<string,ReliefEntry>;radius:number;max:number};
const clamp=(v:number,low:number,high:number)=>Math.max(low,Math.min(high,v));
/** A lista do que acender: arte → {mapa, força}. `scale` é o multiplicador do laboratório/jogo. */
export function reliefPlan(config:Relief|undefined,scale=1):ReliefPlan|undefined{
  if(!config?.enabled||scale<=0)return undefined;
  const entries=new Map<string,ReliefEntry>();
  for(const m of config.materials){
    const family=m.category?config.categories[m.category]??1:1;
    const intensity=clamp(m.intensity*family*config.intensity*scale,0,2);
    for(const art of m.arts)entries.set(art,{art,normal:m.normal,intensity,category:m.category});
  }
  return entries.size?{entries,radius:config.lights.radius,max:config.lights.max}:undefined;
}
/** O que o relatório precisa saber: artes repetidas (o último material vale) e material sem arte. */
export function reliefNotes(config:Relief|undefined):{code:string;text:string}[]{
  if(!config)return [];
  const out:{code:string;text:string}[]=[];
  const seen=new Map<string,string>();
  for(const m of config.materials){
    if(!m.arts.length)out.push({code:'empty-material',text:'Material '+m.id+' não está em nenhuma arte.'});
    for(const art of m.arts){
      const before=seen.get(art);
      if(before&&before!==m.id)out.push({code:'twice',text:art+' aparece em '+before+' e em '+m.id+': vale '+m.id+'.'});
      seen.set(art,m.id);
    }
    if(m.category&&!(m.category in config.categories))
      out.push({code:'no-category',text:'Material '+m.id+' usa a família '+m.category+', que não tem força própria.'});
  }
  return out;
}
/** Achata o relevo: `intensity` 0 devolve o plano puro, 1 a arte como foi gerada. Usado para a força
 *  por material e por família sem gerar outra arte. */
export function flattenNormal(r:number,g:number,b:number,intensity:number):[number,number,number]{
  const k=clamp(intensity,0,3);
  let x=(r-128)/127*k,y=(g-128)/127*k,leng=Math.hypot(x,y,1);
  x/=leng;y/=leng;
  const z=1/leng;
  return [Math.round((x*.5+.5)*255),Math.round((y*.5+.5)*255),Math.round((z*.5+.5)*255)];
}
