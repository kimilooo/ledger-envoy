import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev serves from '/', the GitHub Pages build serves from '/envoy/'
// (https://<user>.github.io/envoy/).
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? '/envoy/' : '/',
  server: { port: 5174 },
}));
