import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Su GitHub Pages il sito vive in /<nome-repo>/ ; in locale (npm run dev) sta in /
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? process.env.BASE_PATH ?? '/countdown-esami/' : '/',
}))
