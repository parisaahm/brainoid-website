import { Arrow, ButtonLink } from './components'
import { links } from './content'
import type { ReactNode } from 'react'

type Entry = { id: string; title: string; body: ReactNode }
type Page = { label: string; title: ReactNode; deck: string; entries: Entry[]; cta?: ReactNode }

function Source({ href, children }: { href: string; children: ReactNode }) {
  return <a className="text-link" href={href}>{children}<Arrow/></a>
}

const pages: Record<string, Page> = {
  '/product/': {
    label: 'Product / Limited alpha',
    title: <>A memory <em>that stays with you.</em></>,
    deck: 'Brainoid IO connects notes, recordings, AI conversations and coding sessions in a workspace on your Mac. Auto-Memory curates the context you can reuse.',
    entries: [
      { id: 'library', title: 'Keep a library you own', body: <><p>Link Markdown notes, transcribe recordings locally, and keep AI chats alongside your work. Include the sources you want Auto-Memory to draw on. Your notes stay in plain files and you can export memory.</p><Source href={links.product + '#connected'}>Explore the workspace tools</Source></> },
      { id: 'memory', title: 'Bring relevant context to the next task', body: <><p>Auto-Memory curates and retrieves context from the workspace. You can switch between available local and cloud models without rebuilding that memory.</p><Source href={links.product + '#memory'}>Explore Auto-Memory</Source></> },
      { id: 'agents', title: 'Teach an AI Employee', body: <><p>With a supporting build and setup, an AI Employee can work in an isolated virtual computer with the knowledge of the active workspace and the tools and destinations you allow. Scheduled work needs a running employee.</p><Source href={links.product + '#employee'}>See the AI Employee setup</Source></> },
      { id: 'processing', title: 'Decide where requests run', body: <><p>The workspace and its memory live on your Mac. Local models can work offline after account setup and installation. Cloud models process requests and the context included with them off the device. Zero retention applies to designated routes only. Provider terms apply to proprietary models and connected services.</p><Source href={links.security}>Read Brainoid’s processing policy</Source></> },
      { id: 'access', title: 'Try the limited alpha', body: <><p>Brainoid lists alpha 0.0.1 for Apple silicon Macs running macOS 26 or later. Personal use is free. Optional cloud processing is billed separately.</p><div className="cta-row"><ButtonLink href={links.alpha}>Request alpha access</ButtonLink><ButtonLink href={links.pricing} secondary>See pricing</ButtonLink></div></> },
    ],
  },
  '/research/': {
    label: 'Research / Evidence',
    title: <>From research <em>to reality.</em></>,
    deck: 'Brainoid has reported early experiments in scientific discovery and a deployment at Timenix. The live solver lets you inspect a concrete result for yourself.',
    entries: [
      { id: 'solver', title: 'A co-scientist for graph search', body: <><p className="eyebrow evidence-tag">Experimental research · Public demo</p><p>Brainoid reports that an experimental AI Employee contributed to the planning, design and implementation of a Hamiltonian cycle solver alongside mathematicians and developers. A Hamiltonian cycle visits every vertex once before returning to its starting point.</p><div className="statline"><span><strong>1,002</strong> vertices in the reported example</span><span><strong>177,706</strong> solver steps reported for that graph</span></div><p>These are figures from Brainoid’s proof page for a single difficult instance. Its wider benchmark results are unpublished. The visual on the homepage is a schematic of a cycle.</p><Source href={links.demo}>Open the public solver demo</Source><Source href={links.proof + '#science'}>Read the research account</Source></> },
      { id: 'timenix', title: 'Timenix puts accumulated knowledge to work', body: <><p className="eyebrow evidence-tag">Reported deployment · Experimental build</p><p>Cambridge Judge Business School lists Timenix in its Accelerate Cambridge portfolio. Timenix builds tools to protect attention from digital distractions. Brainoid reports that the team uses experimental AI Employees for documentation, competitor analysis, UX testing and company operations.</p><p className="evidence-note"><strong>Internal estimate.</strong> Timenix estimates a 10–20× overall productivity gain. The team reported this estimate, and it has no independent benchmark attached.</p><Source href={links.timenix}>See the Cambridge Judge listing</Source><Source href={links.proof + '#companies'}>Read Brainoid’s Timenix case study</Source></> },
      { id: 'scope', title: 'What the evidence covers', body: <><p>The solver is a public demonstration. Timenix used experimental Brainoid deployments. The separately distributed Brainoid IO alpha has its own availability, setup and product boundaries.</p><Source href="/product/">Explore the current alpha</Source></> },
    ],
  },
  '/founder/': {
    label: 'Founder / Dr Pouya Baniasadi',
    title: <>A different way to think about <em>intelligence.</em></>,
    deck: 'Dr Pouya Baniasadi founded Brainoid. His work connects mathematical search, computational efficiency and the study of how brains learn.',
    entries: [
      { id: 'mathematics', title: 'The structure of hard problems', body: <><p>At Flinders University, Baniasadi worked on Hamiltonian cycles and co-authored research on cubic graphs. The Australian Mathematical Society lists him as a 2015 recipient of the A. F. Pillow Applied Mathematics Top-up Scholarship.</p><Source href={links.math}>Read the publication record</Source><Source href={links.award}>See the scholarship record</Source></> },
      { id: 'neuroscience', title: 'Learning from fewer observations', body: <><p>Baniasadi describes his Cambridge research as including a Bayesian model of how mice learn to discriminate visual stimuli, and an investigation of connections between aesthetic intuition and the brain’s computational efficiency.</p><Source href={links.founder}>Read his research profile</Source></> },
      { id: 'brainoid', title: 'Keep useful experience available', body: <><p>Brainoid brings a related question to everyday work. If a person or team has already built useful knowledge, how can an agent apply that experience to the next task? Brainoid IO makes an owned workspace the place where that context accumulates.</p><Source href={links.company}>See the company’s director listing</Source><Source href="/research/">Explore Brainoid’s experiments</Source></> },
    ],
    cta: <ButtonLink href="/contact/">Connect with the founder</ButtonLink>,
  },
  '/investors/': {
    label: 'Investors / Company brief',
    title: <>Intelligence <em>you can own.</em></>,
    deck: 'Brainoid starts with knowledge workers whose effectiveness depends on accumulated context. Its thesis is that this context should remain useful across tools, models and workflows.',
    entries: [
      { id: 'technology', title: 'Technology and differentiation', body: <><p>A local knowledge library and Auto-Memory maintain workspace context outside the selected model. Processing rules are set per workspace. Configured AI Employees can use retrieved context inside their own isolated environment.</p><Source href="/product/">See the architecture and product boundaries</Source></> },
      { id: 'market', title: 'Initial market', body: <><p>Brainoid targets founders, scientists, consultants and teams that repeatedly reconstruct context across meetings, notes and AI chats. Recurring research and operating workflows give these groups a practical reason to preserve and reuse what they know.</p><Source href="https://brainoid.io/enterprise">Explore Brainoid for organisations</Source></> },
      { id: 'business', title: 'Commercial model', body: <><p>Brainoid lists a free personal licence, an organisation licence at £195 per person per year, and a Premier offering for expert help with automation and AI Employee setup. Optional cloud AI processing is separate.</p><Source href={links.pricing}>Check current pricing</Source></> },
      { id: 'development', title: 'Product development and research', body: <><p>The public release is listed as a limited Mac alpha. A public solver demo and the company-reported Timenix deployment illustrate the research direction. The investor conversation can cover planned development and commercial milestones.</p><Source href="/research/">Review the evidence and its scope</Source></> },
      { id: 'team', title: 'Founder and company', body: <><p>Dr Pouya Baniasadi leads Brainoid. Brainoid Technologies Ltd is registered in the UK under company number 16778202.</p><Source href="/founder/">Meet Dr Pouya Baniasadi</Source><Source href={links.company}>See the Companies House record</Source></> },
    ],
    cta: <ButtonLink href="/contact/">Discuss Brainoid with the founder</ButtonLink>,
  },
  '/contact/': {
    label: 'Contact / Brainoid',
    title: <>Let’s talk about <em>what comes next.</em></>,
    deck: 'Connect with Brainoid about investment, a research collaboration or bringing persistent memory to your own work.',
    entries: [
      { id: 'founder', title: 'Connect with the founder', body: <><p>Start with Brainoid’s published contact address for founder and investor enquiries.</p><ButtonLink href={links.email + '?subject=For%20Dr%20Pouya%20Baniasadi%20%7C%20Brainoid'}>Email Brainoid</ButtonLink><Source href={links.founder}>Find Pouya on LinkedIn</Source></> },
      { id: 'early-access', title: 'Get early access', body: <><p>Apply through Brainoid’s official alpha programme for Apple silicon Macs.</p><ButtonLink href={links.alpha} secondary>Request alpha access</ButtonLink></> },
    ],
  },
}

export function Details({ path }: { path: string }) {
  const page = pages[path]
  if (!page) return <main id="main" className="detail"><h1>Page unavailable</h1><ButtonLink href="/">Return to Brainoid</ButtonLink></main>
  return <main id="main" className="detail">
    <div className="detail-hero">
      <p className="eyebrow"><span className="index-light"/>{page.label}</p>
      <h1>{page.title}</h1><p className="detail-deck">{page.deck}</p>
      {page.cta}
    </div>
    <div className="detail-grid">
      <nav aria-label="On this page" className="detail-index">
        {page.entries.map(({ id, title }, i) => <a key={id} href={'#' + id}><span>{String(i + 1).padStart(2, '0')}</span>{title}</a>)}
      </nav>
      <div>
        {page.entries.map(({ id, title, body }) => <section id={id} key={id} className="detail-entry"><h2>{title}</h2>{body}</section>)}
        <a className="text-link return-link" href="/">Return to the experience <Arrow/></a>
      </div>
    </div>
  </main>
}
