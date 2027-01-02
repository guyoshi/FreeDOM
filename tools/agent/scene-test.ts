/** Cena de teste isolada (P140): a parte de arquivo. O descritor vira um `.freedom.json` de
 *  teste numa pasta temporária fora do Git (`.local/scene-tests/<cena>/`), que o Agent abre como
 *  abre qualquer jogo — mesmo runtime, mesma validação — sem tocar no projeto nem no save do
 *  jogador. Nada aqui desenha nem simula: isso é do `tools/freedom.ts`. */
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,readdirSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {buildTestScene} from '../../packages/core/test-scene.ts';
import type {SceneBuildReport,SceneWorkspace} from '../../packages/core/test-scene.ts';

export type SceneWorkspaceFull=SceneWorkspace&{recipes?:unknown[];modules?:unknown};
export const sceneRoot=(root:string)=>join(root,'.local','scene-tests');
export const sceneDir=(root:string,id:string)=>join(sceneRoot(root),id);
export const sceneProjectPath=(root:string,id:string)=>join(sceneDir(root,id),id+'.freedom.json');
export const scenePlanPath=(root:string,id:string)=>join(sceneDir(root,id),'plano.json');
/** Hash curto e estável do arquivo, para provar que o projeto de origem não foi tocado. */
export const shotHash=(text:string)=>createHash('sha256').update(text).digest('hex').slice(0,16);

/** Lê o arquivo de descritor (JSON). Erro de leitura vira mensagem clara, não stack. */
export function readSceneFile(file:string):unknown{
  if(!existsSync(file))throw Error('Cena não encontrada: '+file);
  try{return JSON.parse(readFileSync(file,'utf8'));}
  catch(e){throw Error(`A cena não é JSON válido (${file}): ${e instanceof Error?e.message:String(e)}`);}
}

/** Só o plano: monta em memória, valida e devolve o relatório. Não grava nada. */
export function planScene(workspace:SceneWorkspaceFull,raw:unknown){return buildTestScene(workspace,raw);}

/** Grava o projeto de teste isolado (uma pasta por cena, descartável) e o plano ao lado. */
export function writeScene(root:string,workspace:SceneWorkspaceFull,raw:unknown){
  const built=buildTestScene(workspace,raw);
  const dir=sceneDir(root,built.report.id),file=sceneProjectPath(root,built.report.id);
  mkdirSync(dir,{recursive:true});
  const json=JSON.stringify(built.workspace,null,2)+'\n';
  writeFileSync(file,json,'utf8');
  writeFileSync(scenePlanPath(root,built.report.id),JSON.stringify(
    {sceneId:built.report.id,project:JSON.parse(JSON.stringify(built.workspace.project)).id,report:built.report,bytes:json.length},null,2)+'\n','utf8');
  return {dir,file,rel:file.slice(root.length+1).replaceAll('\\','/'),bytes:json.length,report:built.report,save:built.save};
}

/** Apaga a pasta da cena (projeto de teste e plano). Nunca apaga nada fora de `.local/scene-tests`. */
export function discardScene(root:string,id:string){
  const dir=sceneDir(root,id);
  if(!existsSync(dir))return {removed:false,dir};
  rmSync(dir,{recursive:true,force:true});
  return {removed:!existsSync(dir),dir};
}

/** As cenas montadas agora, com tamanho do arquivo e se ainda dá para abrir. */
export function listScenes(root:string){
  const base=sceneRoot(root);
  if(!existsSync(base))return [];
  return readdirSync(base,{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>{
    const file=sceneProjectPath(root,d.name);
    return {id:d.name,exists:existsSync(file),bytes:existsSync(file)?statSync(file).size:0};
  });
}

export type SceneRunReport={
  sceneId:string;project:string;seed:number;report:SceneBuildReport;
  steps:number|null;stops:{name:string;hour:number|null;reachedHour:number|null;shot:string|null;/** Chegou na hora pelo painel DEV (porta do relógio), sem os turnos. */hourJumped?:boolean}[];
  inspect:unknown;discarded:boolean;projectUntouched:boolean;
};
