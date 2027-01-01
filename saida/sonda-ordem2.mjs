/* Temporário: dá a ordem "Ir até aqui" como o cenário e mostra os botões da fila depois. */
import {abrirIlha,entrarNoJogo,fechar,secao,freedom,esperar,esperarMundo,esperarBotao,abrirMoradores,botoes,botao,clicarBotao,clicarEm,clicarNoMapa} from '../Projects/island-demo/tests/agent/agente.ts';
const nomes=()=>botoes(id).map(b=>(b.text||b.label||'').replace(/\s+/g,' ')).join(' · ');
const pausa=(ms)=>Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,ms);
const id=abrirIlha(11);
try{
  entrarNoJogo(id);
  const w=esperarMundo(id,(w)=>typeof w.hour==='number'&&Array.isArray(w.people)&&(w.people).some(p=>p.id===w.playerId));
  const eu=w.people.find(p=>p.id===w.playerId);
  console.log('jogador',eu.id,eu.name,eu.x,eu.y);
  abrirMoradores(id);
  clicarBotao(id,'Dar ordem');
  esperar(id,'text:Clique no recurso',15000);
  let celula;
  for(const [dx,dy] of [[-6,-3],[-5,-3],[-4,-2]]){
    clicarNoMapa(id,eu.x+dx+0.5,eu.y+dy+0.5);
    const achou=botoes(id).find(b=>(b.text||b.label||'')==='Ir até aqui');
    console.log(`celula ${dx},${dy}: ${nomes()}`);
    if(achou){celula={x:eu.x+dx,y:eu.y+dy};break;}
  }
  if(!celula){console.log('sem Ir até aqui');throw Error('sem celula');}
  clicarNoMapa(id,celula.x+0.5,celula.y+0.5);
  clicarEm(id,esperarBotao(id,'Ir até aqui',8000));
  pausa(1500);
  console.log('depois de Ir ate aqui ::',nomes());
  if(botao(id,'Parar de escolher tarefas')){clicarBotao(id,'Parar de escolher tarefas');pausa(800);}
  console.log('modo fechado ::',nomes());
  abrirMoradores(id);
  console.log('moradores abertos ::',nomes());
  const ui=secao(id,'ui');
  console.log('janelas:',JSON.stringify(ui.windows??ui.janelas??null).slice(0,400));
}catch(e){console.log('FALHOU:',e.message);}
finally{fechar(id);}
