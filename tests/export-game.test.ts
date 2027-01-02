/** Lote F, item F1: jogo independente (web). Gate: o build do jogo roda sem Studio, sem conta e
 *  sem chave de IA — a pasta exportada abre e serve o jogo, e não leva a tela de edição. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {get} from 'node:http';
import {assetImports,assetsFromHtml,exportHtml,playBatch,rootFilesFromHtml,serverScript} from '../packages/core/export-game.ts';
import {run} from '../tools/export.ts';

function fixture(){
  const root=mkdtempSync(join(tmpdir(),'freedom-export-'));
  const write=(path:string,text:string)=>{
    const file=join(root,path);mkdirSync(join(file,'..'),{recursive:true});writeFileSync(file,text);};
  write('dist/play.html','<html><head><title>Jogo</title>'+
    '<script type="module" crossorigin src="/assets/play-abc.js"></script>'+
    '<link rel="modulepreload" href="/assets/sim-view-def.js">'+
    '<link rel="stylesheet" href="/assets/sim-view-xyz.css">'+
    '<link rel="icon" href="/favicon.svg"></head><body></body></html>');
  write('dist/assets/play-abc.js','import{a}from"./sim-view-def.js";console.log(a);');
  write('dist/assets/sim-view-def.js','export const a=1;');
  write('dist/assets/sim-view-xyz.css','body{}');
  write('dist/assets/main-studio.js','console.log("studio");');
  write('dist/favicon.svg','<svg/>');
  write('dist/audio/beep.mp3','x');
  write('dist/media/outro-jogo/x.png','x');
  write('Projects/jogo/media/img.png','x');
  write('Projects/jogo/jogo.freedom.json',JSON.stringify({schemaVersion:1,
    project:{id:'jogo',title:'Ilha do Teste'},modules:{profile:'2d',enabled:[],requested:[]},rules:{}}));
  return root;
}

const getText=(url:string):Promise<{status:number;body:string}>=>new Promise((done,off)=>{
  get(url,res=>{let body='';res.on('data',chunk=>{body+=chunk;});
    res.on('end',()=>done({status:res.statusCode??0,body}));}).on('error',off);});

test('F1: as peças puras leem a página e montam os textos de apoio',()=>{
  const html='<script src="/assets/play-1.js"></script><link href="/assets/a.css"><link href="/favicon.svg">'+
    '<link href="https://fonts.googleapis.com/x">';
  assert.deepEqual(assetsFromHtml(html),['assets/a.css','assets/play-1.js'],'só o que é da pasta assets');
  assert.deepEqual(rootFilesFromHtml(html),['favicon.svg'],'e os arquivos soltos da raiz, sem internet');
  assert.deepEqual(assetImports('import{a}from"./zod-1.js";import"./style.css";'),['assets/style.css','assets/zod-1.js'],
    'os imports dos pedaços entram na conta');
  assert.match(exportHtml('<title>Jogo</title>','Ilha & Mar'),/<title>Ilha &amp; Mar<\/title>/);
  assert.match(serverScript(),/Sem Studio, sem conta, sem chave de IA/);
  assert.match(playBatch(),/node servir\.mjs/);
});

test('F1: a pasta exportada leva o jogo e o motor, e não leva o Studio',()=>{
  const root=fixture();
  const result=run(['--project','Projects/jogo/jogo.freedom.json','--root',root]);
  assert.equal(result.exit,0,result.text);
  const out=join(root,'jogo-exportado','jogo');
  for(const file of ['index.html','jogo.freedom.json','servir.mjs','Jogar.bat','jogar.sh','COMO-JOGAR.txt',
    'assets/play-abc.js','assets/sim-view-def.js','assets/sim-view-xyz.css','favicon.svg',
    'media/jogo/img.png','audio/beep.mp3'])
    assert.ok(existsSync(join(out,file)),`a pasta exportada traz ${file}`);
  assert.ok(!existsSync(join(out,'assets','main-studio.js')),'o Studio (main-*.js) fica de fora');
  assert.ok(!existsSync(join(out,'media','outro-jogo')),'a mídia de outro jogo fica de fora');
  const page=readFileSync(join(out,'index.html'),'utf8');
  assert.match(page,/<title>Ilha do Teste<\/title>/,'a página leva o título do jogo');
  assert.ok(!/main-/.test(page),'a página não pede o Studio');
  const game=JSON.parse(readFileSync(join(out,'jogo.freedom.json'),'utf8')) as {project:{id:string}};
  assert.equal(game.project.id,'jogo','o jogo vai inteiro para a pasta');
  assert.match(readFileSync(join(out,'COMO-JOGAR.txt'),'utf8'),/Jogar\.bat/);
  const summary=JSON.parse(run(['--project','Projects/jogo/jogo.freedom.json','--root',root,'--json']).text) as
    {studioIncluded:boolean;assets:string[]};
  assert.equal(summary.studioIncluded,false,'o resumo diz que o Studio não entrou');
  assert.deepEqual(summary.assets,['assets/play-abc.js','assets/sim-view-def.js','assets/sim-view-xyz.css']);
});

test('F1: a pasta exportada serve o jogo sozinha (sem Studio, sem conta, sem chave)',async()=>{
  const root=fixture();
  assert.equal(run(['--project','Projects/jogo/jogo.freedom.json','--root',root]).exit,0);
  const out=join(root,'jogo-exportado','jogo');
  const port=8500+(process.pid%400);
  const child=spawn(process.execPath,['servir.mjs','--port',String(port),'--no-open'],{cwd:out,stdio:'ignore'});
  try{
    let page:{status:number;body:string}|undefined;
    for(let tries=0;tries<40&&!page;tries++){
      await new Promise(done=>setTimeout(done,150));
      page=await getText(`http://127.0.0.1:${port}/`).catch(()=>undefined);
    }
    assert.ok(page,'o servidor do jogo respondeu');
    assert.equal(page.status,200);
    assert.match(page.body,/<title>Ilha do Teste<\/title>/,'a raiz serve a página do jogo');
    const game=await getText(`http://127.0.0.1:${port}/jogo.freedom.json`);
    assert.equal(game.status,200,'o jogo é servido ao lado da página');
    assert.equal(JSON.parse(game.body).project.id,'jogo');
    const asset=await getText(`http://127.0.0.1:${port}/assets/play-abc.js`);
    assert.equal(asset.status,200,'o motor é servido pela raiz');
    const studio=await getText(`http://127.0.0.1:${port}/assets/main-studio.js`);
    assert.equal(studio.status,404,'o Studio não existe na pasta exportada');
    const escape=await getText(`http://127.0.0.1:${port}/..%2F..%2FProjects/jogo/jogo.freedom.json`);
    assert.ok(escape.status===403||escape.status===404,'o servidor não sai da pasta do jogo');
  }finally{child.kill();}
});

test('F1: o comando recusa o que não é jogo e o que não tem build',()=>{
  const root=fixture();
  assert.equal(run([]).exit,1,'sem --project, recusa');
  assert.equal(run(['--project','Projects/jogo/nao-existe.freedom.json','--root',root]).exit,1,'projeto que não existe');
  const bad=join(root,'Projects','jogo','so-projeto.json');
  writeFileSync(bad,JSON.stringify({schemaVersion:1,project:{id:'jogo'}}));
  assert.equal(run(['--project','Projects/jogo/so-projeto.json','--root',root]).exit,1,'arquivo sem rules não é jogo');
  const empty=mkdtempSync(join(tmpdir(),'freedom-sem-dist-'));
  mkdirSync(join(empty,'Projects','jogo'),{recursive:true});
  writeFileSync(join(empty,'Projects','jogo','jogo.freedom.json'),JSON.stringify({schemaVersion:1,
    project:{id:'jogo',title:'X'},modules:{},rules:{}}));
  const result=run(['--project','Projects/jogo/jogo.freedom.json','--root',empty]);
  assert.equal(result.exit,1);
  assert.match(result.text,/npm run build/,'diz que falta o build');
});

