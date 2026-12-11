import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: '/streets-quiz/',
  test: {
    globals: true,
    environment: 'happy-dom',
  },
})
