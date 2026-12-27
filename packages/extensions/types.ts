/** Custom effects: what the AI writes when the ready-made actions cannot do what was asked.
 *  One file per effect in this folder; it then shows up in the editor like any action. */
export type ExtensionParams=Record<string,string|number|boolean>;
export type ExtensionContext={
  /** Empty layer covering the game view. Whatever is added stays until the effect is cleared. */
  layer:HTMLElement;
  params:ExtensionParams;
  signal?:AbortSignal;
  wait(ms:number):Promise<void>;
};
export type Extension={name:string;title:string;description:string;
  /** Accepted parameters and their defaults; the default also fixes the type. */
  params:ExtensionParams;
  run(context:ExtensionContext):Promise<void>;
};
export function resolveParams(extension:Extension,given:ExtensionParams):ExtensionParams{
  for(const [key,value] of Object.entries(given))if(!Object.hasOwn(extension.params,key)||typeof extension.params[key]!==typeof value)throw Error(`Parâmetro inválido em "${extension.name}": ${key}`);
  return {...extension.params,...given};
}
