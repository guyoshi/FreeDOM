import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {run,EXIT,CliError,parseArgs} from '../tools/freedom.ts';
import {saveSession,listSessions,readSession,removeSession,sessionPath} from '../tools/agent/session.ts';
import type {Session} from '../tools/agent/session.ts';

/** Tudo o que estes testes fazem com sessões fica numa pasta temporária própria. */
function isolated(){
  const dir=mkdtempSync(join(tmpdir(),'freedom-cli-test-'));
  process.env.FREEDOM_AGENT_HOME=dir;
  return dir;
}

test('ajuda lista o que existe hoje e o que fica para depois',async ()=>{
  const r=await run(['--help']);
  assert.equal(r.exit,0);
  assert.match(r.text,/agent start --project/);
  assert.match(r.text,/Ainda não existe/);
  const j=await run(['help','--json']);
  const data=JSON.parse(j.text) as {phases:{ready:string[];later:string[]}};
  assert.ok(data.phases.ready.includes('agent start'));
  assert.ok(data.phases.ready.includes('agent inspect'));
  assert.ok(data.phases.later.some(x=>x.includes('MCP')));
});

test('ajuda mostra a projeção do query e o limite honesto',async ()=>{
  const r=await run(['--help']);
  assert.match(r.text,/query <coleção> \[id\] --project <arquivo> \[--progression <arquivo>\] \[--fields price,category\]/);
  assert.match(r.text,/campo que não existe em nenhuma linha volta em unknownFields/);
});

test('doctor devolve conferências em dados e nunca inventa sucesso',async ()=>{
  isolated();
  const r=await run(['doctor','--no-browser','--json']);
  assert.ok([EXIT.OK,EXIT.NO_CHROMIUM].includes(r.exit as 0|4),`código ${r.exit}`);
  const data=JSON.parse(r.text) as {ok:boolean;code:string;checks:{id:string;ok:boolean}[];engineVersion:string};
  for(const id of ['node','vite','playwright','chromium','write'])assert.ok(data.checks.some(c=>c.id===id),id);
  assert.equal(data.ok,data.checks.every(c=>c.ok));
  assert.match(data.engineVersion,/\d+\.\d+/);
});

test('projeto: valida o exemplo da engine e acusa arquivo ausente',async ()=>{
  isolated();
  const ok=await run(['project','validate','examples/demo/demo.freedom.json','--json']);
  assert.equal(ok.exit,0);
  assert.equal((JSON.parse(ok.text) as {project:{id:string}}).project.id,'meu-jogo');
  const missing=await run(['project','validate','nao/existe.freedom.json','--json']);
  assert.equal(missing.exit,EXIT.PROJECT_NOT_FOUND);
  assert.equal((JSON.parse(missing.text) as {error:{code:string}}).error.code,'PROJECT_NOT_FOUND');
  const bad=join(isolated(),'ruim.freedom.json');
  writeFileSync(bad,'{"schemaVersion":1}');
  const invalid=await run(['project','validate',bad,'--json']);
  assert.equal(invalid.exit,EXIT.INVALID_PROJECT);
});

test('sem sessão: inspect e screenshot explicam em vez de abrir nada',async ()=>{
  isolated();
  const r=await run(['agent','inspect','--json']);
  assert.equal(r.exit,EXIT.NO_SESSION);
  assert.equal((JSON.parse(r.text) as {error:{code:string}}).error.code,'NO_SESSION');
  const s=await run(['agent','screenshot','--json']);
  assert.equal(s.exit,EXIT.USAGE);
  const st=await run(['agent','status','--json']);
  assert.equal(st.exit,0);
  assert.deepEqual((JSON.parse(st.text) as {sessions:unknown[]}).sessions,[]);
});

test('record explica onde liga e agent test seletivo acusa domínio inexistente',async ()=>{
  const record=await run(['agent','record','--json']);
  assert.equal(record.exit,EXIT.NOT_YET);
  assert.match((JSON.parse(record.text) as {error:{message:string}}).error.message,/--record/);
  const selective=await run(['agent','test','dominio-que-nao-existe','--json']);
  assert.equal(selective.exit,EXIT.NOT_FOUND);
});

