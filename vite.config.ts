import { resolve } from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    rollupOptions: {
      input: ['index.html', 'product/index.html', 'research/index.html', 'founder/index.html', 'investors/index.html', 'contact/index.html'].map((file) => resolve(file)),
    },
  },
})
