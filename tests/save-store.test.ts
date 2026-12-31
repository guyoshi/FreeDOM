import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SaveStore,memoryAdapter,localStorageAdapter,migrateLegacy,
  indexedDbAdapter,openSaveStore,type SyncStorage} from '../packages/studio/save-store.ts';

const syncStorage=(seed:Record<string,string>={}):SyncStorage&{data:Map<string,string>}=>{
  const data=new Map(Object.entries(seed));
  return {data,getItem:key=>data.get(key)??null,
    setItem:(key,value)=>{data.set(key,value);},removeItem:key=>{data.delete(key);}};
};

test('every valid write rotates exactly two invisible previous copies',async()=>{
  const adapter=memoryAdapter();
  let now=1000;
  const store=new SaveStore(adapter,()=>now+=1000);
  await store.put('k',JSON.stringify({n:1}),{json:true});
  await store.put('k',JSON.stringify({n:2}),{json:true});
  await store.put('k',JSON.stringify({n:3}),{json:true});
  await store.put('k',JSON.stringify({n:4}),{json:true});
  const value=async(key:string)=>{
    const raw=adapter.data.get(key);
    return raw?JSON.parse(JSON.parse(raw).value).n:undefined;
  };
  assert.equal(await value('k'),4,'current is the newest');
  assert.equal(await value('k:backup1'),3,'backup 1 is the previous');
  assert.equal(await value('k:backup2'),2,'backup 2 is the one before');
  assert.equal(adapter.data.has('k:backup3'),false,'the oldest fell off, exactly two kept');
  const record=await store.get('k',{json:true});
  assert.equal(record?.size,JSON.stringify({n:4}).length,'record keeps its size');
  assert.ok((record?.at??0)>1000,'record keeps its date');
});

test('removing a record takes its backups and preserved corrupt bytes with it',async()=>{
  const adapter=memoryAdapter();
  const store=new SaveStore(adapter,()=>7000);
  await store.put('k',JSON.stringify({n:1}),{json:true});
  await store.put('k',JSON.stringify({n:2}),{json:true});
  await store.put('k',JSON.stringify({n:3}),{json:true});
  await store.put('other',JSON.stringify({n:9}),{json:true});
  adapter.data.set('k:corrupt:5000','{quebrado');
  adapter.data.set('k:thumb:corrupt:5000','lixo');
  await store.removeMany(['k','k:thumb']);
  for(const key of ['k','k:backup1','k:backup2','k:corrupt:5000','k:thumb:corrupt:5000'])
    assert.equal(adapter.data.has(key),false,key+' deleted for good');
  assert.equal((await store.get('other',{json:true}))?.value,JSON.stringify({n:9}),
    'the neighbouring record is untouched');
  assert.equal(await store.get('k',{json:true}),undefined,'nothing resurrects on read');
});

test('only JSON that re-reads valid is ever written',async()=>{
  const store=new SaveStore(memoryAdapter());
  await store.put('k','{"ok":true}',{json:true});
  await assert.rejects(store.put('k','{broken',{json:true}),/JSON/);
  assert.equal((await store.get('k',{json:true}))?.value,'{"ok":true}',
    'the refused write pushed nothing out');
});

test('a corrupted current copy recovers from backup 1, then backup 2, keeping the broken bytes',async()=>{
  const adapter=memoryAdapter();
  const store=new SaveStore(adapter,()=>5000);
  await store.put('k',JSON.stringify({n:1}),{json:true});
  await store.put('k',JSON.stringify({n:2}),{json:true});
  await store.put('k',JSON.stringify({n:3}),{json:true});
  /* Corrupt the current record's value in place. */
  const broken=JSON.stringify({value:'{corrompido',at:9,size:11});
  adapter.data.set('k',broken);
  const recovered=await store.get('k',{json:true});
  assert.equal(JSON.parse(recovered!.value).n,2,'backup 1 came back');
  assert.equal(adapter.data.get('k:corrupt:5000'),broken,'broken bytes preserved aside');
  assert.equal(JSON.parse((await store.get('k',{json:true}))!.value).n,2,
    'the recovered copy is current again');
  /* Corrupt current and backup 1: backup 2 still saves the partida. */
  adapter.data.set('k',JSON.stringify({value:'{x',at:9,size:2}));
  adapter.data.set('k:backup1',JSON.stringify({value:'{y',at:9,size:2}));
  assert.equal(JSON.parse((await store.get('k',{json:true}))!.value).n,1,
    'backup 2 came back when backup 1 was broken too');
});

