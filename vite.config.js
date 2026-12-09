import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Injects Vite-hashed build asset paths and a deterministic build hash
 * into dist/sw.js so the app shell works offline on the very first install.
 */
function swPrecachePlugin() {
  let outDir = 'dist'
  return {
    name: 'money-master-sw-precache',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir
    },
    writeBundle(_options, bundle) {
      const swPath = path.resolve(outDir, 'sw.js')
      if (!fs.existsSync(swPath)) return

      const assetUrls = Object.keys(bundle)
        .filter((fileName) => !fileName.endsWith('.map') && fileName !== 'index.html')
        .sort()
        .map((fileName) => `/${fileName.replace(/^\//, '')}`)

      const hash = crypto
        .createHash('sha256')
        .update(assetUrls.join('|'))
        .digest('hex')
        .slice(0, 10)

      let swSource = fs.readFileSync(swPath, 'utf8')
      swSource = swSource
        .replace(
          "const CACHE_NAME = 'money-master-v3'",
          `const CACHE_NAME = 'money-master-${hash}'`
        )
        .replace(
          'const BUILD_ASSETS = []',
          `const BUILD_ASSETS = ${JSON.stringify(assetUrls)}`
        )
      fs.writeFileSync(swPath, swSource, 'utf8')
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), swPrecachePlugin()],
})
