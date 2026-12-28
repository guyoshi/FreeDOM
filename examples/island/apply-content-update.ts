/** Optional headless equivalent of the Studio update button. Preview by default, atomic write with backup. */
import {readFileSync,writeFileSync,copyFileSync,mkdirSync,renameSync,unlinkSync,constants} from 'node:fs';
import {dirname,basename,join} from 'node:path';
import {previewIslandUpdate} from './update-content.ts';
try{
  const path=process.argv[2];if(!path)throw Error('Indique o projeto .freedom.json.');
  const result=previewIslandUpdate(JSON.parse(readFileSync(path,'utf8')));
  if(!result.changed)console.log('Nenhuma atualização necessária.');
  else if(process.argv[3]!=='--write')console.log('Prévia validada: atualizações de conteúdo da ilha, incluindo arte, abrigos e comércio. Nenhum arquivo alterado.');
  else{
    const backups=join(dirname(path),'backups');mkdirSync(backups,{recursive:true});
    const stamp=new Date().toISOString().replace(/[:.]/g,'-'),backup=join(backups,basename(path)+'.antes-construcao-cozinha-'+stamp+'.json'),temp=join(backups,basename(path)+'.atualizacao-'+stamp+'.tmp');
    copyFileSync(path,backup,constants.COPYFILE_EXCL);
    try{writeFileSync(temp,JSON.stringify(result.workspace,null,2)+'\n',{flag:'wx'});renameSync(temp,path);}
    catch(error){try{unlinkSync(temp);}catch{}throw error;}
    console.log('Atualizado. Backup: '+backup);
  }
}catch(error){console.error(error instanceof Error?error.message:String(error));process.exitCode=1;}
