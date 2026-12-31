/** Config do Vite para sessões do agente: as mesmas do jogo, mas SEM recarregar a página
 *  quando um arquivo muda. Sem isso, uma IA editando o motor (ou outra sessão rodando junto)
 *  derrubaria o teste de quem está jogando. O jogo é o mesmo: play.html e os plugins do projeto. */
import base from '../../vite.config.mjs';

export default {
  ...base,
  server: {
    ...(base.server ?? {}),
    hmr: false,
    watch: {ignored: ['**/*']},
  },
};
