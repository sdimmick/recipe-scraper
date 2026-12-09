import { defineConfig, loadEnv } from 'vite';
import { crx } from '@crxjs/vite-plugin';
import { makeManifest } from './manifest.config.ts';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [crx({ manifest: makeManifest(env) })],
    build: { outDir: 'dist', emptyOutDir: true },
  };
});
