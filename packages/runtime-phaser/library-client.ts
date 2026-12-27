/** Talks to the local library endpoint of the dev/preview server. Static builds have none. */
import type {LibraryKind,LibraryListing} from '../core/library.ts';
const base=(project:string)=>'/__freedom/library/'+encodeURIComponent(project);
export const assetUrl=(project:string,kind:LibraryKind,file:string)=>base(project)+'/'+kind+'/'+file;
export async function listLibrary(project:string):Promise<LibraryListing|null>{
 try{const r=await fetch(base(project));return r.ok&&r.headers.get('content-type')?.includes('json')?await r.json() as LibraryListing:null;}catch{return null;}
}
/** Never overwrites unless the caller has confirmed with the author. */
export async function saveAsset(project:string,kind:LibraryKind,file:string,data:Blob,replace=false){
 const r=await fetch(assetUrl(project,kind,file)+(replace?'?replace=1':''),{method:'PUT',headers:{'x-freedom':'1','content-type':'application/octet-stream'},body:data});
 if(r.status===409)return 'exists' as const;
 if(!r.ok)throw Error('Não foi possível guardar na biblioteca (use o servidor local, start.bat).');
 return 'saved' as const;
}
