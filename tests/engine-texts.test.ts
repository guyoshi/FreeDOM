/** D7 (2ª volta): os textos do próprio motor fora do código — contrato de completude.
 *  Toda chave pedida com t()/tx() existe no catálogo; nenhuma frase visível em português ficou
 *  solta no código dos módulos do jogo; e o catálogo não repete chave. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {engineTexts,engineText,setEngineTexts,t,fill,placeholdersOf} from '../packages/core/strings.ts';

const root='packages/';
/** Os módulos que mostram texto ao jogador (o painel de desenvolvimento e o editor ficam de fora). */
const playerFiles=[
  'runtime-phaser/game-hud.ts','runtime-phaser/build-hud.ts','runtime-phaser/house-window.ts',
  'runtime-phaser/map-window.ts','runtime-phaser/gathering-ui.ts','runtime-phaser/discovery-ui.ts',
  'runtime-phaser/keys-window.ts','runtime-phaser/training-view.ts','runtime-phaser/bottle-ui.ts',
  'runtime-phaser/notifications.ts','runtime-phaser/dialogue.ts','runtime-phaser/game-menus.ts',
  'runtime-phaser/ui-kit.ts','runtime-phaser/loading.ts',
  'studio/title-screen.ts','studio/save-screen.ts',
  'core/first-steps.ts','core/milestones.ts'
];
const read=(f:string)=>readFileSync(new URL('../'+root+f,import.meta.url),'utf8');

