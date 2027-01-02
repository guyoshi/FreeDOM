/** D3 — cutscene com linha do tempo: marcas (fala, câmera, espera, efeito) viram passos de evento,
 *  rodam no mesmo executor do jogo e são puláveis; a CLI monta e confere. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {copyFileSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {EventRunner} from '../packages/core/events.ts';
import type {EventPort} from '../packages/core/events.ts';
import {addCue,cueStep,moveCue,newCutscene,removeCue,setSkippable,timelineOf} from '../packages/core/cutscene.ts';
import type {Cue} from '../packages/core/cutscene.ts';
import {run} from '../tools/cutscene.ts';

const demo='examples/demo/demo.freedom.json';
const copy=()=>{const dir=mkdtempSync(join(tmpdir(),'freedom-cine-'));const ws=join(dir,'jogo.freedom.json');copyFileSync(demo,ws);return ws;};
const read=(ws:string)=>JSON.parse(readFileSync(ws,'utf8'));

/** A cutscene do teste: fala, câmera, espera e tremor, nesta ordem. */
const cena=()=>{
  const recipe=newCutscene('cena');
  addCue(recipe,{kind:'fala',speaker:'Ana',text:'Olha o mar!'});
  addCue(recipe,{kind:'camara',entityId:'jogador',zoom:1.5,durationMs:800});
  addCue(recipe,{kind:'espera',durationMs:1500});
  addCue(recipe,{kind:'efeito',effect:'shake',durationMs:400,intensity:.02});
  return recipe;
};

test('cada marca vira o passo de evento certo e a linha do tempo sabe ler de volta',()=>{
  const recipe=cena(),t=timelineOf(recipe);
  assert.equal(recipe.skippable,true);
  assert.deepEqual(recipe.steps.map(s=>s.action),['cutscene.set','dialogue.show','camera.focus','wait','camera.shake']);
  assert.deepEqual(recipe.steps[4],{action:'camera.shake',durationMs:400,intensity:.02});
  assert.equal(t.rows.length,4);
  assert.equal(t.others,1,'as barras de cinema ficam fora da linha do tempo');
  assert.ok(Math.abs(t.seconds-2.7)<1e-9,`a espera, a câmera e o tremor somam 2,7 s (deu ${t.seconds})`);
  assert.equal(t.rows[0].text,'Fala de Ana: “Olha o mar!”');
  assert.equal(t.rows[1].text,'Câmera em jogador, zoom 1,5×, 0,8 s');
  assert.equal(t.rows[2].text,'Espera de 1,5 s');
  assert.equal(t.rows[3].text,'Efeito: tremor 0,4 s, força 0,02');
  assert.deepEqual(cueStep({kind:'efeito',effect:'fade-out',durationMs:500}),{action:'transition.fade',direction:'out',durationMs:500,color:'#000000'});
  assert.equal(t.rows[0].cue.kind,'fala');
});

test('marcas entram em posição, trocam de lugar e saem dizendo o que saiu',()=>{
  const recipe=cena();
  moveCue(recipe,0,2);
  assert.deepEqual(timelineOf(recipe).rows.map(r=>r.cue.kind),['camara','espera','fala','efeito']);
  const gone=removeCue(recipe,1) as Cue;
  assert.equal(gone.kind,'espera');
  assert.deepEqual(timelineOf(recipe).rows.map(r=>r.cue.kind),['camara','fala','efeito']);
  addCue(recipe,{kind:'efeito',effect:'flash',durationMs:200},0);
  assert.deepEqual(timelineOf(recipe).rows.map(r=>(r.cue as {effect?:string}).effect??r.cue.kind),['flash','camara','fala','shake']);
  assert.throws(()=>removeCue(recipe,9),/fora da linha do tempo/);
  assert.throws(()=>addCue(recipe,{kind:'fala',speaker:'Ana'}),/Invalid|text|Required/i,'fala sem texto é recusada');
  setSkippable(recipe,false);
  assert.equal(recipe.skippable,undefined,'desligar tira a marca de pulável');
});

/** Porta de cena que só anota o que o evento pediu ao palco. */
const stage=(calls:string[]):EventPort=>({
  setCutscene:async on=>{calls.push('cinema:'+(on?'on':'off'));},
  showDialogue:async(speaker,text)=>{calls.push(`fala:${speaker}:${text}`);},
  focusCamera:async(entityId,zoom,ms)=>{calls.push(`camara:${entityId}:${zoom}:${ms}`);},
  resetCamera:async()=>{},
  wait:async ms=>{calls.push(`espera:${ms}`);},
  shakeCamera:async(ms,intensity)=>{calls.push(`tremor:${ms}:${intensity}`);},
  flashCamera:async(ms,color)=>{calls.push(`clarao:${ms}:${color}`);},
  fadeCamera:async(direction,ms)=>{calls.push(`fade:${direction}:${ms}`);},
  finish:outcome=>{calls.push('fim:'+outcome);}
});

