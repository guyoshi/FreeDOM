import {defineConfig} from 'vite';
import {spriteStudioPlugin} from './tools/sprite-studio-plugin.mjs';
export default defineConfig({plugins:[spriteStudioPlugin()],build:{rollupOptions:{input:{main:'index.html',studio:'studio.html',sprites:'sprites.html',projects:'projects.html',game:'game.html',effects:'effects.html'}}}});
