import { defineConfig, loadEnv } from 'vite'
import process from 'node:process'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'

// Собирает service worker (src/pwa/sw.js): подставляет номер сборки и список файлов,
// которые надо сохранить для работы без сети. Новый деплой = новый sw.js = плашка «Обновить».
function serviceWorker() {
  return {
    name: 'winfinity-sw',
    apply: 'build',
    generateBundle(_, bundle) {
      // LandingV1 — старый вариант лендинга для сравнения (/welcome/v1): офлайн он не нужен.
      const files = Object.keys(bundle).filter((f) => /\.(js|css)$/.test(f) && !/LandingV1/.test(f)).map((f) => `/${f}`)
      const source = readFileSync(new URL('./src/pwa/sw.js', import.meta.url), 'utf8')
        .replaceAll('__BUILD_ID__', Date.now().toString(36))
        .replaceAll('__PRECACHE__', JSON.stringify(['/', '/manifest.webmanifest', ...files]))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

// Заголовок CSP в vercel.json общий и разрешает любой *.supabase.co. Здесь при сборке
// мы знаем точный адрес своего проекта и добавляем в страницу вторую, более строгую
// политику для запросов: браузер выполняет обе, так что данные (даже при XSS)
// нельзя отправить в чужой проект Supabase.
function pinConnectSrc(supabaseUrl) {
  return {
    name: 'winfinity-csp-connect',
    apply: 'build',
    transformIndexHtml(html) {
      let origin
      try { origin = new URL(supabaseUrl).origin } catch { return html }
      if (!origin.startsWith('https://') || origin.includes('ТВОЙ-ПРОЕКТ')) return html
      const wss = origin.replace('https://', 'wss://')
      const meta = `<meta http-equiv="Content-Security-Policy" content="connect-src 'self' ${origin} ${wss}">`
      return html.replace(/<meta charset="UTF-8" \/>/, (m) => `${m}\n  ${meta}`)
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), serviceWorker(), pinConnectSrc(loadEnv(mode, process.cwd(), 'VITE_').VITE_SUPABASE_URL)],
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
}))
