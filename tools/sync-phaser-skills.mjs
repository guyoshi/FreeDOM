/** Install only documentation shipped with the locked, installed Phaser. No network calls. */
import {cpSync,existsSync,lstatSync,mkdirSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const pkg=JSON.parse(readFileSync(join(root,'node_modules/phaser/package.json'),'utf8'));
const source=join(root,'node_modules/phaser/skills');
const marker='.freedom-phaser-generated';
const entries=readdirSync(source,{withFileTypes:true}).filter(e=>e.isDirectory()&&/^[a-z0-9][a-z0-9-]*$/.test(e.name)&&existsSync(join(source,e.name,'SKILL.md')));
if(!entries.some(e=>e.name==='phaser4-core'))throw Error('Missing Phaser core skill');
for(const e of entries){
 const text=readFileSync(join(source,e.name,'SKILL.md'),'utf8');
 if(!text.includes('phaser-version: "'+pkg.version+'"')&&!text.includes("phaser-version: '"+pkg.version+"'"))throw Error('Skill version mismatch: '+e.name);
}
const names=new Set(entries.map(e=>e.name));
for(const relative of ['.agents/skills','.claude/skills']){
 const target=resolve(root,relative);mkdirSync(target,{recursive:true});
 // Never replace a manually installed or author-created skill.
 for(const e of entries){
  const dest=join(target,e.name);
  if(existsSync(dest)&&(!lstatSync(dest).isDirectory()||!existsSync(join(dest,marker))))throw Error('Skill conflict; move existing manual skill first: '+dest);
 }
 for(const e of readdirSync(target,{withFileTypes:true})){
  if(e.isDirectory()&&!names.has(e.name)&&existsSync(join(target,e.name,marker)))rmSync(join(target,e.name),{recursive:true});
 }
 for(const e of entries){
  const dest=join(target,e.name);if(existsSync(dest))rmSync(dest,{recursive:true});
  cpSync(join(source,e.name),dest,{recursive:true});writeFileSync(join(dest,marker),pkg.version+'\n');
 }
}
const local=join(root,'.local');mkdirSync(local,{recursive:true});
writeFileSync(join(local,'phaser-skills.json'),JSON.stringify({version:pkg.version,skills:[...names].sort()},null,2)+'\n');
console.log('Phaser '+pkg.version+': '+entries.length+' official skills synchronized for Codex and Claude.');
