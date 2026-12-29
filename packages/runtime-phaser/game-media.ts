/** Art and sounds that belong to one game live with it, in Projects/<id>/media/ — never in the engine.
 *  The Vite plugin (tools/game-media-plugin.mjs) serves them at /media/<id>/…; a file the game does not
 *  have is looked for in the engine's public/ folder. */
let game='';
const watchers:(()=>void)[]=[];
/** Caches of loaded art register here: they start over when another game is opened. */
export const onMediaGame=(changed:()=>void)=>{watchers.push(changed);};
export function setMediaGame(id:string){const next=/^[\w-]+$/.test(id)?id:'';if(next===game)return;game=next;for(const changed of watchers)changed();}
export const mediaGame=()=>game;
export const mediaUrl=(path:string)=>game?'/media/'+game+'/'+path:'/'+path;
