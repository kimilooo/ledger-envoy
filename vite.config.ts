import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev serves from '/', the GitHub Pages build serves from '/ledger-envoy/'
// (https://<user>.github.io/ledger-envoy/).
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? '/ledger-envoy/' : '/',
  server: { port: 5174 },
}));
