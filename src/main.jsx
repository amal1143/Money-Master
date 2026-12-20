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
    try {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .then((registration) => {
          // Activate any stuck waiting worker without blocking UI
          if (registration.waiting) {
            try {
              registration.waiting.postMessage({ type: 'SKIP_WAITING' })
            } catch {
              // Ignore worker messaging errors
            }
          }

          let lastUpdateCheck = Date.now()
          const safeUpdateCheck = () => {
            if (navigator.onLine === false) return
            const now = Date.now()
            if (now - lastUpdateCheck < 15 * 60 * 1000) return
            lastUpdateCheck = now
            registration.update().catch(() => {})
          }

          window.addEventListener('online', safeUpdateCheck)
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
              safeUpdateCheck()
            }
          })
        })
        .catch(() => {
          // Non-blocking: offline/local-first app runs normally even if SW fails
        })
    } catch {
      // Ignore service worker registration errors
    }
  })
}
