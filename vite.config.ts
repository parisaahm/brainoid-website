import { resolve } from 'node:path'
import { defineConfig } from 'vite'

const paths = [
  '',
  'product',
  'proof',
  'idea',
  'investors',
  'security',
  'pricing',
  'enterprise',
  'research',
  'founder',
  'contact',
]
export default defineConfig({
  build: { rollupOptions: { input: paths.map((path) => resolve(path, 'index.html')) } },
})
