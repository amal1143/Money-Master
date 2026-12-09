import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { FinanceProvider } from './context/FinanceContext.jsx'

try {
  const savedTheme = localStorage.getItem('money-master-theme-mode')
  document.documentElement.setAttribute(
    'data-theme',
    savedTheme === 'white' ? 'white' : 'dark'
  )
} catch {
  document.documentElement.setAttribute('data-theme', 'dark')
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <FinanceProvider>
      <App />
    </FinanceProvider>
  </StrictMode>
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .catch((error) => {
        console.error('Service worker registration failed:', error)
      })
  })
}
