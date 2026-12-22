import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  root: 'src',
  base: './',
  publicDir: '../public',
  plugins: [tailwindcss()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: resolve(import.meta.dirname, 'src/popup/popup.html'),
        blocked: resolve(import.meta.dirname, 'src/blocked/blocked.html'),
        offscreen: resolve(import.meta.dirname, 'src/offscreen/offscreen.html'),
        'service-worker': resolve(import.meta.dirname, 'src/background/service-worker.js'),
        'youtube-shorts': resolve(import.meta.dirname, 'src/content/youtube-shorts.js'),
        'instagram-reels': resolve(import.meta.dirname, 'src/content/instagram-reels.js'),
        'facebook-reels': resolve(import.meta.dirname, 'src/content/facebook-reels.js'),
      },
      output: {
        entryFileNames: (chunkInfo) => {
          if (chunkInfo.name === 'service-worker') return 'service-worker.js';
          if (chunkInfo.name === 'youtube-shorts') return 'content/youtube-shorts.js';
          if (chunkInfo.name === 'instagram-reels') return 'content/instagram-reels.js';
          if (chunkInfo.name === 'facebook-reels') return 'content/facebook-reels.js';
          return 'assets/[name]-[hash].js';
        },
      },
    },
  },
});