/** Um leitor de literais honesto: pula comentários e lê strings e templates inteiros. */
function literals(s:string){
  const out:{start:number,raw:string}[]=[];let i=0;
  const quoted=(at:number)=>{const q=s[at];let j=at+1;while(j<s.length){const c=s[j];if(c==='\\'){j+=2;continue;}if(c===q)return j+1;if(c==='\n'||c==='\r')return -1;j++;}return -1;};
  const braces=(at:number)=>{let d=1,j=at;while(j<s.length){const c=s[j];if(c==='`'){j=template(j);continue;}if(c==="'"||c==='"'){const e=quoted(j);j=e<0?j+1:e;continue;}if(c==='{')d++;if(c==='}'){d--;if(d===0)return j+1;}j++;}return s.length;};
  const template=(at:number)=>{let j=at+1;while(j<s.length){const c=s[j];if(c==='\\'){j+=2;continue;}if(c==='`')return j+1;if(c==='$'&&s[j+1]==='{'){j=braces(j+2);continue;}j++;}return s.length;};
  while(i<s.length){
    const c=s[i];
    if(c==='/'&&s[i+1]==='/'){while(i<s.length&&s[i]!=='\n')i++;continue;}
    if(c==='/'&&s[i+1]==='*'){i+=2;while(i<s.length&&!(s[i]==='*'&&s[i+1]==='/'))i++;i+=2;continue;}
    if(c==='`'){i=template(i);continue;}
    if(c==="'"||c==='"'){const e=quoted(i);if(e<0){i++;continue;}out.push({start:i,raw:s.slice(i+1,e-1)});i=e;continue;}
    i++;
  }
  return out;
}
const acc=/[\u00c1\u00c9\u00cd\u00d3\u00da\u00c2\u00ca\u00d4\u00c3\u00d5\u00c7\u00e1\u00e9\u00ed\u00f3\u00fa\u00e2\u00ea\u00f4\u00e3\u00f5\u00e7]/;
const looksLikeText=(t:string)=>t.length>=2&&t.length<=260&&!/[\n\r]/.test(t)&&/[a-zA-Z\u00c0-\u00ff]/.test(t)&&
  !/^(gh-|pad-|title-|data-|bh-|\.|#|\[|\/|http)/.test(t)&&!/^[a-z0-9_-]+$/.test(t)&&
  (acc.test(t)||/^[A-Z\u00c0-\u00dd][a-z\u00e0-\u00ff]+(?: [a-z\u00e0-\u00ffA-Z\u00c0-\u00dd!?,.()]+)*[.!?:\u2026]?$/.test(t));
/** O que é texto de tela, e não dado, exceção interna ou nome de fonte. */
const notUi=new Set(['Enter','Escape','Backspace','Tab','Shift','Control','Alt','Meta','Delete','Home','End','Space','None','Auto','JSON','PNG','SVG','DEV','PROD','HTML','CSS','Dialogue already open','Choice cancelled','Duplicate achievement id','Duplicate discovery id','Duplicate future id',
  // nomes dos ícones dos filtros da janela da casa: são dados (o rótulo traduzido mora em FILTER_LABELS)
  'Todos','Quarto','Sala','Cozinha','Banheiro','Enfeites']);

test('D7: toda chave pedida pelo motor com t()/tx() existe no catálogo do motor',()=>{
  const keys=new Set<string>();
  for(const dir of ['runtime-phaser','studio']){
    for(const name of readdirSync(new URL('../'+root+dir,import.meta.url))){
      if(!name.endsWith('.ts')||name==='dev-panel.ts')continue;
      const src=readFileSync(new URL('../'+root+dir+'/'+name,import.meta.url),'utf8');
      for(const m of src.matchAll(/\b(?:tx|t)\('([a-z0-9_.]+)'\)/g))if(m[1].includes('.'))keys.add(m[1]);
    }
  }
  assert.ok(keys.size>300,'chaves pedidas pelo motor: '+keys.size);
  for(const key of keys)assert.ok(key in engineTexts,'chave sem frase no catálogo: '+key);
});

test('D7: o catálogo do motor não repete chave e toda frase tem texto',()=>{
  const src=read('core/strings.ts');
  const declared=[...src.matchAll(/'([A-Za-z0-9_.]+)':'([^']*)'/g)];
  assert.equal(declared.length,Object.keys(engineTexts).length,'uma entrada por chave');
  const seen=new Set<string>();
  for(const [,key,text] of declared){
    assert.ok(!seen.has(key),'chave repetida no catálogo: '+key);
    seen.add(key);
    assert.ok(text.trim().length>0,'frase vazia para '+key);
  }
});

test('D7: nenhuma frase visível em português ficou solta no código dos módulos do jogo',()=>{
  const left:string[]=[];
  for(const f of playerFiles){
    const src=read(f);
    for(const lit of literals(src)){
      const text=lit.raw.replace(/\\'/g,"'");
      if(!looksLikeText(text)||notUi.has(text))continue;
      const before=src.slice(Math.max(0,lit.start-26),lit.start).replace(/\s+/g,' ');
      const after=src.slice(lit.start+lit.raw.length+2,lit.start+lit.raw.length+12).replace(/\s+/g,' ');
      // exceção interna (throw/Error), aviso de console e nome de fonte não são texto de tela.
      if(/(Error\(|console\.|warn\(|log\(|throw |font|family)$/.test(before)||/font/i.test(before))continue;
      if(/^(Nunito|Segoe UI|Comic Sans MS|Chalkboard SE|Arial)/.test(text))continue;
      if(/(===|!==|==|!=|case\s+)$/.test(before)||/^(===|!==|==|!=)/.test(after))continue;
      if(text==='Sem material')continue; // atividade do morador: é dado, não rótulo
      left.push(f+' :: '+text);
    }
  }
  assert.deepEqual(left,[],'literais de tela restantes nos módulos do jogo');
});

test('D7: as frases com marcador recebem exatamente os marcadores que pedem',()=>{
  // Cada tf('chave',{...}) no código tem de passar os marcadores que a frase do catálogo pede:
  // marcador faltando apareceria cru na tela ("Vender por {preco}").
  const srcFiles=[...playerFiles,'runtime-phaser/dev-panel.ts'];
  let checked=0;
  for(const f of srcFiles){
    const src=read(f);
    for(const m of src.matchAll(/\btf\('([a-z0-9_.]+)',\{/g)){
      const key=m[1];
      assert.ok(key in engineTexts,'tf() com chave sem frase: '+key);
      // acha o '{' do objeto de parâmetros e o '}' que o fecha
      let i=m.index!+m[0].length-1,depth=0,j=i,inner='';
      for(;j<src.length;j++){
        const c=src[j];
        if(c==='{')depth++;
        else if(c==='}'){depth--;if(depth===0)break;}
        if(j>i)inner+=c;
      }
      // nomes de propriedade no nível de cima
      const provided:string[]=[];let d=0,part='';
      const parts:string[]=[];
      for(const c of inner){
        if(c==='('||c==='['||c==='{')d++;
        if(c===')'||c===']'||c==='}')d--;
        if(c===','&&d===0){parts.push(part);part='';continue;}
        part+=c;
      }
      parts.push(part);
      for(const p of parts){
        const name=/^\s*([A-Za-z_$][\w$]*)\s*(?::|$)/.exec(p); // `n:x` ou o atalho `{n}`
        if(name)provided.push(name[1]);
      }
      const needed=placeholdersOf(engineTexts[key as keyof typeof engineTexts]);
      for(const n of needed)assert.ok(provided.includes(n),`tf('${key}') não passa {${n}} (passou: ${provided.join(',')})`);
      for(const n of provided)assert.ok(needed.includes(n),`tf('${key}') passa {${n}}, que a frase não usa`);
      checked++;
    }
  }
  assert.ok(checked>=30,'chamadas tf() conferidas: '+checked);
  // e o preenchimento: número entra, marcador sem valor vira vazio (nunca aparece `{preco}` na tela).
  assert.equal(fill('Vender por {preco}',{preco:30}),'Vender por 30');
  assert.equal(fill('Dia {n}{fonte}',{n:3,fonte:''}),'Dia 3');
  assert.equal(fill('Dia {n}{fonte}',{n:3}),'Dia 3');
  assert.equal(fill('Ano {ano}',{}),'Ano ');
  assert.equal(fill('Zero {n}',{n:0}),'Zero 0','zero é valor, não vazio');
  assert.deepEqual(placeholdersOf('{a} e {b} e {a}'),['a','b']);
});

test('D7: as frases do motor seguem o idioma do projeto, com queda para o português',()=>{
  const loc={fallback:'pt-BR',translations:{'en-GB':{'motor:jornada.conquista':'Achievement','motor:hud.mochila':'Backpack'}}};
  assert.deepEqual({conquista:t('jornada.conquista'),mochila:t('hud.mochila')},{conquista:'Conquista',mochila:'Mochila'},'sem projeto, o português do código');
  setEngineTexts(loc,'en-GB');
  assert.equal(t('jornada.conquista'),'Achievement');
  assert.equal(t('hud.mochila'),'Backpack');
  assert.equal(t('janela.armazem'),'Armazém','sem tradução, o português do código');
  assert.equal(engineText('janela.armazem',loc,'en-GB'),'Armazém');
  setEngineTexts(undefined,'pt-BR');
  assert.equal(t('jornada.conquista'),'Conquista','o idioma em uso volta ao português');
});
