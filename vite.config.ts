import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 상대 경로 base: Vercel · Netlify · GitHub Pages 하위 경로 모두에서 동작합니다.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    assetsInlineLimit: 2048,
  },
});
