/** Peso do pacote: quanto o jogador baixa, bruto e comprimido (gzip), por pedaço.
 *
 *  Uso: `npm run build` e depois `npm run peso`. Lê `dist/assets`.
 *  O jogador (play.html) baixa: play + motor (sim-view) + renderizador + zod + o CSS do jogo.
 *  O Estúdio (`main-*`) não entra nessa conta: é a tela de edição, não o jogo. */
import {readdirSync,statSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';

const dir='dist/assets';
if(!existsSync(dir)){
  console.error('Sem dist/assets: rode `npm run build` antes do peso.');
  process.exit(2);
}
const kb=(n:number)=>(n/1024).toFixed(0).padStart(7)+' KB';
type Row={name:string;raw:number;gz:number};
const rows:Row[]=readdirSync(dir).filter(f=>/\.(js|css)$/.test(f)).map(name=>{
  const data=readFileSync(join(dir,name));
  return {name,raw:statSync(join(dir,name)).size,gz:gzipSync(data).length};
}).sort((a,b)=>b.raw-a.raw);
/** Pedaços que o jogador realmente baixa (docs/PERFORMANCE.md). */
const playerPart=(name:string)=>name.startsWith('play-')||name.startsWith('sim-view-')||name.startsWith('renderizador-')||name.startsWith('zod-');
const player=rows.filter(r=>playerPart(r.name));
const studio=rows.filter(r=>r.name.startsWith('main-'));
const sum=(list:Row[],key:'raw'|'gz')=>list.reduce((total,r)=>total+r[key],0);
console.log('Pedaço do jogador (play.html):');
for(const r of player)console.log('  '+kb(r.raw)+'  gzip '+kb(r.gz)+'  '+r.name);
console.log('  '+kb(sum(player,'raw'))+'  gzip '+kb(sum(player,'gz'))+'  TOTAL do jogador');
console.log('Estúdio (não baixa no jogo):');
for(const r of studio)console.log('  '+kb(r.raw)+'  gzip '+kb(r.gz)+'  '+r.name);
const renderer=player.find(r=>r.name.startsWith('renderizador-'));
if(renderer)console.log(`Renderizador: ${Math.round(renderer.raw/sum(player,'raw')*100)}% do bruto, ${Math.round(renderer.gz/sum(player,'gz')*100)}% do comprimido.`);
