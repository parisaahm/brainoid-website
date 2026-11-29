import { createRoot } from 'react-dom/client'
import { useEffect } from 'react'
import '@fontsource-variable/manrope/wght.css'
import '@fontsource-variable/newsreader/wght-italic.css'
import './style.css'
import { Footer, Header } from './components'
import { Home } from './Home'
import { Details } from './Details'

const pathname = location.pathname.replace(/\/index\.html$/, '/')
const path = pathname.endsWith('/') ? pathname : pathname + '/'

function App() {
  useEffect(() => {
    const id = location.hash.slice(1)
    if (!id) return
    const frame = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'instant' }))
    return () => cancelAnimationFrame(frame)
  }, [])
  return <><Header path={path}/>{path === '/' ? <Home/> : <Details path={path}/>}<Footer/></>
}

createRoot(document.getElementById('root')!).render(<App/>)
