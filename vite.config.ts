import { relative, resolve, sep } from 'node:path'
import { readFileSync } from 'node:fs'
import { createElement, Fragment } from 'react'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import { defineConfig, type HtmlTagDescriptor } from 'vite'
import { FieldworkComparison, FullComparison } from './src/FieldworkComparison'
import { MeetingLayers } from './src/MeetingLayers'
import { HowItWorks } from './src/HowItWorks'
import { AppCaptureFigure } from './src/AppCaptureFigure'
import { appCaptures } from './src/app-captures'
import { Footer, Header } from './src/components'
import { Home } from './src/Home'
import { DetailPage, detailPaths } from './src/Details'

const htmlPages = ['index.html', 'product/index.html', 'research/index.html', 'founder/index.html', 'investors/index.html', 'contact/index.html', 'compare/index.html']

function configuredProductionOrigin() {
  const value = process.env.BRAINOID_PRODUCTION_ORIGIN?.trim()
  if (!value) return undefined
  const url = new URL(value)
  if (!['http:', 'https:'].includes(url.protocol) || url.href !== `${url.origin}/`) {
    throw new Error('BRAINOID_PRODUCTION_ORIGIN must be an HTTP(S) origin without a path, query or fragment.')
  }
  return url.origin
}

const productionOrigin = configuredProductionOrigin()

function socialMetadata(html: string, path: string): HtmlTagDescriptor[] {
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1]
  const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1]
  if (!title || !description) return []
  const tags: HtmlTagDescriptor[] = [
    { tag: 'meta', attrs: { property: 'og:type', content: 'website' } },
    { tag: 'meta', attrs: { property: 'og:site_name', content: 'Brainoid IO' } },
    { tag: 'meta', attrs: { property: 'og:title', content: title } },
    { tag: 'meta', attrs: { property: 'og:description', content: description } },
  ]
  if (productionOrigin) {
    const canonicalUrl = new URL(path, productionOrigin).href
    tags.push(
      { tag: 'link', attrs: { rel: 'canonical', href: canonicalUrl } },
      { tag: 'meta', attrs: { property: 'og:url', content: canonicalUrl } },
      { tag: 'meta', attrs: { property: 'og:image', content: new URL('/brainoid-logo.png', productionOrigin).href } },
      { tag: 'meta', attrs: { property: 'og:image:alt', content: 'Brainoid IO' } },
    )
  }
  return tags
}

export default defineConfig(({ command }) => ({
  plugins: [{
    name: 'brainoid-page-html',
    transformIndexHtml(html, context) {
      const file = relative(process.cwd(), context.filename).split(sep).join('/')
      if (!htmlPages.includes(file)) return html
      const path = '/' + file.replace(/index\.html$/, '')
      const tags = socialMetadata(html, path)
      if (command === 'serve' && (detailPaths.includes(path) || path === '/')) {
        tags.push({ tag: 'link', attrs: { rel: 'stylesheet', href: '/src/style.css' } })
      }
      if (detailPaths.includes(path)) {
        const detail = renderToString(createElement(DetailPage, { path }))
        return { html: html.replace('<div id="root"></div>', () => `<div id="root" data-prerendered>${detail}</div>`), tags }
      }
      const withComparison = html
        .replace('<!-- full-comparison -->', () => renderToStaticMarkup(createElement(FullComparison)))
        .replace('<!-- meeting-layers -->', () => renderToStaticMarkup(createElement(MeetingLayers)))
        .replace('<!-- how-it-works -->', () => renderToStaticMarkup(createElement(HowItWorks)))
        .replace('<!-- fieldwork-comparison -->', () => renderToStaticMarkup(createElement(FieldworkComparison)))
        .replace('</noscript>', () => renderToStaticMarkup(createElement(Footer)) + '</noscript>')
      const fallback = withComparison.replace(/<!-- app-capture:([a-z]+) -->/g, (_, key: string) => {
        if (!Object.hasOwn(appCaptures, key)) throw new Error(`Unknown app capture: ${key}`)
        return renderToStaticMarkup(createElement(AppCaptureFigure, { name: key as keyof typeof appCaptures }))
      })
      if (path === '/') {
        const landing = renderToString(createElement(Fragment, null,
          createElement(Header, { path }), createElement(Home, { interactive: false })))
        return { html: fallback.replace('<div id="root"></div>', () => `<div id="root" data-prerendered>${landing}</div>`), tags }
      }
      return { html: fallback, tags }
    },
  }, {
    name: 'brainoid-site-entry',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        // Keep the browser's preload discovery and the script-free stylesheet path.
        const withStyles = html.replace(/<head>[\s\S]*?<\/head>/, head => {
          const originals: string[] = []
          const preloads = head.replace(/<link\b[^>]*\brel="stylesheet"[^>]*>/g, link => {
            originals.push(link)
            return link.replace('rel="stylesheet"', 'rel="preload" as="style" data-entry-style')
          })
          return preloads.replace('</head>', () => `<noscript>${originals.join('\n')}</noscript>\n</head>`)
        })
        const entry = readFileSync(new URL('./src/site-entry.html', import.meta.url), 'utf8')
        return withStyles.replace('<body>', () => `<body>\n${entry}`)
      },
    },
  }],
  build: {
    rollupOptions: {
      input: htmlPages.map((file) => resolve(file)),
    },
  },
}))
