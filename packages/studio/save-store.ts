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
  /** Every key held, so deleting a record can also take its preserved
   *  corrupt copies (`<key>:corrupt:<date>`), whose names are not known
   *  ahead of time. */
  keys():Promise<string[]>;
};
export type SyncStorage={getItem(key:string):string|null;setItem(key:string,value:string):void;removeItem(key:string):void;
  /** The real localStorage can list itself; a minimal stand-in may not. */
  length?:number;key?:(index:number)=>string|null};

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

  /** Delete a record for good: the current copy, both invisible backups
   *  and any preserved corrupt bytes, in one removal, so nothing of it
   *  can be read back or resurrected later. */
  async remove(key:string){await this.removeMany([key]);}
  /** Delete several records the same way, in a single removal (one
   *  IndexedDB transaction), so a set never lands half-deleted there. */
  async removeMany(keys:string[]){
    const all=new Set<string>();
    for(const key of keys){
      all.add(key);all.add(backupKey(key,1));all.add(backupKey(key,2));
    }
    const corruptPrefixes=keys.map(key=>`${key}:corrupt:`);
    for(const held of await this.adapter.keys())
      if(corruptPrefixes.some(prefix=>held.startsWith(prefix)))all.add(held);
    await this.adapter.remove([...all]);
  }
}

/** In-memory adapter: tests, and the last resort when nothing persists. */
export function memoryAdapter(seed:Record<string,string>={}):SaveAdapter&{data:Map<string,string>}{
  const data=new Map(Object.entries(seed));
  return {kind:'memory',data,
    getMany:async keys=>keys.map(key=>data.get(key)),
    putMany:async entries=>{for(const [key,value] of entries)data.set(key,value);},
    remove:async keys=>{for(const key of keys)data.delete(key);},
    keys:async()=>[...data.keys()]};
}

/** localStorage adapter: the fallback when IndexedDB is blocked or absent.
 *  The same rotation runs over plain keys, so the game keeps saving. */
export function localStorageAdapter(storage:SyncStorage):SaveAdapter{
  return {kind:'localstorage',
    getMany:async keys=>keys.map(key=>storage.getItem(key)??undefined),
    putMany:async entries=>{for(const [key,value] of entries)storage.setItem(key,value);},
    remove:async keys=>{for(const key of keys)storage.removeItem(key);},
    keys:async()=>{
      const held:string[]=[];
      if(storage.key&&typeof storage.length==='number')
        for(let at=0;at<storage.length;at++){const key=storage.key(at);if(key!==null)held.push(key);}
      return held;
    }};
}

const DB_NAME='freedom-saves',DB_STORE='records';
/** How long IndexedDB gets to open before the game falls back. A blocked
 *  or wedged database must never leave a click waiting forever: when it
 *  answers in time (the normal case) nothing changes and every existing
 *  save is read from it; only silence past the deadline falls back. */
export const SAVE_OPEN_TIMEOUT_MS=5_000;
/** The same guard per transaction, so a database that opens but never
 *  answers a read or a write also fails instead of hanging the screen. */
export const SAVE_TX_TIMEOUT_MS=10_000;
/** IndexedDB adapter (database `freedom-saves`, one object store). Rejects
 *  when IndexedDB is missing, blocked, fails to open or does not answer
 *  within `timeoutMs`, so the caller can fall back instead of losing
 *  saves — or waiting on a promise that never settles. */
export function indexedDbAdapter(factory:IDBFactory|undefined=
    typeof indexedDB!=='undefined'?indexedDB:undefined,
    timeoutMs=SAVE_OPEN_TIMEOUT_MS):Promise<SaveAdapter>{
  if(!factory)return Promise.reject(Error('IndexedDB indisponível.'));
  return new Promise((resolve,reject)=>{
    let request:IDBOpenDBRequest;
    try{request=factory.open(DB_NAME,1);}catch(e){reject(e);return;}
    let settled=false;
    const timer=setTimeout(()=>{
      if(settled)return;settled=true;
      reject(Error('IndexedDB demorou para abrir.'));
    },timeoutMs);
    const fail=(e:unknown)=>{
      if(settled)return;settled=true;clearTimeout(timer);reject(e);
    };
    request.onupgradeneeded=()=>{
      if(!request.result.objectStoreNames.contains(DB_STORE))request.result.createObjectStore(DB_STORE);
    };
    request.onerror=()=>fail(request.error??Error('IndexedDB não abriu.'));
    request.onblocked=()=>fail(Error('IndexedDB bloqueado.'));
    request.onsuccess=()=>{
      const db=request.result;
      /* Opened after the deadline: the fallback already owns the saves,
         so this late connection closes instead of holding the database. */
      if(settled){db.close();return;}
      settled=true;clearTimeout(timer);
      const run=<T>(mode:IDBTransactionMode,work:(store:IDBObjectStore)=>IDBRequest<T>[]):Promise<T[]>=>
        new Promise((done,failTx)=>{
          const tx=db.transaction(DB_STORE,mode),store=tx.objectStore(DB_STORE);
          const results:T[]=[];
          const txTimer=setTimeout(()=>failTx(Error('IndexedDB demorou para responder.')),
            SAVE_TX_TIMEOUT_MS);
          const finish=(settle:()=>void)=>{clearTimeout(txTimer);settle();};
          // A successful request can still be rolled back before commit.
          tx.oncomplete=()=>finish(()=>done(results));
          tx.onerror=()=>finish(()=>failTx(tx.error??Error('IndexedDB falhou.')));
          tx.onabort=()=>finish(()=>failTx(tx.error??Error('IndexedDB interrompido.')));
          const requests=work(store);
          requests.forEach((req,at)=>{
            req.onsuccess=()=>{results[at]=req.result;};
            req.onerror=()=>finish(()=>failTx(req.error??Error('IndexedDB falhou.')));
          });
        });
      resolve({kind:'indexeddb',
        getMany:async keys=>(await run('readonly',store=>keys.map(key=>store.get(key) as IDBRequest<string|undefined>))),
        putMany:async entries=>{await run('readwrite',store=>entries.map(([key,value])=>store.put(value,key)));},
        remove:async keys=>{await run('readwrite',store=>keys.map(key=>store.delete(key)));},
        keys:async()=>((await run('readonly',
          store=>[store.getAllKeys() as IDBRequest<IDBValidKey[]>]))[0]??[])
          .filter((key):key is string=>typeof key==='string')});
    };
  });
}

/** The store the game opens with: IndexedDB when it opens in time,
 *  localStorage when it does not, memory only when even that is gone. */
export async function openSaveStore(storage?:SyncStorage,
    options:{factory?:IDBFactory;timeoutMs?:number}={}):Promise<SaveStore>{
  try{return new SaveStore(await indexedDbAdapter(
    'factory' in options?options.factory
      :typeof indexedDB!=='undefined'?indexedDB:undefined,
    options.timeoutMs));}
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