test('fase 3: step e replay acusam uso errado antes de abrir sessão',async ()=>{
  isolated();
  assert.equal((await run(['agent','step'])).exit,EXIT.NO_SESSION,'sem número, step vale 1 e a falta é a sessão');
  assert.equal((await run(['agent','step','0'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','step','muitos'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','replay'])).exit,EXIT.USAGE);
  const missing=await run(['agent','replay','nao/existe','--json']);
  assert.equal(missing.exit,EXIT.PROJECT_NOT_FOUND);
  /* Manifest que não é gravação do agente. */
  const wrong=join(isolated(),'manifest.json');
  writeFileSync(wrong,'{"kind":"outra-coisa"}');
  const notOurs=await run(['agent','replay',wrong,'--json']);
  assert.equal(notOurs.exit,EXIT.USAGE);
  const help=(await run(['--help'])).text;
  for(const word of ['agent step','agent replay','--deterministic','--record'])
    assert.ok(help.includes(word),word+' precisa estar na ajuda');
});

test('uso errado: comando e opção desconhecidos saem com USAGE',async ()=>{
  assert.equal((await run(['voar'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','start'])).exit,EXIT.USAGE);
  assert.throws(()=>parseArgs(['--invencao']),CliError);
  assert.equal((await run(['agent','start','--viewport','grande','--project','examples/demo/demo.freedom.json'])).exit,EXIT.USAGE);
});

test('ações de jogador (fase 2): uso errado é acusado antes de qualquer sessão',async ()=>{
  isolated();
  assert.equal((await run(['agent','key'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','key','ArrowRight','--times','0'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','key','ArrowRight','--hold','muito'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','drag','100,200'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','drag','cem,200','300,200'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','wheel'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','wheel','fundo'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','tap','aqui'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','wait'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','wait','--for','ready','--timeout','ruim'])).exit,EXIT.USAGE);
  /* Sem sessão aberta, o clique explica que falta sessão em vez de reclamar do alvo. */
  const click=await run(['agent','click','--text','Novo jogo','--json']);
  assert.equal(click.exit,EXIT.NO_SESSION);
  const keyOk=await run(['agent','key','ArrowRight','--json']);
  assert.equal(keyOk.exit,EXIT.NO_SESSION);
  /* A ajuda já documenta as ações novas e os códigos novos. */
  const help=(await run(['--help'])).text;
  for(const word of ['agent key','agent click','agent drag','agent wheel','agent tap','agent wait','TIMEOUT'])
    assert.ok(help.includes(word),word+' precisa estar na ajuda');
});

test('fase 4: perf, visual e diagnose acusam uso errado antes de qualquer sessão',async ()=>{
  isolated();
  assert.equal((await run(['agent','perf','--seconds','0'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','perf','--seconds','muito'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','perf'])).exit,EXIT.NO_SESSION,'sem sessão, perf explica');
  assert.equal((await run(['agent','visual'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','visual','--name','tela'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','visual','--name','tela','--dir','saida'])).exit,EXIT.NO_SESSION);
  assert.equal((await run(['agent','diagnose'])).exit,EXIT.NO_SESSION);
  const help=(await run(['--help'])).text;
  for(const word of ['agent perf','agent visual','agent diagnose','VISUAL_DIFF','--tolerance','--update'])
    assert.ok(help.includes(word),word+' precisa estar na ajuda');
});

test('click pelo nome: nome exato primeiro e dois candidatos são ambiguidade, não adivinhação',async ()=>{
  /* A ilha ensinou (fase 5): "Sair" também está dentro de "Sair para o início" e o clique
     caía no botão errado dizendo que deu certo. O daemon tenta o nome exato, depois um único
     botão que contenha o texto, e recusa com AMBIGUOUS quando há mais de um. */
  const daemon=readFileSync('tools/agent/daemon.ts','utf8');
  assert.ok(daemon.includes("getByRole('button',{name:text,exact:true})"),'tenta o nome exato antes do parcial');
  assert.ok(daemon.includes("code:'AMBIGUOUS'"),'dois botões com o mesmo nome saem com AMBIGUOUS');
  assert.ok(daemon.includes("e.getAttribute('aria-label')"),'o clique pelo centro também acha botão só de ícone');
  const help=(await run(['--help'])).text;
  assert.ok(help.includes('AMBIGUOUS'),'a ajuda diz que nome repetido sai com AMBIGUOUS');
  assert.ok(help.includes('aria-label'),'a ajuda diz que botão só de ícone é achado pelo nome acessível');
});

test('--compact: a mesma resposta sem recuo, só quando pedido; sem a opção nada muda',async()=>{
  const recuado=await run(['context','pesca','--limit','3','--json']);
  const magro=await run(['context','pesca','--limit','3','--compact']);
  assert.equal(recuado.exit,0);assert.equal(magro.exit,0);
  const dados=JSON.parse(recuado.text) as Record<string,unknown>;
  assert.equal(recuado.text,JSON.stringify(dados,null,2),'sem --compact a saída continua recuada byte a byte');
  assert.ok(magro.text.startsWith('{')&&!magro.text.includes('\n'),'--compact é uma linha só, sem recuo');
  /* builtAt/reparsed do índice mudam entre execuções: o conteúdo é comparado sem o índice. */
  const semIndice=(t:string)=>{const d=JSON.parse(t) as Record<string,unknown>;return JSON.stringify({...d,index:undefined});};
  assert.equal(semIndice(magro.text),semIndice(recuado.text),'--compact não muda o conteúdo, só o formato');
  assert.ok(Buffer.byteLength(magro.text)<Buffer.byteLength(recuado.text),'--compact ocupa menos');
  /* --compact implica --json (inclusive no help e no erro), e com valor é erro de uso. */
  const help=await run(['--help','--compact']);
  assert.equal(help.exit,0);assert.equal((JSON.parse(help.text) as {action:string}).action,'help');
  const junto=await run(['context','pesca','--limit','1','--json','--compact']);
  assert.ok(junto.text.startsWith('{')&&!junto.text.includes('\n'),'--json e --compact juntos dão a resposta magra');
  const erro=await run(['project','validate','nao/existe.freedom.json','--compact']);
  assert.equal(erro.exit,EXIT.PROJECT_NOT_FOUND);
  assert.equal(erro.text,JSON.stringify(JSON.parse(erro.text)),'erro com --compact também é uma linha só');
  assert.equal((await run(['context','pesca','--compact=sim'])).exit,EXIT.USAGE,'flag sem valor não aceita valor');
  const texto=(await run(['--help'])).text;
  assert.ok(texto.includes('--compact'),'a ajuda documenta --compact');
});

test('context --fields: projeta com o formato do query, nomeia o desconhecido e recusa nome proibido e teto',async()=>{
  const r=await run(['context','pesca','--limit','3','--fields','path,responsibility','--compact']);
  assert.equal(r.exit,0);
  const data=JSON.parse(r.text) as {results:Record<string,unknown>[];unknownFields?:string[]};
  assert.ok(data.results.length>0);
  for(const row of data.results)for(const key of Object.keys(row))
    assert.ok(['path','responsibility'].includes(key),`campo fora do pedido: ${key}`);
  const desconhecido=await run(['context','pesca','--limit','3','--fields','path,naoExiste','--compact']);
  assert.deepEqual((JSON.parse(desconhecido.text) as {unknownFields?:string[]}).unknownFields,['naoExiste']);
  const proibido=await run(['context','pesca','--fields','constructor','--json']);
  assert.equal(proibido.exit,EXIT.USAGE);
  assert.match((JSON.parse(proibido.text) as {error:{message:string}}).error.message,/campo proibido/);
  const malformado=await run(['context','pesca','--fields','path..x','--json']);
  assert.equal(malformado.exit,EXIT.USAGE);
  assert.match((JSON.parse(malformado.text) as {error:{message:string}}).error.message,/mal formado/);
  const vinteUm='abcdefghijklmnopqrstu'.split('').join(',');
  const teto=await run(['context','pesca','--fields',vinteUm,'--json']);
  assert.equal(teto.exit,EXIT.USAGE);
  assert.match((JSON.parse(teto.text) as {error:{message:string}}).error.message,/teto é 20/);
  const texto=(await run(['--help'])).text;
  assert.ok(texto.includes('--fields path,responsibility'),'a ajuda documenta a projeção do context');
});

test('code read --lines e code outline --fields: pedaço do símbolo, mapa por campos e recusa nomeada',async()=>{
  /* A classe Game de game.ts tem milhares de linhas: é o caso em que ler o símbolo inteiro
     bate no teto de caracteres e o meio dele fica fora de alcance. As linhas do teste saem
     do próprio símbolo, para o teste não quebrar quando o arquivo for editado. */
  const cheio=await run(['code','read','Game','--json','--compact']);
  assert.equal(cheio.exit,0);
  const inteiro=(JSON.parse(cheio.text) as {results:{line:number;endLine:number;truncated:boolean;_slice?:unknown}[]}).results[0];
  assert.equal(inteiro.truncated,true,'sem --lines o símbolo grande é cortado no teto de caracteres');
  assert.equal(inteiro._slice,undefined,'sem --lines nada de _slice');
  assert.ok(inteiro.endLine-inteiro.line>1000,'a classe Game segue grande para o teste valer');
  const meio=inteiro.line+Math.floor((inteiro.endLine-inteiro.line)/2);
  const pedaco=await run(['code','read','Game','--lines',`${meio}-${meio+39}`,'--json','--compact']);
  assert.equal(pedaco.exit,0);
  const fatia=(JSON.parse(pedaco.text) as {results:{code:string;truncated:boolean;_slice:{from:number;to:number;clamped:boolean}}[]}).results[0];
  assert.equal(fatia._slice.from,meio);assert.equal(fatia._slice.to,meio+39);assert.equal(fatia._slice.clamped,false);
  assert.equal(fatia.code.split('\n').length,40,'quarenta linhas pedidas, quarenta devolvidas');
  assert.equal(fatia.truncated,false,'o pedaço cabe no teto de caracteres');
  assert.ok(Buffer.byteLength(pedaco.text)<Buffer.byteLength(cheio.text),'o pedaço ocupa bem menos que o símbolo inteiro');
  /* faixa que não toca o símbolo é erro com as linhas dele; faixa mal formada ou invertida
     é erro de uso; opção na sub-ação errada é recusada pelo nome. */
  const fora=await run(['code','read','loadProject','--lines','1-3','--json']);
  assert.equal(fora.exit,EXIT.NOT_FOUND);
  assert.match((JSON.parse(fora.text) as {error:{message:string}}).error.message,/ficam fora do símbolo loadProject/);
  for(const ruim of ['0-5','20-10','abc','5']){
    const r=await run(['code','read','Game','--lines',ruim,'--json']);
    assert.equal(r.exit,EXIT.USAGE,`--lines ${ruim} é erro de uso`);
  }
  assert.equal((await run(['code','read','Game','--lines','--json'])).exit,EXIT.USAGE,'--lines sem valor');
  const linhaErrada=await run(['code','find','Game','--lines','1-2','--json']);
  assert.equal(linhaErrada.exit,EXIT.USAGE);
  assert.match((JSON.parse(linhaErrada.text) as {error:{message:string}}).error.message,/--lines só vale no code read/);
  const campoErrado=await run(['code','find','Game','--fields','name','--json']);
  assert.equal(campoErrado.exit,EXIT.USAGE);
  assert.match((JSON.parse(campoErrado.text) as {error:{message:string}}).error.message,/--fields só vale no code outline/);
  /* mapa do arquivo por campos: só os campos pedidos, e o que não existe em nenhum símbolo
     volta nomeado em unknownFields; nome proibido é recusado como no query --fields. */
  const mapa=await run(['code','outline','packages/core/game.ts','--fields','name,line','--json','--compact']);
  assert.equal(mapa.exit,0);
  const magro=JSON.parse(mapa.text) as {symbols:Record<string,unknown>[];unknownFields?:string[]};
  assert.ok(magro.symbols.length>100,'o mapa segue com os símbolos do arquivo');
  for(const sym of magro.symbols)assert.deepEqual(Object.keys(sym),['name','line']);
  assert.equal(magro.unknownFields,undefined);
  const mapaCheio=await run(['code','outline','packages/core/game.ts','--json','--compact']);
  assert.ok(Buffer.byteLength(mapa.text)<Buffer.byteLength(mapaCheio.text),'o mapa por campos ocupa menos que o mapa inteiro');
  const desconhecido=await run(['code','outline','packages/core/game.ts','--fields','name,naoExiste','--json','--compact']);
  assert.equal(desconhecido.exit,0);
  assert.deepEqual((JSON.parse(desconhecido.text) as {unknownFields?:string[]}).unknownFields,['naoExiste']);
  const proibido=await run(['code','outline','packages/core/game.ts','--fields','__proto__','--json']);
  assert.equal(proibido.exit,EXIT.USAGE);
  const texto=(await run(['--help'])).text;
  assert.ok(texto.includes('code read <símbolo> --lines A-B'),'a ajuda documenta o --lines');
  assert.ok(texto.includes('code outline <arquivo> [--fields name,line]'),'a ajuda documenta o --fields do outline');
  assert.ok(texto.includes('--fields origin,price'),'a ajuda diz que a origem só volta quando pedida');
});

test('--lists e --parts: lista grande resumida por padrão, inteira só quando pedida, e opção na sub-ação errada é recusada',async()=>{
  const ajuda=(await run(['--help'])).text;
  assert.match(ajuda,/code outline <arquivo> \[--fields name,line\] \[--parts symbols,imports,exports,headings,tests,importers\]/);
  assert.ok(ajuda.includes('--lists summary|full'),'a ajuda documenta o --lists');
  assert.ok(ajuda.includes('dedup'),'a ajuda diz que bloco repetido sai e é dito em dedup');
  // --lists fora dos dois modos é erro de uso nomeado
  const ruim=await run(['context','pesca','--lists','meio','--json']);
  assert.equal(ruim.exit,EXIT.USAGE);
  assert.match((JSON.parse(ruim.text) as {error:{message:string}}).error.message,/aceita summary/);
  // --parts desconhecida é recusada nomeando as que valem
  const parte=await run(['code','outline','packages/core/game.ts','--parts','symbols,naoExiste','--json']);
  assert.equal(parte.exit,EXIT.USAGE);
  assert.match((JSON.parse(parte.text) as {error:{message:string}}).error.message,/parte desconhecida: "naoExiste"\. Valem: symbols/);
  // --parts fora do outline, --lists no code fora do outline e --fields sem symbols são recusados pelo nome
  const partsFora=await run(['code','find','Game','--parts','symbols','--json']);
  assert.equal(partsFora.exit,EXIT.USAGE);
  assert.match((JSON.parse(partsFora.text) as {error:{message:string}}).error.message,/--parts só vale no code outline/);
  const listsFora=await run(['code','read','Game','--lists','full','--json']);
  assert.equal(listsFora.exit,EXIT.USAGE);
  assert.match((JSON.parse(listsFora.text) as {error:{message:string}}).error.message,/--lists só vale no code outline/);
  const fieldsSemSymbols=await run(['code','outline','packages/core/game.ts','--parts','imports','--fields','name','--json']);
  assert.equal(fieldsSemSymbols.exit,EXIT.USAGE);
  assert.match((JSON.parse(fieldsSemSymbols.text) as {error:{message:string}}).error.message,/peça symbols em --parts/);
  // o mapa só com os símbolos ocupa menos que o mapa completo por campos e não traz o que não foi pedido
  const soSimbolos=await run(['code','outline','packages/core/game.ts','--parts','symbols','--fields','name,line','--json','--compact']);
  assert.equal(soSimbolos.exit,0);
  const mapa=JSON.parse(soSimbolos.text) as {symbols:Record<string,unknown>[];imports?:unknown;importers?:unknown;exports?:unknown};
  assert.ok(mapa.symbols.length>100);
  assert.equal(mapa.imports,undefined,'a parte não pedida não vem');
  assert.equal(mapa.importers,undefined);
  assert.equal(mapa.exports,undefined);
  const porCampos=await run(['code','outline','packages/core/game.ts','--fields','name,line','--json','--compact']);
  assert.ok(Buffer.byteLength(soSimbolos.text)<Buffer.byteLength(porCampos.text),'só símbolos ocupa menos que o mapa completo por campos');
});

test('project inspect --fields projeta o relatório, nomeia campo desconhecido e --fields/--lists no validate são recusados',async()=>{
  const ajuda=(await run(['--help'])).text;
  assert.ok(ajuda.includes('project inspect <arquivo> [--fields id,title,scene] [--lists summary|full]'),'a ajuda documenta o project inspect com --fields');
  const proj='examples/demo/demo.freedom.json';
  const inteiro=await run(['project','inspect',proj,'--json','--compact']);
  assert.equal(inteiro.exit,0);
  const magro=await run(['project','inspect',proj,'--fields','id,title,scene','--json','--compact']);
  assert.equal(magro.exit,0);
  const dados=JSON.parse(magro.text) as {report:{id:string;title:string;scene:unknown;modules?:unknown;recipes?:unknown};unknownFields?:string[]};
  assert.deepEqual(Object.keys(dados.report),['id','title','scene']);
  assert.equal(dados.report.modules,undefined,'a lista de módulos fica de fora quando não é pedida');
  assert.equal(dados.unknownFields,undefined);
  assert.ok(Buffer.byteLength(magro.text)<Buffer.byteLength(inteiro.text),'o relatório projetado ocupa menos que o inteiro');
  const desconhecido=await run(['project','inspect',proj,'--fields','id,naoExiste','--json']);
  assert.deepEqual((JSON.parse(desconhecido.text) as {unknownFields?:string[]}).unknownFields,['naoExiste'],'campo que não existe no relatório volta nomeado');
  const camposNoValidate=await run(['project','validate',proj,'--fields','id','--json']);
  assert.equal(camposNoValidate.exit,EXIT.USAGE);
  assert.match((JSON.parse(camposNoValidate.text) as {error:{message:string}}).error.message,/--fields só vale no project inspect/);
  const listasNoValidate=await run(['project','validate',proj,'--lists','full','--json']);
  assert.equal(listasNoValidate.exit,EXIT.USAGE);
  assert.match((JSON.parse(listasNoValidate.text) as {error:{message:string}}).error.message,/--lists só vale no project inspect/);
});

test('a ajuda em dia: medir no PC já não é pendente, comparar tokens com modelo real continua',async()=>{
  const j=await run(['help','--json']);
  const data=JSON.parse(j.text) as {phases:{pending:string[]}};
  assert.ok(!data.phases.pending.some(p=>/PC do criador/.test(p)),'a medição no PC do criador já foi feita');
  assert.ok(data.phases.pending.some(p=>/tokens\/fatura/.test(p)),'a comparação de tokens/fatura é do criador e segue pendente');
});

test('arquivo de sessão: grava, lê, lista e some ao remover',()=>{
  const dir=isolated();
  const s:Session={version:1,id:'s-teste-abc123',projectRel:'examples/demo/demo.freedom.json',projectAbs:'/x/demo.freedom.json',
    projectHash:'0123456789abcdef',url:'http://127.0.0.1:51001/play.html',vitePort:51001,controlPort:51002,
    token:'0123456789abcdef0123456789abcdef',mode:'headless',software:true,
    viewport:{width:1280,height:720},startedAt:'2026-12-31T12:00:00.000Z',daemonPid:0,vitePid:0,engineVersion:'0.8.0',chromium:'/x/chrome'};
  saveSession(s);
  assert.ok(sessionPath('s-teste-abc123').startsWith(dir));
  assert.deepEqual(readSession('s-teste-abc123'),s);
  assert.equal(listSessions().length,1);
  removeSession('s-teste-abc123');
  assert.equal(listSessions().length,0);
  assert.equal(readSession('s-teste-abc123'),undefined);
});
