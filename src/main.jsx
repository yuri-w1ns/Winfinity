import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* BrowserRouter следит за адресной строкой и даёт всему приложению доступ
        к роутингу (useNavigate, useLocation, Routes/Route, Link). */}
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
