import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import webExtension from 'vite-plugin-web-extension'
import { resolve } from 'path'

export default defineConfig({
  root: __dirname,
  plugins: [
    react(),
    webExtension({
      manifest: resolve(__dirname, 'manifest.json'),
      additionalInputs: ['src/sidebar/index.html'],
      disableAutoLaunch: true,
    }),
  ],
  build: {
    outDir: resolve(
      __dirname,
      '../safari-extension/ArticleDescriber/ArticleDescriber Extension/Resources'
    ),
    emptyOutDir: true,
  },
})
