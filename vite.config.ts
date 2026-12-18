import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  define: { __VERSION__: JSON.stringify(process.env.npm_package_version ?? 'dev') },
  base: './',
  test: { include: ['tests/**/*.test.ts'] },
})
