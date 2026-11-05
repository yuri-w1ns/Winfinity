import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import './styles/animations.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthProvider.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { initAppearance } from './lib/appearance'
import { registerServiceWorker } from './lib/pwa'

// Акцент и тема из настроек — до рендера, без вспышки.
initAppearance()
// Работа без сети и обновления как у приложения (только в продакшене).
registerServiceWorker()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* BrowserRouter следит за адресной строкой (роутинг).
        AuthProvider раздаёт всему приложению данные о вошедшем пользователе. */}
    {/* ErrorBoundary: если что-то упадёт, покажет экран с перезагрузкой, а не белый лист. */}
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
)
