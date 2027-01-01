import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const packageInfo = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string }
const appBuildId = process.env.GIT_COMMIT || 'local'

function listFiles(root: string, relative = ''): string[] {
  return readdirSync(path.join(root, relative), { withFileTypes: true }).flatMap((entry) => {
    const child = relative ? relative + '/' + entry.name : entry.name
    if (entry.isDirectory()) return listFiles(root, child)
    if (!entry.isFile()) throw new Error('Tipo de arquivo não suportado no build: ' + child)
    return child === 'sw.js' ? [] : [child]
  })
}

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'version-service-worker',
      apply: 'build',
      enforce: 'post',
      closeBundle() {
        const output = fileURLToPath(new URL('../public/', import.meta.url));
        const source = readFileSync(new URL('./public/sw.js', import.meta.url), 'utf8');
        const pattern = /^const CACHE_NAME = (['"])[^'"\r\n]*\1;/gm;
        if ([...source.matchAll(pattern)].length !== 1) {
          throw new Error('Esperada exatamente uma declaração const CACHE_NAME no Service Worker');
        }

        const hash = createHash('sha256');
        hash.update('v' + packageInfo.version);
        hash.update(source);
        for (const file of listFiles(output).sort()) {
          const content = readFileSync(path.join(output, file));
          hash.update(Buffer.byteLength(file).toString() + ':' + file);
          hash.update(':' + content.length + ':');
          hash.update(content);
        }

        const digest = hash.digest('hex').slice(0, 12);
        const cacheName = 'bank-v4-' + packageInfo.version + '-' + digest;
        const serviceWorker = source
          .replace(pattern, () => "const CACHE_NAME = '" + cacheName + "';")
          .replaceAll('__APP_BUILD_ID__', digest);
        writeFileSync(path.join(output, 'sw.js'), serviceWorker);
        console.log('Service Worker: ' + cacheName);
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