test('a cutscene roda no executor do jogo na ordem e o jogador pode pular',async()=>{
  const recipe=cena(),calls:string[]=[];
  const runner=new EventRunner();
  await runner.run(recipe,stage(calls),['jogador'],[]);
  assert.deepEqual(calls,['cinema:on','fala:Ana:Olha o mar!','camara:jogador:1.5:800','espera:1500','tremor:400:0.02','fim:completed']);
  // Pular no meio da espera: o evento termina como pulado e o palco recebe o aviso para limpar a tela.
  const skipCalls:string[]=[];let entered!:()=>void;
  const started=new Promise<void>(resolve=>{entered=resolve;});
  const p=stage(skipCalls);
  p.wait=async(ms,signal)=>{skipCalls.push(`espera:${ms}`);entered();
    await new Promise<void>((_ok,reject)=>{signal!.addEventListener('abort',()=>reject(signal!.reason),{once:true});});};
  const running=new EventRunner();
  const pending=running.run(recipe,p,['jogador'],[]);
  await started;
  assert.equal(running.canSkip,true,'cutscene pulável oferece o Pular');
  assert.equal(running.skip(),true);
  await pending;
  assert.deepEqual(skipCalls,['cinema:on','fala:Ana:Olha o mar!','camara:jogador:1.5:800','espera:1500','fim:skipped']);
  assert.equal(running.active,false);
  // Sem a marca de pulável, não há Pular durante a espera.
  const plain=structuredClone(recipe);setSkippable(plain,false);
  let offered:boolean|undefined;
  const p2=stage([]),quiet=new EventRunner();
  p2.wait=async()=>{offered=quiet.canSkip;};
  await quiet.run(plain,p2,['jogador'],[]);
  assert.equal(offered,false,'cutscene não pulável não oferece Pular');
});

test('CLI: cria a cutscene, monta as quatro marcas, confere e grava só pedindo',()=>{
  const ws=copy();
  assert.equal(run([ws,'new','cena','--apply']).exit,0);
  const made=read(ws).recipes[0];
  assert.equal(made.id,'cena');assert.equal(made.skippable,true);
  assert.deepEqual(made.steps,[{action:'cutscene.set',enabled:true}],'barras de cinema ligadas');
  const dry=run([ws,'add','cena','fala','Ana','Olá, ilha!']);
  assert.equal(dry.exit,0);assert.match(dry.text,/ENSAIO/);
  assert.equal(read(ws).recipes[0].steps.length,1,'ensaio não grava');
  assert.equal(run([ws,'add','cena','fala','Ana','Olá, ilha!','--apply']).exit,0);
  assert.equal(run([ws,'add','cena','camara','vizinho','--zoom','2','--ms','500','--apply']).exit,0);
  assert.equal(run([ws,'add','cena','espera','1.5','--apply']).exit,0);
  assert.equal(run([ws,'add','cena','efeito','flash','--ms','300','--cor','#ffcc00','--apply']).exit,0);
  const shown=run([ws,'show','cena']);
  assert.equal(shown.exit,0);
  assert.match(shown.text,/4 marca\(s\), ≈ 2,3 s, pulável/);
  assert.match(shown.text,/0\. \[Fala\] Fala de Ana: “Olá, ilha!”/);
  assert.match(shown.text,/1\. \[Câmera\] Câmera em vizinho, zoom 2×, 0,5 s/);
  assert.match(shown.text,/2\. \[Espera\] Espera de 1,5 s/);
  assert.match(shown.text,/3\. \[Efeito\] Efeito: clarão 0,3 s/);
  assert.match(run([ws,'list']).text,/cena: 4 marca\(s\)/);
  assert.equal(run([ws,'move','cena','0','3','--apply']).exit,0);
  assert.match(run([ws,'show','cena']).text,/0\. \[Câmera\]/,'a fala foi para o fim');
  assert.equal(run([ws,'remove','cena','1','--apply']).exit,0);
  assert.equal(run([ws,'show','cena']).text.match(/marca\(s\)/g)?.length,1);
  assert.match(run([ws,'show','cena']).text,/3 marca\(s\)/);
  assert.equal(run([ws,'skippable','cena','off','--apply']).exit,0);
  assert.equal(read(ws).recipes[0].skippable,undefined);
  assert.equal(run([ws,'check']).exit,1,'tem marcas e não é pulável');
  assert.equal(run([ws,'skippable','cena','on','--apply']).exit,0);
  assert.equal(run([ws,'check']).exit,0);
  const json=JSON.parse(run([ws,'show','cena','--json']).text);
  assert.equal(json.rows.length,3);assert.equal(json.skippable,true);
});

test('CLI: uso errado, tipo desconhecido e entidade que não existe',()=>{
  const ws=copy();
  assert.equal(run([ws,'new','cena','--apply']).exit,0);
  assert.equal(run([]).exit,2);
  assert.equal(run([ws,'add','cena','dancar']).exit,2,'tipo de marca desconhecido');
  assert.equal(run([ws,'add','cena','fala','Ana']).exit,2,'fala sem texto');
  assert.equal(run([ws,'add','cena','espera']).exit,2,'espera sem segundos');
  assert.equal(run([ws,'add','nao-existe','espera','1']).exit,3);
  assert.equal(run([ws,'add','cena','camara','fantasma','--apply']).exit,3,'entidade que não existe não passa no validador');
  assert.equal(run([ws,'add','cena','camara','vizinho','--zoom','9','--apply']).exit,3,'zoom fora do limite');
  assert.equal(run([ws,'add','cena','efeito','explodir','--apply']).exit,2);
  assert.equal(run([ws,'show','nao-existe']).exit,3);
  assert.equal(run([ws,'skippable','cena','talvez']).exit,2);
  assert.equal(run([ws,'new','cena','--apply']).exit,3,'id repetido');
});
