import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'

// Собирает service worker (src/pwa/sw.js): подставляет номер сборки и список файлов,
// которые надо сохранить для работы без сети. Новый деплой = новый sw.js = плашка «Обновить».
function serviceWorker() {
  return {
    name: 'winfinity-sw',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = Object.keys(bundle).filter((f) => /\.(js|css)$/.test(f)).map((f) => `/${f}`)
      const source = readFileSync(new URL('./src/pwa/sw.js', import.meta.url), 'utf8')
        .replaceAll('__BUILD_ID__', Date.now().toString(36))
        .replaceAll('__PRECACHE__', JSON.stringify(['/', '/manifest.webmanifest', ...files]))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), serviceWorker()],
  server: {
    // host: true заставляет dev-сервер слушать на 0.0.0.0 (IPv4, все интерфейсы),
    // а не только на IPv6 ::1. Это чинит "connection refused" на Windows,
    // когда localhost/127.0.0.1 не открывается (особенно рядом с VPN),
    // и заодно даёт доступ с телефона по IP компьютера в той же сети.
    host: true,
  },
  build: {
    rollupOptions: {
      output: {
        // Библиотеки — отдельными файлами: они меняются редко, и браузер
        // берёт их из кеша, даже когда мы обновили код приложения.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          supabase: ['@supabase/supabase-js'],
        },
      },
    },
  },
})
