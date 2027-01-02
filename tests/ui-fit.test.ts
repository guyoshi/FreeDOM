/** D4 — interface que se ajusta à tela: a mesma tela do jogo em 1280×720, 1920×1080 e 2560×1440,
 *  sem corte, sobra ou sobreposição; a tela cresce junto com a janela pela conta `uiScale`. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {copyFileSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {defaultUi} from '../packages/core/ui.ts';
import type {Screen,Widget} from '../packages/core/ui.ts';
import {fitLines,fitScreen,fitUi,fitsAll,viewports} from '../packages/core/ui-fit.ts';
import {uiScale} from '../packages/core/display.ts';
import {run} from '../tools/ui-fit.ts';

const demo='examples/demo/demo.freedom.json';
const copy=()=>{const dir=mkdtempSync(join(tmpdir(),'freedom-fit-'));const ws=join(dir,'jogo.freedom.json');copyFileSync(demo,ws);return ws;};
const button=(i:number):Widget=>({id:'b'+i,type:'button',label:'Botão '+i,action:{kind:'resume'}});
const group=(anchor:string,count:number,prefix:string)=>({id:'g-'+prefix,anchor:anchor as 'top-left',direction:'column' as const,panel:true,animation:{name:'none' as const,durationMs:0,delayMs:0},widgets:Array.from({length:count},(_,i)=>button(i))});
const screenOf=(...groups:ReturnType<typeof group>[]):Screen=>({id:'teste',name:'Teste',kind:'menu',groups});

test('a tela do jogo cresce junto com a janela: 0,67 em 1280, 1 em 1920 e 1,33 em 2560',()=>{
  assert.ok(Math.abs(uiScale(1920)-1)<1e-9);
  assert.ok(Math.abs(uiScale(1280)-1280/1920)<1e-9);
  assert.ok(Math.abs(uiScale(2560)-2560/1920)<1e-9);
  assert.equal(uiScale(320),0.6,'janela muito estreita não encolhe abaixo de 0,6');
  const fits=fitUi(defaultUi());
  assert.equal(fits.length,defaultUi().screens.length*viewports.length);
  assert.ok(fitsAll(fits),fitLines(fits).join(' | '));
  assert.deepEqual(fits.map(f=>f.viewport).filter((v,i,a)=>a.indexOf(v)===i),['1280x720','1920x1080','2560x1440']);
  const hud=fits.find(f=>f.screen==='hud'&&f.viewport==='2560x1440')!;
  assert.ok(Math.abs(hud.zoom-2560/1920)<1e-9);
  assert.ok(hud.boxes.every(b=>b.x>=0&&b.y>=0&&b.width>0&&b.height>0),'caixas medidas');
});

test('a tela que não cabe é acusada: sobra, corte e sobreposição',()=>{
  const tall=group('center',40,'alto');
  const over=fitScreen(screenOf(tall),viewports[0]);
  assert.ok(over.problems.some(p=>p.kind==='sobra'&&p.group==='g-alto'),fitLines([over]).join(''));
  assert.match(over.problems[0]!.text,/não cabe em 1280×720/);
  // O grupo do meio é empurrado por cima do de cima quando os dois lados comem a altura toda.
  const squeezed=fitScreen(screenOf(group('top-left',8,'cima'),group('left',8,'meio'),group('bottom-left',8,'baixo')),viewports[0]);
  assert.ok(squeezed.problems.some(p=>p.kind==='sobreposição'),fitLines([squeezed]).join(''));
  // Como a tela cresce junto com a janela, a proporção é a mesma nos três tamanhos: o que não cabe
  // em 1280 também não cabe em 1920 e em 2560, e as caixas apenas dobram de tamanho.
  const squeezed3=viewports.map(v=>fitScreen(screenOf(group('top-left',8,'cima'),group('left',8,'meio'),group('bottom-left',8,'baixo')),v));
  assert.deepEqual(squeezed3.map(f=>f.problems.length),[squeezed.problems.length,squeezed.problems.length,squeezed.problems.length]);
  const small=fitScreen(screenOf(group('top-left',1,'um')),viewports[0]),big=fitScreen(screenOf(group('top-left',1,'um')),viewports[2]);
  assert.ok(Math.abs(big.boxes[0]!.width/small.boxes[0]!.width-2560/1280)<1e-9,'em 2560 a caixa tem o dobro do tamanho de 1280');
});

test('a tela do jogo segue o tamanho da janela e o texto quebra na largura medida',()=>{
  const css=readFileSync(new URL('../packages/runtime-phaser/ui.css',import.meta.url),'utf8');
  const ts=readFileSync(new URL('../packages/runtime-phaser/ui.ts',import.meta.url),'utf8');
  assert.match(css,/\.ui-screen\{[^}]*zoom:var\(--ui-zoom,1\)/,'a tela inteira cresce junto com a janela');
  assert.match(css,/\.ui-text\{max-width:340px\}/,'o texto quebra na mesma largura que a conta usa');
  assert.match(ts,/zoomRoot\.style\.setProperty\('--ui-zoom',String\(uiScale\(window\.innerWidth\)\)\)/);
  assert.match(ts,/window\.addEventListener\('resize',apply\)/,'acompanha quando a janela muda de tamanho');
  assert.match(ts,/typeof document==='undefined'/,'não quebra fora do navegador');
  assert.doesNotMatch(css,/dialog\.ui-message\{[^}]*--ui-zoom/,'a caixa de fala continua com a letra de 24px');
});

test('CLI: diz que cabe no projeto de exemplo e acusa a tela que não cabe',()=>{
  const okRun=run([demo]);
  assert.equal(okRun.exit,0);
  assert.match(okRun.text,/^Tudo cabe\. 2 tela\(s\) × 3 tamanho\(s\)/);
  assert.match(okRun.text,/Tela hud em 2560×1440: cabe/);
  const json=JSON.parse(run([demo,'--json']).text);
  assert.equal(json.ok,true);assert.equal(json.fits.length,6);
  assert.deepEqual(json.viewports,['1280x720','1920x1080','2560x1440']);
  assert.equal(run([demo,'--bars','oito']).exit,2);
  assert.equal(run([]).exit,2);
  // Um projeto com uma tela de 40 botões não cabe em 720 de altura.
  const ws=copy(),doc=JSON.parse(readFileSync(ws,'utf8'));
  doc.project.ui={...defaultUi(),screens:[...defaultUi().screens,screenOf(group('center',40,'alto'))]};
  writeFileSync(ws,JSON.stringify(doc,null,2),'utf8');
  const bad=run([ws]);
  assert.equal(bad.exit,1);
  assert.match(bad.text,/^Algo não cabe/);
  assert.match(bad.text,/g-alto \(center\) precisa de/);
  assert.equal(run([join(tmpdir(),'nao-existe-xyz.freedom.json')]).exit,3);
});
