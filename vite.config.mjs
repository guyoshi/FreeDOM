import {defineConfig} from 'vite';
import {spriteStudioPlugin} from './tools/sprite-studio-plugin.mjs';
import {libraryPlugin} from './tools/library-plugin.mjs';
import {gameMediaPlugin} from './tools/game-media-plugin.mjs';
// The Studio, and play.html: a project running without the editor.
export default defineConfig({plugins:[spriteStudioPlugin(),libraryPlugin(),gameMediaPlugin()],build:{rollupOptions:{input:{main:'index.html',play:'play.html'}}}});