test('migration copies, verifies by re-reading, then removes — and never overwrites newer',async()=>{
  const storage=syncStorage({'freedom:studio:game:v1':'{"schemaVersion":1,"mapId":"ilha"}',
    'freedom:studio:game:v1:thumb':'data:image/webp;base64,abc'});
  const store=new SaveStore(memoryAdapter());
  const moves=[{from:'freedom:studio:game:v1',to:'freedom:studio:game:v1:island:0:auto',json:true},
    {from:'freedom:studio:game:v1:thumb',to:'freedom:studio:game:v1:island:0:auto:thumb'}];
  const done=await migrateLegacy(store,storage,moves);
  assert.deepEqual(done,['freedom:studio:game:v1','freedom:studio:game:v1:thumb']);
  assert.equal(storage.data.size,0,'legacy keys removed only after verification');
  assert.equal((await store.get(moves[0].to,{json:true}))?.value,'{"schemaVersion":1,"mapId":"ilha"}');
  assert.equal((await store.get(moves[1].to))?.value,'data:image/webp;base64,abc',
    'the thumbnail migrated beside the save');
  /* Running again copies nothing twice. */
  assert.deepEqual(await migrateLegacy(store,storage,moves),[]);
  /* A newer partida already in the store wins over a stale legacy key. */
  await store.put(moves[0].to,'{"schemaVersion":1,"mapId":"nova"}',{json:true});
  storage.setItem('freedom:studio:game:v1','{"schemaVersion":1,"mapId":"velha"}');
  await migrateLegacy(store,storage,moves);
  assert.equal((await store.get(moves[0].to,{json:true}))?.value,'{"schemaVersion":1,"mapId":"nova"}',
    'the newer partida was not overwritten');
  assert.equal(storage.getItem('freedom:studio:game:v1'),null,'stale legacy key retired');
  /* Broken legacy bytes stay where they are instead of migrating. */
  storage.setItem('freedom:studio:game:v1','{quebrado');
  const empty=new SaveStore(memoryAdapter());
  assert.deepEqual(await migrateLegacy(empty,storage,moves),[]);
  assert.equal(storage.getItem('freedom:studio:game:v1'),'{quebrado');
});

test('without IndexedDB the store falls back to localStorage and keeps saving',async()=>{
  await assert.rejects(indexedDbAdapter(undefined),/IndexedDB/);
  const storage=syncStorage();
  const store=new SaveStore(localStorageAdapter(storage));
  assert.equal(store.kind,'localstorage');
  await store.put('k','{"n":1}',{json:true});
  await store.put('k','{"n":2}',{json:true});
  assert.equal((await store.get('k',{json:true}))?.value,'{"n":2}');
  assert.ok(storage.data.has('k:backup1'),'rotation runs over plain keys too');
  /* openSaveStore in Node (no IndexedDB, no localStorage) still opens. */
  const opened=await openSaveStore(storage);
  assert.equal(opened.kind,'localstorage');
});

/* An IndexedDB that never answers: the open request just sits there,
   which used to leave Novo jogo waiting forever with no window. */
const hangingFactory=()=>{
  const request:any={result:undefined,error:null};
  return {request,factory:{open:()=>request} as unknown as IDBFactory};
};

test('an IndexedDB that never opens rejects at the deadline instead of hanging',async()=>{
  const {request,factory}=hangingFactory();
  await assert.rejects(indexedDbAdapter(factory,20),/demorou para abrir/);
  /* Answering after the deadline closes the late connection: the
     fallback already owns the saves, nothing holds the database. */
  let closed=false;
  request.result={objectStoreNames:{contains:()=>true},close:()=>{closed=true;}};
  request.onsuccess();
  assert.equal(closed,true,'late open closed itself');
});

test('a silent IndexedDB falls back to localStorage and keeps saving',async()=>{
  const {factory}=hangingFactory();
  const storage=syncStorage();
  const store=await openSaveStore(storage,{factory,timeoutMs:20});
  assert.equal(store.kind,'localstorage','deadline fell back instead of hanging');
  await store.put('k','{"n":1}',{json:true});
  await store.put('k','{"n":2}',{json:true});
  assert.equal((await store.get('k',{json:true}))?.value,'{"n":2}');
  assert.ok(storage.data.has('k:backup1'),'rotation runs on the fallback too');
});

test('an IndexedDB that answers in time is used as before, saves intact',async()=>{
  const data=new Map<string,string>();
  const db:any={objectStoreNames:{contains:()=>true},close:()=>{},
    transaction:()=>{
      const tx:any={};
      tx.objectStore=()=>({
        get:(key:string)=>{const req:any={result:undefined};
          queueMicrotask(()=>{req.result=data.get(key);req.onsuccess?.();
            queueMicrotask(()=>tx.oncomplete?.());});return req;},
        put:(value:string,key:string)=>{const req:any={result:key};
          queueMicrotask(()=>{data.set(key,value);req.onsuccess?.();
            queueMicrotask(()=>tx.oncomplete?.());});return req;},
        delete:(key:string)=>{const req:any={result:undefined};
          queueMicrotask(()=>{data.delete(key);req.onsuccess?.();
            queueMicrotask(()=>tx.oncomplete?.());});return req;}});
      return tx;
    }};
  const factory={open:()=>{const request:any={result:db,error:null};
    queueMicrotask(()=>request.onsuccess?.());return request;}} as unknown as IDBFactory;
  const store=await openSaveStore(syncStorage(),{factory,timeoutMs:1000});
  assert.equal(store.kind,'indexeddb','fast IndexedDB wins over the fallback');
  await store.put('k','{"n":1}',{json:true});
  await store.put('k','{"n":2}',{json:true});
  assert.equal((await store.get('k',{json:true}))?.value,'{"n":2}');
  assert.ok(data.has('k:backup1'),'invisible backups rotate in IndexedDB');
});
