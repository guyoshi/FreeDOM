import type {Game} from '../core/game.ts';
/** Browser adapter for the run log: localStorage copy + file download for AI review. */
export const runLogKey=(projectId:string)=>'freedom:runlog:'+projectId;
export function stashRunLog(game:Game,storage:Storage=localStorage){
  try{storage.setItem(runLogKey(game.runLog().summary().projectId),game.runLog().toJSONL());}catch{/* log is best-effort */}
}
export function downloadRunLog(game:Game){
  const log=game.runLog(),url=URL.createObjectURL(new Blob([log.toJSONL()],{type:'application/x-ndjson'}));
  const a=document.createElement('a');a.href=url;a.download=log.fileName();a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
