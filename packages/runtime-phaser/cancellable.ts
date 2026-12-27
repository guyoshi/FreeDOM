/** Bridge Phaser callbacks to cooperative event cancellation. stop must remove the in-flight effect. */
export function cancellable(signal:AbortSignal|undefined,start:(done:()=>void)=>void,stop:()=>void):Promise<void>{
 return new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(signal.reason);return;}
  const done=()=>{signal?.removeEventListener('abort',abort);resolve();};
  const abort=()=>{signal?.removeEventListener('abort',abort);try{stop();}finally{reject(signal?.reason);}};
  signal?.addEventListener('abort',abort,{once:true});
  try{start(done);}catch(error){signal?.removeEventListener('abort',abort);reject(error);}
 });
}
