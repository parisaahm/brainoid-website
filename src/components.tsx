import { useEffect, useRef, useState, type ReactNode } from 'react'
import { links } from './content'

export function Arrow({ down = false }: { down?: boolean }) {
  return (
    <svg
      className="arrow"
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      aria-hidden="true"
    >
      <path d={down ? 'M8 2v12m-4-4 4 4 4-4' : 'M3 13 13 3M5 3h8v8'} />
    </svg>
  )
}
export function ButtonLink({
  href,
  children,
  secondary = false,
}: {
  href: string
  children: ReactNode
  secondary?: boolean
}) {
  return (
    <a className={'button-link' + (secondary ? ' secondary' : '')} href={href}>
      {children}
      <Arrow />
    </a>
  )
}
export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="text-link" href={href}>
      {children}
      <Arrow />
    </a>
  )
}
function Brand() {
  return (
    <a className="brand" href="/" aria-label="Brainoid IO home">
      <img src="/brainoid-logo.png" alt="" width="34" height="34" />
      Brainoid IO
    </a>
  )
}
const nav = [
  ['/product/', 'Product'],
  ['/proof/', 'Proof'],
  ['/idea/', 'Why it matters'],
  ['/investors/', 'Investors'],
  ['/security/', 'Security'],
  ['/pricing/', 'Pricing'],
]
export function Header({ path }: { path: string }) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    function close(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [open])
  return (
    <header className="header">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Brand />
      <button
        className="menu"
        ref={trigger}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="primary-nav"
      >
        {open ? 'Close' : 'Menu'} <span aria-hidden="true">{open ? '−' : '+'}</span>
      </button>
      <nav id="primary-nav" className="main-nav" data-open={open} aria-label="Main navigation">
        {nav.map(([url, name]) => (
          <a key={url} href={url} aria-current={path === url ? 'page' : undefined}>
            {name}
          </a>
        ))}
      </nav>
      <a className="header-cta" href={links.alpha}>
        Request access <Arrow />
      </a>
    </header>
  )
}
export function Footer() {
  return (
    <footer>
      <div className="footer-main">
        <Brand />
        <nav aria-label="Footer navigation">
          {[...nav, ['/enterprise/', 'For organisations'], [links.alpha, 'Alpha access']].map(
            ([url, name]) => (
              <a key={url} href={url}>
                {name}
              </a>
            ),
          )}
        </nav>
      </div>
      <div className="footer-meta">
        <span>© Brainoid Technologies Ltd</span>
        <div>
          {[
            ['user-agreement', 'User agreement'],
            ['privacy-agreement', 'Privacy agreement'],
            ['privacy', 'Website privacy'],
            ['terms', 'Terms'],
            ['licence', 'Licence'],
            ['trademarks', 'Trademarks'],
          ].map(([url, name]) => (
            <a key={url} href={'https://brainoid.io/legal/' + url}>
              {name}
            </a>
          ))}
        </div>
      </div>
    </footer>
  )
}
export function Choices({
  items,
  active,
  select,
  label,
}: {
  items: readonly string[]
  active: number
  select: (i: number) => void
  label: string
}) {
  return (
    <div className="choices" role="group" aria-label={label}>
      {items.map((name, i) => (
        <button type="button" key={name} onClick={() => select(i)} aria-pressed={active === i}>
          {name}
        </button>
      ))}
    </div>
  )
}
