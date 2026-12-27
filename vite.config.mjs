import {defineConfig} from 'vite';
import {spriteStudioPlugin} from './tools/sprite-studio-plugin.mjs';
import {libraryPlugin} from './tools/library-plugin.mjs';
export default defineConfig({plugins:[spriteStudioPlugin(),libraryPlugin()],build:{rollupOptions:{input:{main:'index.html',studio:'studio.html',sprites:'sprites.html',projects:'projects.html',game:'game.html',effects:'effects.html'}}}});
