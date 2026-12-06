import { createRoot, hydrateRoot } from 'react-dom/client'
import { useEffect } from 'react'
import '@fontsource-variable/manrope/wght.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'
import { Footer, Header } from './components'
import { Home } from './Home'
import { DetailPage } from './Details'
import { FullComparison } from './FieldworkComparison'

const pathname = location.pathname.replace(/\/index\.html$/, '/')
const path = pathname.endsWith('/') ? pathname : pathname + '/'

// Layer and criterion anchors are available on the homepage. Full notes live on /compare/.
if (path === '/' && /^#comparison-layer-[1-5]-note-\d+$/.test(location.hash)) {
  location.replace('/compare/' + location.hash)
}

// Preserve links into the previous, longer product tour.
const homeAliases = new Map([
  ['tools', 'brainoid'], ['action', 'brainoid'], ['models', 'ownership'],
  ['employees', 'practice'], ['autonomy', 'practice'],
  ['mind', 'closing'], ['evidence', 'practice'],
])

function App() {
  useEffect(() => {
    function scrollToSection(initial: boolean) {
      const id = location.hash.slice(1)
      if (!id) return
      const alias = path === '/' ? homeAliases.get(id) : undefined
      if (alias) history.replaceState(history.state, '', '#' + alias)
      if (initial || alias) document.getElementById(alias ?? id)?.scrollIntoView({ behavior: 'instant' })
    }
    const frame = requestAnimationFrame(() => scrollToSection(true))
    const onHashChange = () => scrollToSection(false)
    window.addEventListener('hashchange', onHashChange)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('hashchange', onHashChange)
    }
  }, [])
  if (path !== '/' && path !== '/compare/') return <DetailPage path={path}/>
  return <><Header path={path}/>{path === '/' ? <Home/>
    : <main id="main" style={{ paddingTop: 'var(--header)' }}><FullComparison/></main>}<Footer/></>
}

const root = document.getElementById('root')!
if (root.hasAttribute('data-prerendered')) hydrateRoot(root, <App/>)
else createRoot(root).render(<App/>)
