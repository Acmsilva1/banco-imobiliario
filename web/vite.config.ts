import { readFileSync, writeFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const packageInfo = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string }
const appBuildId = process.env.GIT_COMMIT || 'local'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'version-service-worker',
      apply: 'build',
      enforce: 'post',
      closeBundle() {
        const serviceWorker = readFileSync(new URL('./public/sw.js', import.meta.url), 'utf8');
        writeFileSync(new URL('../public/sw.js', import.meta.url), serviceWorker.replaceAll('__APP_BUILD_ID__', appBuildId));
      }
    }
  ],
  define: {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(packageInfo.version),
    'import.meta.env.VITE_APP_BUILD_ID': JSON.stringify(appBuildId)
  },
  server: {
    port: 5181,
    strictPort: true,
    proxy: {
      '/api': 'http://127.0.0.1:3000',
      '/healthz': 'http://127.0.0.1:3000',
      '/socket.io': { target: 'http://127.0.0.1:3000', ws: true }
    }
  },
  build: {
    outDir: '../public',
    emptyOutDir: true
  }
})
