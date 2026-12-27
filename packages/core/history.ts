/** Snapshot undo/redo shared by the authoring editors. Values are JSON data. */
export class History<T>{
  private past:T[]=[];private future:T[]=[];private value:T;private readonly limit:number;
  constructor(initial:T,limit=100){this.value=structuredClone(initial);this.limit=limit;}
  get current():T{return structuredClone(this.value);}
  get canUndo(){return this.past.length>0;}
  get canRedo(){return this.future.length>0;}
  /** Returns false when nothing changed, so no-op edits do not pollute undo. */
  commit(next:T):boolean{
    if(JSON.stringify(next)===JSON.stringify(this.value))return false;
    this.past.push(this.value);if(this.past.length>this.limit)this.past.shift();
    this.value=structuredClone(next);this.future=[];return true;
  }
  undo(){const p=this.past.pop();if(p!==undefined){this.future.push(this.value);this.value=p;}return this.current;}
  redo(){const n=this.future.pop();if(n!==undefined){this.past.push(this.value);this.value=n;}return this.current;}
}
