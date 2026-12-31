/** Generic async key-value store for game saves, over IndexedDB when the
 *  browser allows it and over localStorage (or memory, in tests) when it
 *  does not. Every record keeps its value, the date it was written and its
 *  size. Each key also keeps two invisible previous copies: on every valid
 *  write, in the same transaction, the current value becomes backup 1 and
 *  backup 1 becomes backup 2; the oldest falls off. Nothing of that ever
 *  shows to the player — it only means a corrupted current copy is read
 *  back from backup 1, then backup 2, with the broken bytes preserved
 *  aside for recovery. JSON values are only written when they re-read as
 *  valid JSON. This is the game-save store; the Studio document keeps its
 *  own Autosave class (autosave.ts), untouched. See docs/SAVE.md. */

export type SaveRecord={value:string;at:number;size:number};
/** The raw layer under the store: string records by key. `putMany` is one
 *  transaction on IndexedDB, so a rotation never lands half-written. */
export type SaveAdapter={
  kind:'indexeddb'|'localstorage'|'memory';
  getMany(keys:string[]):Promise<(string|undefined)[]>;
  putMany(entries:[string,string][]):Promise<void>;
  remove(keys:string[]):Promise<void>;
};
export type SyncStorage={getItem(key:string):string|null;setItem(key:string,value:string):void;removeItem(key:string):void};

const backupKey=(key:string,n:1|2)=>`${key}:backup${n}`;
const corruptKey=(key:string,at:number)=>`${key}:corrupt:${at}`;
const encode=(value:string,at:number)=>JSON.stringify({value,at,size:value.length} satisfies SaveRecord);
const decode=(raw:string|undefined):SaveRecord|undefined=>{
  if(raw===undefined)return undefined;
  try{
    const parsed=JSON.parse(raw) as Partial<SaveRecord>;
    if(typeof parsed.value==='string'&&typeof parsed.at==='number')
      return {value:parsed.value,at:parsed.at,size:typeof parsed.size==='number'?parsed.size:parsed.value.length};
  }catch{/* a record that does not parse is itself the broken bytes */}
  return {value:raw,at:0,size:raw.length};
};
const validJson=(value:string)=>{try{JSON.parse(value);return true;}catch{return false;}};

export class SaveStore{
  private adapter:SaveAdapter;
  private now:()=>number;
  constructor(adapter:SaveAdapter,now:()=>number=Date.now){this.adapter=adapter;this.now=now;}
  get kind(){return this.adapter.kind;}

  /** Write a value, rotating the two invisible previous copies in the same
   *  transaction. A JSON value that does not re-read valid is refused, so a
   *  broken write can never push the last good copies out. */
  async put(key:string,value:string,options:{json?:boolean}={}):Promise<SaveRecord>{
    if(options.json&&!validJson(value))throw Error('Save inválido: não é JSON legível.');
    const at=this.now();
    const [current,first]=await this.adapter.getMany([key,backupKey(key,1)]);
    const entries:[string,string][]=[[key,encode(value,at)]];
    if(current!==undefined)entries.push([backupKey(key,1),current]);
    if(first!==undefined)entries.push([backupKey(key,2),first]);
    await this.adapter.putMany(entries);
    return {value,at,size:value.length};
  }

  /** Read a value. A corrupted current JSON copy recovers from backup 1,
   *  then backup 2; the broken bytes are preserved aside and the recovered
   *  copy becomes current again without rotating the backups. */
  async get(key:string,options:{json?:boolean}={}):Promise<SaveRecord|undefined>{
    const [current,first,second]=await this.adapter.getMany([key,backupKey(key,1),backupKey(key,2)]);
    const record=decode(current);
    if(!record)return undefined;
    if(!options.json||validJson(record.value))return record;
    for(const raw of [first,second]){
      const backup=decode(raw);
      if(backup&&validJson(backup.value)){
        const at=this.now();
        await this.adapter.putMany([[corruptKey(key,at),current!],[key,encode(backup.value,at)]]);
        return {value:backup.value,at,size:backup.value.length};
      }
    }
    return record; /* nothing good to recover: the caller sees the broken value */
  }

  async remove(key:string){
    await this.adapter.remove([key,backupKey(key,1),backupKey(key,2)]);
  }
}

/** In-memory adapter: tests, and the last resort when nothing persists. */
export function memoryAdapter(seed:Record<string,string>={}):SaveAdapter&{data:Map<string,string>}{
  const data=new Map(Object.entries(seed));
  return {kind:'memory',data,
    getMany:async keys=>keys.map(key=>data.get(key)),
    putMany:async entries=>{for(const [key,value] of entries)data.set(key,value);},
    remove:async keys=>{for(const key of keys)data.delete(key);}};
}

