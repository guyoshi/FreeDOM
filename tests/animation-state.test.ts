/** D2 — clipes por estado e transições: o personagem anda e para sem trocar de quadro no pulo,
 *  e o criador ajusta quadros e entrada de cada estado no Studio e na linha de comando. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {clipFor,fromStudio,poseFrames,poseOf,restFrame,slice} from '../packages/core/characters.ts';
import {editCharacters} from '../packages/core/character-editor.ts';
import {run} from '../tools/characters.ts';

const project=JSON.parse(readFileSync(new URL('../examples/demo/project.json',import.meta.url),'utf8'));
const png='data:image/png;base64,AAAA';
const sheet=(layout:'rpgmaker'|'grid4',width:number,height:128|64)=>slice(layout,png,width,height);
const alone=(id='heroi')=>editCharacters(project,[
  {type:'character.put',character:{id,name:'Herói',speed:3}},
  {type:'character.sheet',id,image:png,width:96,height:128,layout:'rpgmaker'}
]);
type Sprite=import('../packages/core/characters.ts').Sprite;
const spriteOf=(p:unknown,id='heroi')=>(p as {characters:{id:string;sprite:Sprite}[]}).characters.find(c=>c.id===id)!.sprite;
const tempProject=()=>{
  const path=join(mkdtempSync(join(tmpdir(),'freedom-anim-')),'projeto.json');
  writeFileSync(path,JSON.stringify(alone(),null,2)+'\n','utf8');
  return path;
};
const read=(path:string)=>JSON.parse(readFileSync(path,'utf8'));
type Saved={characters:{id:string;sprite:Sprite}[]};
/** O sprite do modelo como ficou no arquivo. */
const saved=(path:string)=>((read(path) as Saved).characters.find(c=>c.id==='heroi')!).sprite;

test('o quadro de descanso é o que o ciclo repete; andar começa e descansa nele',()=>{
  const rpg=sheet('rpgmaker',96,128);
  const walk=rpg.animations.find(a=>a.id==='walk-down')!;
  assert.deepEqual(walk.frames,[0,1,2,1]);
  assert.equal(restFrame(walk),1);
  const pose=poseOf(rpg,'walk','down')!;
  assert.equal(pose.start,1,'a caminhada começa de pé, não no meio do passo');
  assert.deepEqual(poseFrames(pose),[1,2,1,0],'o ciclo gira para começar no descanso');
  assert.equal(poseOf(rpg,'idle','down')!.clip.frames[0],restFrame(walk),'parado mostra o mesmo quadro em que a caminhada descansa');
  const grid=sheet('grid4',64,64);
  const gridWalk=grid.animations.find(a=>a.id==='walk-down')!;
  assert.equal(restFrame(gridWalk),gridWalk.frames[0],'quadros todos diferentes: o primeiro é a pose parada');
  assert.equal(poseOf(grid,'walk','down')!.start,0);
});

test('o export do Estúdio de sprites pára de pé, não com o pé no ar',()=>{
  const studio={manifest:{anchor:{x:.5,y:1},frames:[0,1,2,3].map(i=>({atlasRect:{x:i*8,y:0,w:8,h:8}}))},
    animations:[{id:'walk-down',frames:[0,1,2,1],fps:6}]};
  assert.deepEqual(fromStudio(studio,png,32,8).animations.find(a=>a.id==='idle-down')!.frames,[1]);
  const bare=sheet('rpgmaker',96,128);
  bare.animations=bare.animations.filter(a=>!a.id.startsWith('idle-'));
  assert.deepEqual(clipFor(bare,'idle','down')!.clip.frames,[1],'sem clipe parado, fica no quadro de descanso');
});

test('entrada de cada estado é configurável e volta ao padrão',()=>{
  const base=alone();
  const first=editCharacters(base,[{type:'character.entry',id:'heroi',motion:'walk',mode:'first'}]);
  assert.equal(spriteOf(first).entry!.walk,'first');
  assert.equal(poseOf(spriteOf(first),'walk','down')!.start,0,'começando do primeiro quadro');
  const back=editCharacters(first,[{type:'character.entry',id:'heroi',motion:'walk',mode:null}]);
  assert.equal(spriteOf(back).entry,undefined,'sem regra escrita, vale o padrão');
  assert.equal(poseOf(spriteOf(back),'walk','down')!.start,1);
  assert.throws(()=>editCharacters(base,[{type:'character.entry',id:'heroi',motion:'dancando' as never,mode:'rest'}]));
});

test('clipes por estado: trabalhando ganha o próprio clipe e volta à queda quando sai',()=>{
  const base=alone();
  assert.throws(()=>editCharacters(base,[{type:'character.clip',id:'heroi',clip:{id:'work-down',frames:[99],fps:5}}]),/Quadro inexistente/);
  const working=editCharacters(base,[{type:'character.clip',id:'heroi',clip:{id:'work-down',frames:[3,4,3,4],fps:5}}]);
  const pose=poseOf(spriteOf(working),'work','up')!;
  assert.equal(pose.clip.id,'work-down','pediu cima, cai para o clipe de baixo');
  assert.equal(pose.start,0,'trabalhando começa do primeiro quadro');
  const off=editCharacters(working,[{type:'character.clip.remove',id:'heroi',clipId:'work-down'}]);
  assert.equal(clipFor(spriteOf(off),'work','down')!.clip.id,'idle-down','sem clipe próprio, cai para parado');
});

test('CLI: ver, ensaiar e gravar estado e entrada',()=>{
  const path=tempProject();
  const shown=run([path,'show','heroi']);
  assert.equal(shown.exit,0);
  assert.match(shown.text,/Andando \(walk\)/);assert.match(shown.text,/começa em 1/);
  const dry=run([path,'clip','heroi','Trabalhando','baixo','3, 4','--fps','6']);
  assert.equal(dry.exit,0);assert.match(dry.text,/ENSAIO/);
  assert.equal(saved(path).animations.some(a=>a.id==='work-down'),false,'ensaio não grava nada');
  assert.equal(run([path,'clip','heroi','trabalhando','baixo','3,4','--fps','6','--write']).exit,0);
  const clip=saved(path).animations.find(a=>a.id==='work-down')!;
  assert.deepEqual(clip.frames,[3,4]);assert.equal(clip.fps,6);
  assert.equal(run([path,'entry','heroi','andando','primeiro','--write']).exit,0);
  assert.equal(saved(path).entry!.walk,'first');
  assert.equal(run([path,'entry','heroi','andando','padrao','--write']).exit,0);
  assert.equal(saved(path).entry,undefined,'padrao apaga a regra escrita');
  assert.equal(run([path,'clip','heroi','trabalhando','todas','null','--write']).exit,0);
  assert.equal(saved(path).animations.some(a=>a.id.startsWith('work-')),false);
});

test('CLI: uso errado, estado desconhecido e quadro fora da folha',()=>{
  const path=tempProject();
  assert.equal(run([]).exit,2);
  assert.equal(run([path,'clip','heroi','dancando','baixo','0,1','--write']).exit,2);
  assert.equal(run([path,'clip','heroi','andando','lado','0,1','--write']).exit,2);
  assert.equal(run([path,'clip','heroi','andando','baixo','99','--write']).exit,3);
  assert.equal(run([path,'clip','ninguem','andando','baixo','0,1','--write']).exit,3);
  assert.equal(run([path,'entry','heroi','andando','talvez','--write']).exit,2);
  assert.equal(run(['nao-existe.json','show','heroi']).exit,3);
});
