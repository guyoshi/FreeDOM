/* Temporário: mostra o bloco guide do progression.json como está no arquivo. */
import {readFileSync,writeFileSync} from 'node:fs';
const t=readFileSync('C:/sites/FreeDOM/Projects/island-demo/media/progression.json','utf8');
const i=t.indexOf('"guide"');
writeFileSync('C:/sites/FreeDOM/saida/guia-bruto.txt',t.slice(i,i+1200),'utf8');
console.log('guide em',i,'de',t.length);
