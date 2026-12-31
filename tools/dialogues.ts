// Usage:
//   node tools/dialogues.ts check <project.json> [catalog.json] [--write report.md] [--strict]
//   node tools/dialogues.ts keys  <project.json> <out.json>          (base texts by stable key)
//   node tools/dialogues.ts diff  <base.json> <other.json>           (another language against the base)
// Without a catalog path, docs/dialogos/catalogo.json beside the project is used.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {PROGRESSION_PATH,progressionProfileSchema} from '../packages/core/progression-profile.ts';
import {VISITOR_DIALOGUE_PATH,visitorDialoguesSchema} from '../packages/core/visit.ts';
import {checkDialogueCatalog,renderDialogueReport,dialogueKeys,compareTexts} from '../packages/core/dialogue-catalog.ts';
try{
  const [command,path,extra,...rest]=process.argv.slice(2);
  // A flag right after the project is a flag, not the catalog path.
  const flags=extra&&extra.startsWith('--')?[extra,...rest]:rest;
  const read=(file:string)=>JSON.parse(readFileSync(file,'utf8'));
  const world=(file:string)=>{const doc=read(file),pack=resolve(dirname(file),'media',VISITOR_DIALOGUE_PATH);if(existsSync(pack))doc.visitorDialogues=visitorDialoguesSchema.parse(read(pack));const progression=resolve(dirname(file),'media',PROGRESSION_PATH);if(existsSync(progression))doc.discoveryDialogues=progressionProfileSchema.parse(read(progression)).guide;return doc;};
  if(command==='keys'){
    if(!path||!extra)throw Error('Usage: dialogues keys project.json out.json');
    const keys=dialogueKeys(world(path));
    writeFileSync(extra,JSON.stringify(keys,null,1)+'\n');
    console.log(JSON.stringify({ok:true,keys:Object.keys(keys).length,written:extra}));
  }else if(command==='diff'){
    if(!path||!extra)throw Error('Usage: dialogues diff base.json other.json');
    const diff=compareTexts(read(path),read(extra));
    console.log(JSON.stringify({ok:!diff.missing.length&&!diff.extra.length&&!diff.placeholders.length,...diff}));
    if(diff.missing.length||diff.extra.length||diff.placeholders.length)process.exitCode=1;
  }else if(command==='check'){
    if(!path)throw Error('Usage: dialogues check project.json [catalog.json] [--write report.md] [--strict]');
    const catalogPath=extra&&!extra.startsWith('--')?extra:resolve(dirname(path),'docs/dialogos/catalogo.json');
    if(!existsSync(catalogPath))throw Error('Missing dialogue catalog: '+catalogPath);
    const coverage=checkDialogueCatalog(world(path),read(catalogPath));
    const at=flags.indexOf('--write');
    if(at>=0){const out=flags[at+1];if(!out)throw Error('--write needs a file');writeFileSync(out,renderDialogueReport(coverage));}
    const byKind:Record<string,number>={};
    for(const p of coverage.problems)byKind[p.kind]=(byKind[p.kind]??0)+1;
    console.log(JSON.stringify({ok:coverage.ok,residents:coverage.residents.length,totals:coverage.totals,problems:byKind,
      gaps:coverage.rows.filter(r=>r.gaps.length).map(r=>({id:r.id,gaps:r.gaps}))}));
    if(coverage.ok===false&&flags.includes('--strict'))process.exitCode=1;
  }else throw Error('Usage: dialogues check|keys|diff ...');
}catch(e){const message=String(e);console.error(JSON.stringify({ok:false,error:message.length>900?message.slice(0,900)+' …':message}));process.exitCode=1;}
