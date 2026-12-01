import { Arrow, ButtonLink } from './components'
import { links } from './content'
import { TOUR_ASSETS, tourAsset } from './knowledge'
import type { ReactNode } from 'react'

type Entry = { id: string; title: string; body: ReactNode }
type Page = { label: string; title: ReactNode; deck: string; entries: Entry[]; cta?: ReactNode }

function Source({ href, children }: { href: string; children: ReactNode }) {
  return <a className="text-link" href={href}>{children}<Arrow/></a>
}

function TourView({ name }: { name: keyof typeof TOUR_ASSETS }) {
  return <figure className="tour-view">
    <a href={tourAsset(name)}><img src={tourAsset(name)} alt={TOUR_ASSETS[name]} loading="lazy" decoding="async"/></a>
    <figcaption>Fieldwork · Official illustrative app view</figcaption>
  </figure>
}
const pages: Record<string, Page> = {
  '/product/': {
    label: 'Product / Limited alpha',
    title: <>A memory <em>that stays with you.</em></>,
    deck: 'Keep your project’s notes, recordings and AI conversations together on your Mac. Auto-Memory retrieves relevant context for Chat and for AI Employees you configure.',
    entries: [
      { id: 'library', title: 'Library of Knowledge', body: <><p>Link Markdown notes, transcribe recordings locally, and keep AI chats alongside your work. Optional Brainoid Code adds its session history. Include the sources you want Auto-Memory to draw on.</p><TourView name="notes"/><Source href={links.product + '#connected'}>Explore the workspace tools</Source><Source href={links.compare}>See Brainoid’s comparison with other tools</Source></> },
      { id: 'memory', title: 'Knowledge Curator and Librarian', body: <><p>Auto-Memory connects material from included sources. Recall a topic and inspect its sources, capture information, revise what the workspace remembers or review what to forget. Your original notes remain distinct from your memory, which you can export.</p><TourView name="memory"/><Source href={links.product + '#memory'}>Explore Auto-Memory</Source></> },
      { id: 'processing', title: 'Your Choice of Model', body: <><p>Choose local AI, designated zero-retention routes, proprietary cloud models or a supported subscription within your workspace rules. Cloud models process the request and included context off the device. Retention depends on the route. Model changes leave the workspace memory in place.</p><Source href={links.security}>Read the processing policy</Source></> },
      { id: 'reactive', title: 'Reactive AI', body: <><p>Ask about a project in Chat with memory enabled. Fieldwork illustrates how a project brief and meeting notes inform a response. Optional Brainoid Code can work with repositories and coding agents.</p><TourView name="chat"/><Source href={links.product + '#chat'}>Read the official Chat guide</Source></> },
      { id: 'agents', title: 'Autonomous AI', body: <><p>With a supporting build and setup, an AI Employee works in an isolated virtual computer with the active workspace knowledge and the tools and destinations you allow. Teach a routine, review drafts and retain corrections for later attempts. Scheduled work needs a running employee.</p><TourView name="employee"/><Source href={links.product + '#teaching'}>Read the teaching guide</Source></> },
      { id: 'access', title: 'Try the limited alpha', body: <><p>Brainoid lists alpha 0.0.1 for Apple silicon Macs running macOS 26 or later. Personal use is free. Optional cloud processing costs extra. Capability depends on the build and setup. Brainoid lists Team and Automation Studio as planned additions.</p><div className="cta-row"><ButtonLink href={links.alpha}>Request alpha access</ButtonLink><ButtonLink href={links.pricing} secondary>See pricing</ButtonLink></div><Source href={links.product + '#start'}>Read the getting-started guide</Source></> },
    ],
  },
  '/research/': {
    label: 'Research / Evidence',
    title: <>From research <em>to reality.</em></>,
    deck: 'Brainoid reports that an experimental AI Employee helped design a graph-search algorithm. You can try the live solver and read how Timenix applied related experimental builds to its own work.',
    entries: [
      { id: 'solver', title: 'A co-scientist for graph search', body: <><p className="eyebrow evidence-tag">Experimental research · Public demo</p><p>Brainoid reports that an experimental AI Employee contributed to the planning, design and implementation of a Hamiltonian cycle solver alongside mathematicians and developers. A Hamiltonian cycle visits every vertex once before returning to its starting point.</p><div className="statline"><span><strong>1,002</strong> vertices in the reported example</span><span><strong>177,706</strong> solver steps reported for that graph</span></div><p>These are figures from Brainoid’s proof page for a single difficult instance. Its wider benchmark results are unpublished.</p><Source href={links.demo}>Open the public solver demo</Source><Source href={links.proof + '#science'}>Read the research account</Source></> },
      { id: 'timenix', title: 'Timenix puts accumulated knowledge to work', body: <><p className="eyebrow evidence-tag">Reported deployment · Experimental builds</p><p>Timenix builds tools to protect attention from digital distractions. Brainoid reports that the team uses experimental AI Employees for documentation, competitor analysis, UX testing and company operations.</p><p className="evidence-note"><strong>Internal estimate.</strong> Timenix estimates a 10–20× overall productivity gain. The figure describes the team’s own experience.</p><Source href={links.proof + '#companies'}>Read Brainoid’s Timenix case study</Source></> },
      { id: 'scope', title: 'What the evidence covers', body: <><p>The solver is a public demonstration. Timenix used experimental Brainoid deployments. The separately distributed Brainoid IO alpha has its own availability, setup and product boundaries.</p><Source href="/product/">Explore the current alpha</Source></> },
    ],
  },
  '/founder/': {
    label: 'Company vision / Research',
    title: <>A different way to think about <em>intelligence.</em></>,
    deck: 'Brainoid’s approach starts with the knowledge you have already built. It lives in a workspace you control, and you can teach an AI Employee a process, review its work and keep the corrections.',
    entries: [
      { id: 'ownership', title: 'Own the context you build', body: <><p>Models and services change. Brainoid brings your files and accumulated memory into a workspace you control, so you can reuse them with permitted models as your work evolves.</p><Source href={links.idea}>Read Brainoid’s ownership philosophy</Source></> },
      { id: 'science', title: 'Put existing expertise to work', body: <><p>In Brainoid’s Hamiltonian cycle experiment, an AI Employee started from the documentation and knowledge of mathematicians and developers. The team reports using iterative trials and corrections to refine the solver.</p><Source href={links.proof + '#science'}>Read the experimental account</Source></> },
      { id: 'brainoid', title: 'Build knowledge through practice', body: <><p>Use accumulated sources to answer questions. Teach an AI Employee a procedure and refine it through supervised attempts.</p><Source href={links.product + '#teaching'}>See how the product supports teaching a routine</Source></> },
    ],
    cta: <ButtonLink href="/contact/">Contact Brainoid</ButtonLink>,
  },
  '/investors/': {
    label: 'Investors / Company brief',
    title: <>Intelligence <em>you can own.</em></>,
    deck: 'Brainoid IO brings a Mac-based knowledge library, reusable memory, model choice, Chat and configured AI Employees into one app for people whose work depends on what they know.',
    entries: [
      { id: 'technology', title: 'Technology and differentiation', body: <><p>A local knowledge library and Auto-Memory maintain workspace context outside the selected model. Processing rules are set per workspace. Configured AI Employees can use retrieved context inside their own isolated environment.</p><Source href="/product/">See the architecture and product boundaries</Source></> },
      { id: 'market', title: 'Individual and organisational use', body: <><p>Brainoid offers free personal use to individuals, including students and people working for themselves. Organisations can license the app for teams and get help adopting AI workflows.</p><Source href={links.enterprise}>Explore Brainoid for organisations</Source></> },
      { id: 'business', title: 'Commercial model', body: <><p>Brainoid lists a free personal licence, an organisation licence at £195 per person per year, and a Premier offering for expert help with automation and AI Employee setup. Optional cloud AI processing is separate.</p><Source href={links.pricing}>Check current pricing</Source></> },
      { id: 'development', title: 'Product development and research', body: <><p>The public release is listed as a limited Mac alpha. A public solver demo and the company-reported Timenix deployment illustrate the research direction. Brainoid lists Team and Automation Studio as planned additions.</p><Source href="/research/">Review the evidence and its scope</Source></> },
      { id: 'team', title: 'Company vision', body: <><p>Brainoid aims to let people and teams own accumulated knowledge and use it to develop their own workflows.</p><Source href="/founder/">Explore the thinking behind Brainoid</Source></> },
    ],
    cta: <ButtonLink href="/contact/">Contact Brainoid</ButtonLink>,
  },
  '/contact/': {
    label: 'Contact / Brainoid',
    title: <>Let’s talk about <em>what comes next.</em></>,
    deck: 'Contact Brainoid about using Brainoid IO in your organisation, or request limited alpha access to try it on your Mac.',
    entries: [
      { id: 'founder', title: 'Email Brainoid', body: <><p>Use Brainoid’s published company address.</p><ButtonLink href={links.email}>contact@brainoid.co.uk</ButtonLink><Source href={links.enterprise}>Organisational enquiries</Source></> },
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
