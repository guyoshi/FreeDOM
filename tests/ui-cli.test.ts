/** CLI das telas: ensaio por padrão, diff compacto, tudo ou nada, gravação só depois de validar
 *  e backup para desfazer. A mesma função `editUi` que o Studio usa — nenhuma regra paralela. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {copyFileSync,existsSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {defaultUi} from '../packages/core/ui.ts';
import type {Group} from '../packages/core/ui.ts';
import {run} from '../tools/ui.ts';

const demo='examples/demo/demo.freedom.json';
const copy=()=>{const dir=mkdtempSync(join(tmpdir(),'freedom-ui-'));const ws=join(dir,'jogo.freedom.json');copyFileSync(demo,ws);return ws;};
const plain={name:'none',durationMs:0,delayMs:0} as const;
const group=(id:string,anchor:Group['anchor'],widgets:Group['widgets']):Group=>({id,anchor,direction:'column',panel:true,animation:{...plain},widgets});
/** A janela do pedido, montada só com comandos de tela. */
const commands=[
  {type:'screen.put',screen:{id:'inventario',name:'Inventário',kind:'menu',groups:[]}},
  {type:'group.put',screen:'inventario',group:group('filtros','top',[{id:'abas',type:'filters',of:'itens',tabs:[{id:'tudo',label:'Tudo'},{id:'colheita',label:'Colheita',category:'crop'},{id:'material',label:'Material',category:'material'}]}])},
  {type:'group.put',screen:'inventario',group:group('esquerda','left',[{id:'itens',type:'list',bind:'inventory'}])},
  {type:'group.put',screen:'inventario',group:group('direita','right',[{id:'ficha',type:'detail',of:'itens'}])},
  {type:'group.put',screen:'inventario',group:group('rodape','bottom',[{id:'descartar',type:'button',label:'Descartar',action:{kind:'discard',of:'itens',ask:true}}])}
];
const writeCommands=()=>{const dir=mkdtempSync(join(tmpdir(),'freedom-ui-cmd-'));const file=join(dir,'comandos.json');writeFileSync(file,JSON.stringify(commands),'utf8');return file;};

test('show e check leem a tela sem tocar no arquivo',()=>{
  const ws=copy(),before=readFileSync(ws,'utf8');
  const shown=run([ws,'show','--json']);
  assert.equal(shown.exit,0);
  const json=JSON.parse(shown.text);
  assert.deepEqual(json.screens.map((s:{id:string})=>s.id),defaultUi().screens.map(s=>s.id));
  assert.equal(run([ws,'check']).exit,0);
  assert.equal(readFileSync(ws,'utf8'),before,'nada gravado');
  assert.equal(run([]).exit,2,'uso errado');
  assert.equal(run([join(tmpdir(),'nao-existe-ui.freedom.json'),'check']).exit,2);
});

test('o ensaio mostra o diff e não grava; o --apply grava e o --restore desfaz',()=>{
  const ws=copy(),before=readFileSync(ws,'utf8'),cmd=writeCommands();
  const trial=run([ws,cmd,'--json']);
  assert.equal(trial.exit,0);
  const trialJson=JSON.parse(trial.text);
  assert.equal(trialJson.dryRun,true);
  assert.deepEqual(trialJson.diff.added,['inventario']);
  assert.equal(readFileSync(ws,'utf8'),before,'o ensaio não pode gravar');
  const applied=run([ws,cmd,'--apply','--json']);
  assert.equal(applied.exit,0);
  const done=JSON.parse(applied.text);
  assert.equal(done.dryRun,false);
  assert.ok(existsSync(done.backup),'o backup nasce em backups/ ao lado do arquivo');
  const written=JSON.parse(readFileSync(ws,'utf8'));
  const screen=written.project.ui.screens.find((s:{id:string})=>s.id==='inventario');
  assert.equal(screen.groups.length,4,'quatro grupos: filtros, itens, detalhe e descarte');
  assert.deepEqual(screen.groups.flatMap((g:{widgets:{type:string}[]})=>g.widgets.map(w=>w.type)),['filters','list','detail','button']);
  // A janela gravada fecha válida e passa no check do validador do motor.
  assert.equal(run([ws,'check']).exit,0);
  // Desfazer volta exatamente ao que era antes.
  const restored=run([ws,'--restore',done.backup]);
  assert.equal(restored.exit,0);
  assert.deepEqual(JSON.parse(readFileSync(ws,'utf8')).project.ui,JSON.parse(before).project.ui);
  assert.equal(run([ws,'--restore',join(tmpdir(),'ui-backup-que-nao-existe.json')]).exit,2);
});

test('um comando ruim no meio do lote não muda nem o ensaio nem o arquivo',()=>{
  const ws=copy(),before=readFileSync(ws,'utf8');
  const dir=mkdtempSync(join(tmpdir(),'freedom-ui-bad-'));
  const bad=join(dir,'ruins.json');
  writeFileSync(bad,JSON.stringify([...commands,{type:'widget.put',screen:'inventario',group:'nao-existe',widget:{id:'x',type:'text',text:'x'}}]),'utf8');
  const out=run([ws,bad,'--apply']);
  assert.equal(out.exit,3);
  assert.match(out.text,/Grupo inexistente/);
  assert.equal(readFileSync(ws,'utf8'),before,'nada foi gravado');
  // Referência quebrada não passa: o detalhe aponta para uma lista que precisa existir.
  const broken=join(dir,'quebrados.json');
  writeFileSync(broken,JSON.stringify([...commands,{type:'widget.put',screen:'inventario',group:'direita',widget:{id:'outro',type:'detail',of:'fantasma'}}]),'utf8');
  const ref=run([ws,broken]);
  assert.equal(ref.exit,3,'comando recusado pelo validador');
  assert.match(ref.text,/Lista inexistente/);
});
