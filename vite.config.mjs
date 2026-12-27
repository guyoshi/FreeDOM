import {defineConfig} from 'vite';
import {spriteStudioPlugin} from './tools/sprite-studio-plugin.mjs';
import {libraryPlugin} from './tools/library-plugin.mjs';
// One entry only: the Studio. Everything lives inside it.
export default defineConfig({plugins:[spriteStudioPlugin(),libraryPlugin()],build:{rollupOptions:{input:{main:'index.html'}}}});
