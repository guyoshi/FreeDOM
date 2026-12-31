/** One lock for every fade and cutscene transition.
 *
 * While a fade is running the controls are dead: no pause, no ESC, no
 * orders, no camera. Pausing mid-fade used to hide the veil and drop the
 * player back into the scene half-transitioned. Anything that fades —
 * loading screens, the opening story, a visit, an interior swap, an event
 * `transition.fade` — holds this lock for its whole duration, and the
 * input paths ask it before acting. Pausing before or after a fade is
 * untouched. */
let held=0;

export const transitionLock={
  get active(){return held>0;},
  /** Holds the lock; the returned release is idempotent. */
  begin():()=>void{
    held++;
    let done=false;
    return ()=>{if(done)return;done=true;held=Math.max(0,held-1);};
  },
  /** Runs `fn` under the lock, releasing on success, error or abort. */
  async run<T>(fn:()=>Promise<T>):Promise<T>{
    const release=transitionLock.begin();
    try{return await fn();}finally{release();}
  },
};
