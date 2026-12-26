import { defineConfig } from 'vite';

// GitHub Pages 처럼 하위 경로(/저장소명/)에 배포할 때는 VITE_BASE=/저장소명/ 로 빌드합니다.
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  build: { outDir: 'dist', sourcemap: false },
});
