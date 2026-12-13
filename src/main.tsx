import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { InstallHint } from './components/InstallHint'
import { UpdateNotice } from './components/UpdateNotice'
import './styles.css'
import './glass.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <InstallHint />
    <UpdateNotice />
  </StrictMode>,
)

// Fa aprire l'app anche senza rete (solo sul sito pubblicato)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {})
}
