import type { ReactNode } from 'react'
import { links, origin } from './content'

const footerGroups = [
  { title: 'Own Your Intelligence', items: [
    ['Why it matters', links.idea],
    ['Proof', links.proof],
    ['Getting started', links.product + '#start'],
  ] },
  { title: 'Brainoid IO', items: [
    ['Product', links.product],
    ['Security', links.security],
    ['Limited alpha', links.alpha],
    ['Pricing', links.pricing],
    ['For organisations', links.enterprise],
  ] },
  { title: 'Legal', items: [
    ['User Agreement', origin + '/legal/user-agreement'],
    ['Privacy Agreement', origin + '/legal/privacy-agreement'],
    ['Website privacy', origin + '/legal/privacy'],
    ['Terms and Conditions', origin + '/legal/terms'],
    ['Licence', origin + '/legal/licence'],
    ['Trademarks', origin + '/legal/trademarks'],
  ] },
] as const

export function Arrow({ down = false }: { down?: boolean }) {
  return <svg className="arrow" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.2">
    {down ? <path d="M8 2.5v11m-4-4 4 4 4-4" /> : <path d="M3 13 13 3M5 3h8v8" />}
  </svg>
}
function BrandLink() {
  return <a href="/" className="wordmark" aria-label="Brainoid IO home">
    <img className="wordmark-icon" src="/brainoid-logo.png" width="36" height="36" alt=""/>
    Brainoid IO
  </a>
}
export function Header({ path }: { path: string }) {
  const sections = [['/product/', 'Product'], ['/research/', 'Research'], ['/founder/', 'Vision'], ['/investors/', 'Investors']]
  return <header className="header">
    <a href="#main" className="skip">Skip to content</a>
    <BrandLink/>
    <nav aria-label="Main navigation" className="main-nav">
      {sections.map(([url, name]) => <a key={url} href={url} aria-current={path === url ? 'page' : undefined}>{name}</a>)}
    </nav>
    <a className="contact-link" href="/contact/">Get in touch <Arrow/></a>
  </header>
}
export function Footer() {
  return <footer className="footer">
    <div className="footer-inner footer-main">
      <div className="footer-brand">
        <a className="footer-brand-title" href="/">
          <img src="/brainoid-logo.png" alt="" width="36" height="36" loading="lazy"/>
          <span>Own Your <em>Intelligence</em></span>
        </a>
        <p className="footer-brand-app">Made real by Brainoid™ IO, for Mac.</p>
        <p className="footer-privacy-note">This site runs no analytics and loads nothing from third parties.</p>
      </div>
      <div className="footer-links">
        {footerGroups.map(({ title, items }) => <nav key={title} className="footer-nav" aria-label={title}>
          <h2>{title}</h2>
          <ul>
            {items.map(([label, href]) => <li key={href}><a href={href}>{label}</a></li>)}
          </ul>
        </nav>)}
      </div>
    </div>
    <div className="footer-meta">
      <p className="footer-inner">© 2026 Brainoid Technologies Ltd. Brainoid™ is a trademark of Brainoid Technologies Ltd.</p>
    </div>
  </footer>
}
export function ButtonLink({ href, children, secondary = false }: { href: string; children: ReactNode; secondary?: boolean }) {
  return <a className={'button-link' + (secondary ? ' secondary' : '')} href={href}>{children}<Arrow/></a>
}
