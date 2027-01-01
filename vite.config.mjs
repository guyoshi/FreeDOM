import {defineConfig} from 'vite';
import {spriteStudioPlugin} from './tools/sprite-studio-plugin.mjs';
import {libraryPlugin} from './tools/library-plugin.mjs';
import {gameMediaPlugin} from './tools/game-media-plugin.mjs';
/** O renderizador e o validador mudam pouco: em pedaço próprio eles ficam em cache e não são
 *  baixados de novo quando o jogo ou o motor mudam (docs/PERFORMANCE.md, "Peso do pacote"). */
function chunk(id){
  if(id.includes('node_modules/phaser'))return 'renderizador';
  if(id.includes('node_modules/zod'))return 'zod';
  return undefined;
}
// The Studio, and play.html: a project running without the editor.
export default defineConfig({plugins:[spriteStudioPlugin(),libraryPlugin(),gameMediaPlugin()],build:{minify:'terser',rollupOptions:{input:{main:'index.html',play:'play.html'},output:{manualChunks:chunk}}}});
