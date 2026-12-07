import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths so the build works on Vercel, GitHub Pages or straight off a USB stick.
  base: './',
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
  server: { host: true },
  preview: { host: true },
});
