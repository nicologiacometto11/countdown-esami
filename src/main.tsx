import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { InstallHint } from './components/InstallHint'
import { UpdateNotice } from './components/UpdateNotice'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <InstallHint />
    <UpdateNotice />
  </StrictMode>,
)
