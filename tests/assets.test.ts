/** C4 — manifesto de identidade visual e checagem de assets: duplicado, sem uso e referência quebrada. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createWorkspace} from '../packages/core/authoring.ts';
import {auditAssets} from '../packages/core/asset-audit.ts';
import {identityProblems,visualIdentityOf} from '../packages/core/visual-identity.ts';
import {run} from '../tools/assets.ts';

const png=(tag:string)=>'data:image/png;base64,'+tag;

/** Um jogo pequeno com um pacote: arte repetida, imagem sem uso, peça fora do mapa e duas
 *  referências quebradas (peça sem imagem e peça/ material que não existem). */
function jogo(){
  const w=createWorkspace({id:'teste',title:'Jogo de Teste',width:8,height:8,tileSize:32,fill:'grass'});
  w.project.packs=[{
    format:'freedom-tileset',version:1,id:'p',name:'Pacote',tileSize:32,character:{width:1,height:1},
    images:[
      {id:'a',src:png('AAA'),columns:1,rows:1},
      {id:'b',src:png('AAA'),columns:1,rows:1},
      {id:'c',src:png('CCC'),columns:1,rows:1}
    ],
    materials:[{id:'grama',name:'Grama',image:'a',priority:1,variants:0,blocked:false,slow:false,void:false,frames:1,fps:0}],
    props:[
      {id:'arvore',name:'Árvore',image:'b',x:0,y:0,w:1,h:1,footprint:{w:1,h:1}},
      {id:'fora',name:'Fora do mapa',image:'a',x:0,y:0,w:1,h:1,footprint:{w:1,h:1}},
      {id:'quebrada',name:'Quebrada',image:'nao-existe',x:0,y:0,w:1,h:1,footprint:{w:1,h:1}}
    ]
  }] as never;
  w.project.scene.packProps=[{id:'p1',pack:'p',prop:'arvore',x:2,y:2},{id:'p2',pack:'p',prop:'fantasma',x:3,y:3}] as never;
  w.project.scene.materials=Array(64).fill('p:grama');
  w.project.scene.materials[0]='p:areia';
  return w;
}

test('manifesto: sem declaração, deriva dos dados do projeto',()=>{
  const w=createWorkspace({id:'calmo',title:'Jogo Calmo',width:8,height:8,tileSize:16,fill:'grass'});
  const {declared,identity}=visualIdentityOf(w.project);
  assert.equal(declared,false);
  assert.equal(identity.name,'Jogo Calmo');
  assert.equal(identity.style,'pixel');
  assert.equal(identity.tileSize,16,'peça vem da cena');
  assert.equal(identity.icons,'emoji');
  assert.deepEqual(identityProblems(w.project),[],'derivado não tem do que reclamar');
});

test('manifesto: declarado vale, e o conflito com o projeto é dito',()=>{
  const w=createWorkspace({id:'calmo',title:'Jogo Calmo',width:8,height:8,tileSize:16,fill:'grass'});
  w.project.settings={...w.project.settings!,pixelArt:false,
    identity:{schemaVersion:1,name:'Calmo',style:'pixel',tileSize:32,icons:'kit',
      palette:[{name:'mar',color:'#2f7fb8'}]}} as never;
  const {declared,identity}=visualIdentityOf(w.project);
  assert.equal(declared,true);
  assert.equal(identity.icons,'kit');
  assert.equal(identity.palette![0].color,'#2f7fb8');
  const problems=identityProblems(w.project);
  assert.ok(problems.some(p=>p.includes('style')&&p.includes('pixelArt')),'estilo contra pixelArt');
  assert.ok(problems.some(p=>p.includes('tileSize 32')&&p.includes('16')),'peça do manifesto contra a cena');
});

