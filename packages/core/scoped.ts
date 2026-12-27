/** `self-name` variables belong to whoever owns the running event (one memory per character). */
export const selfKey=(key:string,owner?:string)=>owner&&key.startsWith('self-')?`self-${owner}--${key.slice(5)}`:key;
export class ScopedValues<V> extends Map<string,V>{
  private owner?:string;
  readonly written=new Set<string>();
  private ready=false;
  constructor(source:ReadonlyMap<string,V>,owner?:string){
    super();this.owner=owner;
    for(const [k,v] of source)super.set(k,v);
    this.ready=true;
  }
  override get(key:string){return super.get(selfKey(key,this.owner));}
  override has(key:string){return super.has(selfKey(key,this.owner));}
  override set(key:string,value:V){
    if(!this.ready)return super.set(key,value);
    const real=selfKey(key,this.owner);this.written.add(real);return super.set(real,value);
  }
  /** Only what this run wrote goes back, so events running side by side do not undo each other. */
  commit(target:Map<string,V>){for(const k of this.written)target.set(k,super.get(k)!);}
}
