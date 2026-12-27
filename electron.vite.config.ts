import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'

export default defineConfig({
  main: {},
  // A sandboxed Electron preload needs a single CommonJS file.
  preload: {
    build: {
      rolldownOptions: { output: { format: 'cjs', entryFileNames: 'index.cjs' } }
    }
  },
  renderer: {
    plugins: [react()],
    server: {
      host: '127.0.0.1',
      fs: { allow: [resolve('src'), resolve('node_modules')] },
      headers: {
        // React's development refresh needs a local socket and inline preamble.
        'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws://127.0.0.1:*; frame-ancestors 'none'; object-src 'none'"
      }
    },
    build: { minify: true }
  }
})