test('audit: acusa duplicado, sem uso e referência quebrada',()=>{
  const w=jogo(),r=auditAssets(w.project);
  assert.equal(r.ok,false,'referência quebrada derruba o ok');
  assert.ok(r.broken.some(b=>b.asset==='p:quebrada'),'peça falando de imagem que não existe');
  assert.ok(r.broken.some(b=>b.asset==='p:fantasma'),'mapa pondo peça que não existe');
  assert.ok(r.broken.some(b=>b.asset==='p:areia'),'material pintado no mapa que não existe');
  assert.ok(r.duplicates.some(d=>d.asset.includes('p:a')&&d.asset.includes('p:b')),'a mesma imagem guardada duas vezes');
  assert.ok(r.unused.some(u=>u.asset==='p:c'),'imagem que ninguém usa');
  assert.ok(r.unused.some(u=>u.asset==='p:fora'),'peça fora do mapa e de todo o resto');
  assert.equal(r.counts.packs,1);
  assert.equal(r.counts.images,3);
  assert.equal(r.counts.props,3);
  assert.equal(r.counts.propsPlaced,1);
});

test('audit: peça citada em receita não é acusada como sem uso',()=>{
  const w=jogo();
  const recipes=[{id:'r',steps:[{action:'dialogue.show',speaker:'X',text:'use p:fora aqui'}]}];
  const r=auditAssets(w.project,recipes);
  assert.ok(!r.unused.some(u=>u.asset==='p:fora'),'citada em receita, não é sem uso');
});

test('audit: jogo limpo passa sem nada para acusar',()=>{
  const w=createWorkspace({id:'limpo',title:'Limpo',width:8,height:8,tileSize:32,fill:'grass'});
  w.project.packs=[{
    format:'freedom-tileset',version:1,id:'p',name:'Pacote',tileSize:32,character:{width:1,height:1},
    images:[{id:'a',src:png('AAA'),columns:1,rows:1}],
    materials:[{id:'grama',name:'Grama',image:'a',priority:1,variants:0,blocked:false,slow:false,void:false,frames:1,fps:0}],
    props:[{id:'arvore',name:'Árvore',image:'a',x:0,y:0,w:1,h:1,footprint:{w:1,h:1}}]
  }] as never;
  w.project.scene.packProps=[{id:'p1',pack:'p',prop:'arvore',x:2,y:2}] as never;
  w.project.scene.materials=Array(64).fill('p:grama');
  const r=auditAssets(w.project);
  assert.equal(r.ok,true);
  assert.deepEqual(r.broken,[]);
  assert.deepEqual(r.duplicates,[]);
  assert.deepEqual(r.unused,[]);
});

test('CLI de assets: identity, audit e códigos de saída',()=>{
  assert.equal(run([]).exit,2,'sem comando nem arquivo');
  assert.equal(run(['audit']).exit,2,'sem arquivo');
  assert.equal(run(['audit','nao-existe.json']).exit,3,'arquivo que não existe');
  assert.equal(run(['nada','x.json']).exit,2,'comando que não existe');
  const dir=mkdtempSync(join(tmpdir(),'freedom-assets-'));
  const bad=join(dir,'jogo.json'),clean=join(dir,'limpo.json');
  writeFileSync(bad,JSON.stringify(jogo()));
  const w=createWorkspace({id:'limpo',title:'Limpo',width:8,height:8,tileSize:32,fill:'grass'});
  writeFileSync(clean,JSON.stringify(w));
  const broken=run(['audit',bad,'--json']);
  assert.equal(broken.exit,1,'referência quebrada sai com 1');
  const data=JSON.parse(broken.text);
  assert.equal(data.ok,false);
  assert.ok(data.broken.length>=3);
  const ok=run(['audit',clean]);
  assert.equal(ok.exit,0);
  assert.match(ok.text,/Referências quebradas \(0\)/);
  const identity=run(['identity',clean]);
  assert.equal(identity.exit,0);
  assert.match(identity.text,/derivada dos dados do projeto/);
  const catalogue=run(['catalogue',clean]);
  assert.equal(catalogue.exit,0);
  assert.match(catalogue.text,/O projeto não tem pacotes de tileset/);
});
