import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:http';
import {shadowMap} from '../packages/core/shadow-map.ts';
import {OccluderGrid} from '../packages/core/lighting.ts';
import {Game} from '../packages/core/game.ts';
import {createWorkspace,editWorkspace} from '../packages/core/authoring.ts';
import {parseEffect} from '../packages/core/effects.ts';
import {editCharacters} from '../packages/core/character-editor.ts';
import {loadAudioPrefs,saveAudioPrefs,fullVolume,effectiveMix,AUDIO_PREFS_KEY} from '../packages/core/audio-prefs.ts';
import {listing,validAssetName} from '../packages/core/library.ts';
import {libraryPlugin} from '../tools/library-plugin.mjs';

const grid=new OccluderGrid(20,10,32,[{x:10,y:5}]);
const view={x:0,y:0,width:640,height:320};
const lamp=(x:number)=>({x,y:5.5*32,radius:400,color:'#ffffff',intensity:1});
const options={opacity:1,ambient:'#202020',cell:4};
const red=(m:ReturnType<typeof shadowMap>,x:number,y:number)=>m.data[(Math.floor(y/4)*m.width+Math.floor(x/4))*4];

test('sombra: atrás do obstáculo escurece, do lado da luz não, e a borda é gradual',()=>{
  const map=shadowMap(grid,[lamp(6*32)],view,options);
  assert.equal(red(map,9*32,5.5*32),255);
  assert.ok(red(map,13*32,5.5*32)<150);
  const column=Array.from({length:80},(_,i)=>red(map,13*32,i*4));
  assert.ok(column.filter(v=>v>160&&v<245).length>=2,'penumbra esperada');
});
test('sombra: uma segunda luz preenche a sombra da primeira',()=>{
  const one=shadowMap(grid,[lamp(6*32)],view,options),two=shadowMap(grid,[lamp(6*32),lamp(16*32)],view,options);
  assert.ok(red(two,13*32,5.5*32)>red(one,13*32,5.5*32)+60);
  assert.ok(red(two,13*32,5.5*32)<=255);
});
test('sombra: opacidade zero e ausência de luz não escurecem',()=>{
  for(const map of [shadowMap(grid,[lamp(6*32)],view,{...options,opacity:0}),shadowMap(grid,[],view,options)])
    assert.ok(map.data.every(v=>v===255));
});
const workspace=createWorkspace({id:'clock',title:'Clock',width:8,height:8});
workspace.project.scene.entities.push({id:'player',name:'P',x:1,y:1});
test('relógio do jogo avança com a simulação e volta no save',()=>{
  const game=new Game(workspace.project,workspace.rules);
  game.setClock(true,6,24000);
  for(let i=0;i<10;i++)game.tick();
  assert.ok(Math.abs(game.clock!.hour-9)<1e-9);
  const loaded=new Game(workspace.project,workspace.rules,JSON.parse(JSON.stringify(game.save())));
  assert.deepEqual(loaded.clock,game.clock);
  loaded.setClock(true,0,24000,true);
  assert.ok(Math.abs(loaded.clock!.hour-9)<1e-9,'receita inicial não rebobina');
  loaded.setClock(true,0,24000);assert.equal(loaded.clock!.hour,0);
  assert.throws(()=>new Game(workspace.project,workspace.rules,{...game.save(),clock:{hour:99,dayLengthMs:1,enabled:true}}));
});
test('save antigo, sem relógio, continua válido',()=>{
  const save=new Game(workspace.project,workspace.rules).save();
  assert.equal('clock' in save,false);
  assert.equal(new Game(workspace.project,workspace.rules,save).clock,undefined);
});
test('volume do jogador persiste, ignora lixo e multiplica o mix',()=>{
  const data=new Map<string,string>(),store={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>void data.set(k,v)};
  saveAudioPrefs({...fullVolume(),music:.5},store);
  assert.equal(loadAudioPrefs(store).music,.5);
  data.set(AUDIO_PREFS_KEY,'{"music":9');assert.deepEqual(loadAudioPrefs(store),fullVolume());
  assert.equal(effectiveMix(undefined,{...fullVolume(),master:.5}).master,.5);
});
test('contratos de material e máscara',()=>{
  parseEffect({action:'material.set',targetId:'player',material:'glow',strength:.5,mask:'top'});
  parseEffect({action:'filter.set',filter:'water',strength:1,mask:{shape:'circle',x:0,y:0,width:64,height:64}});
  assert.throws(()=>parseEffect({action:'filter.set',filter:'water',strength:1,mask:{shape:'star',x:0,y:0,width:1,height:1}}));
  assert.throws(()=>parseEffect({action:'material.set',targetId:'player',material:'code',strength:1}));
});
test('normal map vinculado ao modelo de personagem',()=>{
  const image='data:image/png;base64,AAAA';
  const base=createWorkspace({id:'sprites',title:'S',width:4,height:4}).project;
  const sheet=editCharacters(base,[{type:'character.put',character:{id:'hero',name:'H'}},{type:'character.sheet',id:'hero',image,width:96,height:192,layout:'rpgmaker'}]);
  assert.throws(()=>editCharacters(sheet,[{type:'character.normal',id:'hero',image,width:32,height:32}]),/mesmo tamanho/);
  const bound=editCharacters(sheet,[{type:'character.normal',id:'hero',image,width:96,height:192}]);
  assert.equal(bound.characters![0].sprite!.normal,image);
  assert.equal(editCharacters(bound,[{type:'character.normal',id:'hero',image:null}]).characters![0].sprite!.normal,undefined);
});
test('biblioteca: nomes seguros e pares difusa/normal',()=>{
  assert.equal(validAssetName('audio','../x.ogg'),false);
  assert.equal(validAssetName('other','a.png'),false);
  assert.deepEqual(listing(['rain.ogg','x.exe'],['rock.png','rock.normal.png']),{audio:[{id:'rain',file:'rain.ogg'}],materials:[{id:'rock',diffuse:'rock.png',normal:'rock.normal.png'}]});
});
test('biblioteca local: grava, lista, não sobrescreve e exige o cabeçalho',async t=>{
  const root=await mkdtemp(join(tmpdir(),'freedom-lib-'));
  let handler!:(req:unknown,res:unknown)=>void;
  libraryPlugin(root).configureServer({middlewares:{use:(path:string,fn:typeof handler)=>{handler=(req:any,res)=>{req.url=req.url.slice(path.length)||'/';fn(req,res);};}}} as never);
  const server=createServer((q,s)=>handler(q,s));await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));
  t.after(async()=>{server.close();await rm(root,{recursive:true,force:true});});
  const url=`http://127.0.0.1:${(server.address() as {port:number}).port}/__freedom/library/demo`;
  const put=(headers:Record<string,string>,q='')=>fetch(url+'/audio/rain.ogg'+q,{method:'PUT',headers,body:'abc'});
  assert.equal((await put({})).status,405);
  assert.equal((await put({'x-freedom':'1',origin:'http://evil.example'})).status,403);
  assert.equal((await put({'x-freedom':'1'})).status,200);
  assert.equal((await put({'x-freedom':'1'})).status,409);
  assert.equal((await put({'x-freedom':'1'},'?replace=1')).status,200);
  assert.deepEqual((await (await fetch(url)).json()).audio,[{id:'rain',file:'rain.ogg'}]);
  assert.equal(await (await fetch(url+'/audio/rain.ogg')).text(),'abc');
});
