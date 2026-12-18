import { weeklyEditions } from './weekly.config'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'

function offlineCollection(): Plugin {
  return {
    name: 'vitra-offline-collection',
    apply: 'build',
    writeBundle({ dir }) {
      if (!dir) return
      // Keep the original artwork, fonts and superseded sound in source control only.
      // Use an exact list so future icons and additional collections are not removed.
      for (const file of ['koi.png', 'kelebek.png', 'Atelier.ttf', 'Jost.ttf', 'uyanis.mp3']) {
        rmSync(join(dir, 'assets', file), { force: true })
      }
      // Include the actual output, including lazy chunks and public/ assets. Licensing
      // documents remain deployed, but aren't needed when playing offline.
      const files = readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'))
        .filter(
          (path) =>
            !path.startsWith('weekly/') && path !== 'sw.js' && !/\.(map|txt|md)$/i.test(path),
        )
        .sort()
        .map((path) => {
          const data = readFileSync(join(dir, path))
          const integrity = 'sha256-' + createHash('sha256').update(data).digest('base64')
          return { path, bytes: data.length, integrity }
        })
      const worker = readFileSync(new URL('./sw.js', import.meta.url), 'utf8')
      const version = createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0, 20)
      // Bundle the exact, very small HTML shell with its matching asset list.
      // A hosting proxy can inject its own markup into a separately requested index.
      const shell = readFileSync(join(dir, 'index.html'), 'utf8')
      const pack = JSON.stringify({ id: 'isigin-izinde', version, files, shell })
      writeFileSync(join(dir, 'sw.js'), 'self.VITRA_PACK = ' + pack + '\n' + worker)
    },
  }
}

export default defineConfig({
  plugins: [react(), weeklyEditions(), offlineCollection()],
  define: { __VERSION__: JSON.stringify(process.env.npm_package_version ?? 'dev') },
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'armillary-engine'
          if (id.includes('/node_modules/')) return 'react'
          if (/\/domain\/(level|baykus|hayat|sinek|tilki|tavus|koi)\.ts$/.test(id))
            return 'isigin-izinde'
        },
      },
    },
  },
  test: { include: ['tests/**/*.test.ts'] },
})
