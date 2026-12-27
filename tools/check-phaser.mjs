import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const pkg=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
const installed=pkg.dependencies.phaser;
const npm=process.platform==='win32'?'npm.cmd':'npm';
const result=spawnSync(npm,['view','phaser','dist-tags.latest','--json'],{encoding:'utf8',shell:process.platform==='win32',timeout:30000});
if(result.status!==0){console.error(result.stderr||result.error?.message||'Cannot reach npm');process.exit(1);}
const latest=JSON.parse(result.stdout);
console.log(JSON.stringify({pinned:installed,latest,updateAvailable:installed!==latest,releaseNotes:'https://github.com/phaserjs/phaser/releases',policy:'Review release notes, update on branch, read bundled skills, build and run tests before merge. No automatic production upgrade.'},null,2));
