/* Temporário: sonda o modo de ordem da ilha — o que cada célula oferece e quando o modo fecha. */
import {abrirIlha,entrarNoJogo,fechar,secao,freedom,esperar,esperarMundo,esperarBotao,abrirMoradores,botoes,botao,clicarBotao,clicarEm,clicarNoMapa} from '../Projects/island-demo/tests/agent/agente.ts';
const nomes=(id)=>botoes(id).map(b=>(b.text||b.label||'').replace(/\s+/g,' ')).join(' · ');
const id=abrirIlha(11);
try{
  entrarNoJogo(id);
  const w=esperarMundo(id,(w)=>typeof w.hour==='number'&&Array.isArray(w.people)&&(w.people).some(p=>p.id===w.playerId));
  const eu=w.people.find(p=>p.id===w.playerId);
  console.log('jogador',eu.id,eu.name,eu.x,eu.y);
  const VOLTAS=[[-6,-3],[-5,-3],[-4,-2],[-6,-2],[-3,-3],[-7,-2],[-4,-1],[-5,-1],[-2,-2],[-6,-1],[-3,-2],[-7,-3],[-4,-3],[-8,-2],[-5,-4],[-3,-4]];
  abrirMoradores(id);
  clicarBotao(id,'Dar ordem');
  esperar(id,'text:Clique no recurso',15000);
  for(const [dx,dy] of VOLTAS){
    const modoAntes=!!botao(id,'Parar de escolher tarefas');
    clicarNoMapa(id,eu.x+dx+0.5,eu.y+dy+0.5);
    const modoDepois=!!botao(id,'Parar de escolher tarefas');
    console.log(`celula ${dx},${dy} modoAntes=${modoAntes} modoDepois=${modoDepois} :: ${nomes(id)}`);
    if(!modoDepois){
      const ui=secao(id,'ui');
      console.log('   UI:',JSON.stringify({texto:ui.text??ui.texto??null,janelas:ui.windows??ui.janelas??null}).slice(0,400));
      const m=secao(id,'world');
      console.log('   mundo:',JSON.stringify({dia:m.day,hora:m.hour,fila:m.orders??null}).slice(0,300));
      break;
    }
  }
}catch(e){console.log('FALHOU:',e.message);}
finally{fechar(id);}
