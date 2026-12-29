import { defineConfig } from 'vite';

// Окно расширения и фоновый скрипт. Скрипт страницы собирается отдельно
// (vite.content.config.ts): Chrome не умеет загружать его как ES-модуль.
export default defineConfig({
  base: './',
  build: {
    target: 'chrome120',
    modulePreload: false,
    rolldownOptions: {
      input: { popup: 'popup.html', background: 'src/background/background.ts' },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
});
