import type { ReactNode } from 'react'
import { chapters, links } from './content'

export function Arrow({ down = false }: { down?: boolean }) {
  return <svg className="arrow" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.2">
    {down ? <path d="M8 2.5v11m-4-4 4 4 4-4" /> : <path d="M3 13 13 3M5 3h8v8" />}
  </svg>
}
function BrandLink({ name = 'Brainoid' }: { name?: string }) {
  return <a href="/" className="wordmark" aria-label={`${name} home`}>
    <img className="wordmark-icon" src="/brainoid-logo.png" width="36" height="36" alt=""/>
    {name}
  </a>
}
export function Header({ path }: { path: string }) {
  const sections = [['/product/', 'Product'], ['/research/', 'Research'], ['/founder/', 'Vision'], ['/investors/', 'Investors']]
  return <header className="header">
    <a href="#main" className="skip">Skip to content</a>
    <BrandLink name="Brainoid IO"/>
    <nav aria-label="Main navigation" className="main-nav">
      {sections.map(([url, name]) => <a key={url} href={url} aria-current={path === url ? 'page' : undefined}>{name}</a>)}
    </nav>
    <a className="contact-link" href="/contact/">Get in touch <Arrow/></a>
  </header>
}
export function Footer() {
  return <footer className="footer">
    <BrandLink/>
    <nav aria-label="Footer navigation">
      <a href="/product/">Product</a><a href="/research/">Research</a><a href="/founder/">Vision</a><a href="/investors/">Investors</a><a href="/contact/">Contact</a>
    </nav>
    <div className="footer-meta"><span>© Brainoid Technologies Ltd</span><a href={links.security}>Product privacy <Arrow/></a></div>
  </footer>
}
export function ButtonLink({ href, children, secondary = false }: { href: string; children: ReactNode; secondary?: boolean }) {
  return <a className={'button-link' + (secondary ? ' secondary' : '')} href={href}>{children}<Arrow/></a>
}
export function SceneIndex({ index }: { index: number }) {
  return <p className="eyebrow"><span className="index-light" />{String(index + 1).padStart(2, '0')} <span className="mono-slash">/</span> {chapters[index][1]}</p>
}
