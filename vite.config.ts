import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { defineConfig } from 'vite'
import { FieldworkComparison, FullComparison } from './src/FieldworkComparison'
import { MeetingLayers } from './src/MeetingLayers'
import { HowItWorks } from './src/HowItWorks'
import { AppCaptureFigure } from './src/AppCaptureFigure'
import { appCaptures } from './src/app-captures'
import { Footer } from './src/components'

export default defineConfig({
  plugins: [{
    name: 'fieldwork-noscript',
    transformIndexHtml(html) {
      const withComparison = html
        .replace('<!-- full-comparison -->', () => renderToStaticMarkup(createElement(FullComparison)))
        .replace('<!-- meeting-layers -->', () => renderToStaticMarkup(createElement(MeetingLayers)))
        .replace('<!-- how-it-works -->', () => renderToStaticMarkup(createElement(HowItWorks)))
        .replace('<!-- fieldwork-comparison -->', () => renderToStaticMarkup(createElement(FieldworkComparison)))
        .replace('</noscript>', () => renderToStaticMarkup(createElement(Footer)) + '</noscript>')
      return withComparison.replace(/<!-- app-capture:([a-z]+) -->/g, (_, key: string) => {
        if (!Object.hasOwn(appCaptures, key)) throw new Error(`Unknown app capture: ${key}`)
        return renderToStaticMarkup(createElement(AppCaptureFigure, { name: key as keyof typeof appCaptures }))
      })
    },
  }],
  build: {
    rollupOptions: {
      input: ['index.html', 'product/index.html', 'research/index.html', 'founder/index.html', 'investors/index.html', 'contact/index.html', 'compare/index.html'].map((file) => resolve(file)),
    },
  },
})
