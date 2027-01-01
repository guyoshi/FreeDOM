import {defineConfig} from 'vite';
// Build só da sonda: mede o peso do renderizador isolado (npm run peso).
export default defineConfig({logLevel:'warn',build:{outDir:'dist-peso',emptyOutDir:true,rollupOptions:{input:{probe:'peso-probe.html'}}}});
