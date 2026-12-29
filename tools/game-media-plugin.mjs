/** /media/<game>/<path>: the file in Projects/<game>/media/, or else the engine's public/ file.
 *  The request is only renamed, so Vite serves it (with ranges and content types). A build copies them. */
import {cp,readdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

export function mediaTarget(url,root){
  const [path,query]=url.split('?'),[,id,...rest]=path.split('/');
  if(!/^[\w-]+$/.test(id??'')||!rest.length||rest.some(part=>!/^[\w-][\w.-]*$/.test(part)))return null;
  const own=['Projects',id,'media',...rest],target=existsSync(join(root,...own))?own:rest;
  return '/'+target.join('/')+(query?'?'+query:'');
}
export function gameMediaPlugin(root=fileURLToPath(new URL('../',import.meta.url))){
  let outDir='dist';
  return {
    name:'freedom-game-media',
    configResolved(config){outDir=config.build.outDir;},
    configureServer(server){
      server.middlewares.use((req,_res,next)=>{
        if(req.url?.startsWith('/media/'))req.url=mediaTarget(req.url.slice('/media'.length),root)??req.url;
        next();
      });
    },
    async closeBundle(){
      const projects=join(root,'Projects');
      for(const id of existsSync(projects)?await readdir(projects):[]){
        const own=join(projects,id,'media');
        if(existsSync(own))await cp(own,join(root,outDir,'media',id),{recursive:true});
      }
    }
  };
}
