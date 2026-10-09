import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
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
