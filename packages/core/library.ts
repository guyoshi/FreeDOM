/** Layout of a project's permanent asset library. Files live on disk; this is the portable listing. */
export type LibraryKind='audio'|'materials';
export type AudioEntry={id:string;file:string};
export type MaterialEntry={id:string;diffuse:string;normal?:string};
export type LibraryListing={audio:AudioEntry[];materials:MaterialEntry[]};
const projectId=/^[a-z][a-z0-9_-]{0,99}$/;
const names={audio:/^[a-z][a-z0-9_-]{0,99}\.(ogg|mp3|wav|m4a)$/,materials:/^[a-z][a-z0-9_-]{0,99}(\.normal)?\.(png|webp)$/};
export const validProjectId=(v:string)=>projectId.test(v);
export const validAssetName=(kind:string,name:string):kind is LibraryKind=>(kind==='audio'||kind==='materials')&&names[kind].test(name);
/** Groups file names into cues and diffuse/normal pairs; anything unexpected is ignored. */
export function listing(audio:readonly string[],materials:readonly string[]):LibraryListing{
 const cues=new Map<string,AudioEntry>();
 for(const file of [...audio].sort())if(names.audio.test(file)){const id=file.slice(0,file.lastIndexOf('.'));if(!cues.has(id))cues.set(id,{id,file});}
 const valid=[...materials].sort().filter(f=>names.materials.test(f));
 const normals=new Map(valid.filter(f=>f.includes('.normal.')).map(f=>[f.split('.')[0],f]));
 return {audio:[...cues.values()],materials:valid.filter(f=>!f.includes('.normal.')).map(f=>{const id=f.split('.')[0],normal=normals.get(id);return {id,diffuse:f,...(normal?{normal}:{})};})};
}