/** localStorage adapter: the fallback when IndexedDB is blocked or absent.
 *  The same rotation runs over plain keys, so the game keeps saving. */
export function localStorageAdapter(storage:SyncStorage):SaveAdapter{
  return {kind:'localstorage',
    getMany:async keys=>keys.map(key=>storage.getItem(key)??undefined),
    putMany:async entries=>{for(const [key,value] of entries)storage.setItem(key,value);},
    remove:async keys=>{for(const key of keys)storage.removeItem(key);}};
}

const DB_NAME='freedom-saves',DB_STORE='records';
/** IndexedDB adapter (database `freedom-saves`, one object store). Rejects
 *  when IndexedDB is missing, blocked or fails to open, so the caller can
 *  fall back instead of losing saves. */
export function indexedDbAdapter(factory:IDBFactory|undefined=
    typeof indexedDB!=='undefined'?indexedDB:undefined):Promise<SaveAdapter>{
  if(!factory)return Promise.reject(Error('IndexedDB indisponível.'));
  return new Promise((resolve,reject)=>{
    let request:IDBOpenDBRequest;
    try{request=factory.open(DB_NAME,1);}catch(e){reject(e);return;}
    request.onupgradeneeded=()=>{
      if(!request.result.objectStoreNames.contains(DB_STORE))request.result.createObjectStore(DB_STORE);
    };
    request.onerror=()=>reject(request.error??Error('IndexedDB não abriu.'));
    request.onblocked=()=>reject(Error('IndexedDB bloqueado.'));
    request.onsuccess=()=>{
      const db=request.result;
      const run=<T>(mode:IDBTransactionMode,work:(store:IDBObjectStore)=>IDBRequest<T>[]):Promise<T[]>=>
        new Promise((done,fail)=>{
          const tx=db.transaction(DB_STORE,mode),store=tx.objectStore(DB_STORE);
          const results:T[]=[];
          // A successful request can still be rolled back before commit.
          tx.oncomplete=()=>done(results);
          tx.onerror=()=>fail(tx.error??Error('IndexedDB falhou.'));
          tx.onabort=()=>fail(tx.error??Error('IndexedDB interrompido.'));
          const requests=work(store);
          requests.forEach((req,at)=>{
            req.onsuccess=()=>{results[at]=req.result;};
            req.onerror=()=>fail(req.error??Error('IndexedDB falhou.'));
          });
        });
      resolve({kind:'indexeddb',
        getMany:async keys=>(await run('readonly',store=>keys.map(key=>store.get(key) as IDBRequest<string|undefined>))),
        putMany:async entries=>{await run('readwrite',store=>entries.map(([key,value])=>store.put(value,key)));},
        remove:async keys=>{await run('readwrite',store=>keys.map(key=>store.delete(key)));}});
    };
  });
}

/** The store the game opens with: IndexedDB when it opens, localStorage
 *  when it does not, memory only when even that is gone. */
export async function openSaveStore(storage?:SyncStorage):Promise<SaveStore>{
  try{return new SaveStore(await indexedDbAdapter());}
  catch{
    let fallback=storage;
    if(!fallback)try{fallback=typeof localStorage!=='undefined'?localStorage:undefined;}catch{/* storage getter may be denied */}
    return new SaveStore(fallback?localStorageAdapter(fallback):memoryAdapter());
  }
}

/** Move known legacy localStorage keys into the store, once: copy, re-read
 *  to verify, and only then remove the legacy key. Idempotent — a target
 *  that already holds a value is never overwritten (a newer partida in
 *  IndexedDB wins), and running again copies nothing twice. Returns the
 *  legacy keys that were migrated or found already migrated. */
export async function migrateLegacy(store:SaveStore,storage:SyncStorage,
    moves:{from:string;to:string;json?:boolean}[]):Promise<string[]>{
  const done:string[]=[];
  for(const move of moves){
    const raw=storage.getItem(move.from);
    if(raw===null)continue;
    const existing=await store.get(move.to,{json:move.json});
    if(!existing){
      if(move.json&&!validJson(raw))continue; /* broken legacy bytes stay where they are */
      await store.put(move.to,raw,{json:move.json});
      const back=await store.get(move.to,{json:move.json});
      if(back?.value!==raw)continue; /* not verified: keep the legacy copy */
    }
    storage.removeItem(move.from);
    done.push(move.from);
  }
  return done;
}
