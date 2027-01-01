/** Prefabs: uma definição escrita uma vez, com variantes nomeadas e ajustes por peça.
 *  Puro (sem fs, sem DOM). O schema dono (prop, móvel, personagem, item) continua validando o
 *  resultado: o prefab só junta dados — base, variante e, por cima, o ajuste individual. */
import * as z from 'zod';

const id=z.string().regex(/^[a-z][a-z0-9_-]*$/).max(100);
const definition=z.record(z.string(),z.unknown());

export const prefabVariantSchema=z.strictObject({
  id,title:z.string().min(1).max(120).optional(),
  /** O que muda em cima da base, só nesta variante. */
  overrides:definition
});
export const prefabSchema=z.strictObject({
  id,title:z.string().min(1).max(200),
  kind:z.enum(['prop','object','character','furniture','item']),
  /** A definição comum: é o que o schema dono receberia se não houvesse variante. */
  base:definition,
  variants:z.array(prefabVariantSchema).max(24).default([]),
  note:z.string().optional()
});
export type Prefab=z.infer<typeof prefabSchema>;
export type PrefabVariant=z.infer<typeof prefabVariantSchema>;
export const prefabLibrarySchema=z.strictObject({schemaVersion:z.literal(1),prefabs:z.array(prefabSchema).max(500)});
export type PrefabLibrary=z.infer<typeof prefabLibrarySchema>;

export type Resolved={
  id:string;title:string;kind:Prefab['kind'];
  /** Variante usada, quando houver. */
  variant?:string;
  definition:Record<string,unknown>;
  /** O que entrou por cima da base, para rastrear de onde veio cada campo. */
  applied:string[];
};

/** Junta base → variante → ajuste individual. O ajuste individual ganha de tudo. */
export function resolvePrefab(prefab:Prefab,variantId?:string,override:Record<string,unknown>={},validate?:(definition:Record<string,unknown>)=>void):Resolved{
  const p=prefabSchema.parse(prefab),applied:string[]=[];
  let definition:Record<string,unknown>={...p.base};
  if(variantId!==undefined){
    const variant=p.variants.find(v=>v.id===variantId);
    if(!variant)throw Error('Unknown variant: '+variantId+' (prefab '+p.id+')');
    definition={...definition,...variant.overrides};applied.push('variant:'+variantId);
  }
  if(Object.keys(override).length){definition={...definition,...override};applied.push(...Object.keys(override));}
  validate?.(definition);
  return {id:p.id,title:p.title,kind:p.kind,variant:variantId,definition,applied};
}

/** Uma variação a mais, sem criar outro prefab: ajuste individual de uma peça. */
export function withOverride(prefab:Prefab,override:Record<string,unknown>):Prefab{
  const p=prefabSchema.parse(prefab);
  return {...p,base:{...p.base,...override}};
}

export function prefabVariants(prefab:Prefab):{id:string;title:string}[]{
  const p=prefabSchema.parse(prefab);
  return [{id:'',title:'base'},...p.variants.map(v=>({id:v.id,title:v.title??v.id}))];
}

/** Acha um prefab na biblioteca pelo id. */
export function findPrefab(library:PrefabLibrary,prefabId:string):Prefab{
  const lib=prefabLibrarySchema.parse(library),found=lib.prefabs.find(p=>p.id===prefabId);
  if(!found)throw Error('Unknown prefab: '+prefabId);
  return found;
}

/** Problemas da biblioteca: id repetido, variante repetida, ajuste que aponta campo inexistente. */
export function prefabProblems(library:PrefabLibrary):string[]{
  const lib=prefabLibrarySchema.parse(library),problems:string[]=[];
  const seen=new Set<string>();
  for(const p of lib.prefabs){
    if(seen.has(p.id))problems.push(`${p.id}: prefab repetido`);
    seen.add(p.id);
    const variantIds=new Set<string>();
    for(const v of p.variants){
      if(variantIds.has(v.id))problems.push(`${p.id}: variante repetida "${v.id}"`);
      variantIds.add(v.id);
      for(const key of Object.keys(v.overrides))if(!(key in p.base))problems.push(`${p.id}/${v.id}: ajuste em campo que a base não tem ("${key}")`);
    }
  }
  return problems;
}

/** Prefabs que servem para um tipo (ex.: só móveis). */
export function prefabsOfKind(library:PrefabLibrary,kind:Prefab['kind']):Prefab[]{
  return prefabLibrarySchema.parse(library).prefabs.filter(p=>p.kind===kind);
}
