import { Arrow, ButtonLink, Footer, Header } from './components'
import { links } from './content'
import { AppCaptureFigure } from './AppCaptureFigure'
import type { ReactNode } from 'react'

type Entry = { id: string; title: string; body: ReactNode }
type Page = { label: string; title: ReactNode; deck: string; entries: Entry[]; cta?: ReactNode; introCapture?: ReactNode }

function Source({ href, children }: { href: string; children: ReactNode }) {
  return <a className="text-link" href={href}>{children}<Arrow/></a>
}

const pages: Record<string, Page> = {
  '/product/': {
    label: 'Product / Limited alpha',
    title: <>A memory <em>that stays with you.</em></>,
    deck: 'Keep your project’s notes, recordings and AI conversations together on your Mac. Auto-Memory retrieves relevant context for Chat and for AI Employees you configure.',
    introCapture: <AppCaptureFigure name="memory" priority/>,
    entries: [
      { id: 'library', title: 'Library of Knowledge', body: <><p>Link Markdown notes, transcribe recordings locally, and keep AI chats alongside your work. Optional Brainoid Code adds its session history. Include the sources you want Auto-Memory to draw on.</p><AppCaptureFigure name="notes"/><Source href={links.product + '#connected'}>Explore the workspace tools</Source><Source href={links.compare}>See Brainoid’s comparison with other tools</Source></> },
      { id: 'memory', title: 'Knowledge Curator and Librarian', body: <><p>Auto-Memory connects material from included sources. Recall a topic and inspect its sources, capture information, revise what the workspace remembers or review what to forget. Your original notes remain distinct from your memory, which you can export.</p><Source href={links.product + '#memory'}>Explore Auto-Memory</Source></> },
      { id: 'processing', title: 'Your Choice of Model', body: <><p>Choose local AI, designated zero-retention routes, proprietary cloud models or a supported subscription within your workspace rules. Cloud models process the request and included context off the device. Retention depends on the route. Model changes leave the workspace memory in place.</p><Source href={links.security}>Read the processing policy</Source></> },
      { id: 'reactive', title: 'Reactive AI', body: <><p>Ask about a project in Chat with memory enabled. The memory access setting controls whether Chat can consult the workspace before it replies. Optional Brainoid Code can work with repositories and coding agents.</p><AppCaptureFigure name="chat"/><Source href={links.product + '#chat'}>Read the official Chat guide</Source></> },
      { id: 'agents', title: 'Autonomous AI', body: <><p>With a supporting build and setup, an AI Employee works in an isolated virtual computer with the active workspace knowledge and the tools and destinations you allow. Teach a routine, review drafts and retain corrections for later attempts. Scheduled work needs a running employee. Continuous monitoring requires an always-on deployment and the relevant connections.</p><AppCaptureFigure name="employee"/><Source href={links.product + '#teaching'}>Read the teaching guide</Source></> },
      { id: 'access', title: 'Try the limited alpha', body: <><p>Brainoid lists alpha 0.0.1 for Apple silicon Macs running macOS 26 or later. A free Brainoid account is required for the alpha. Personal use is free. Optional cloud processing costs extra. Capability depends on the build and setup. Brainoid lists Team and Automation Studio as planned additions.</p><div className="cta-row"><ButtonLink href={links.alpha}>Request alpha access</ButtonLink><ButtonLink href={links.pricing} secondary>See pricing</ButtonLink></div><Source href={links.product + '#start'}>Read the getting-started guide</Source></> },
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
      { id: 'brainoid', title: 'Build knowledge through practice', body: <><p>Use accumulated sources to answer questions. With a supporting build and setup, teach an AI Employee a procedure and refine it through supervised attempts.</p><Source href={links.product + '#teaching'}>See how the product supports teaching a routine</Source></> },
    ],
    cta: <ButtonLink href="/contact/">Contact Brainoid</ButtonLink>,
  },
  '/investors/': {
    label: 'Investors / Company brief',
    title: <>One project memory <em>across AI models.</em></>,
    deck: 'Brainoid IO is a Mac app in limited alpha. Notes, recordings and AI conversations share one workspace. Its memory stays in place when you change models.',
    entries: [
      { id: 'market', title: 'From a memory topic to its source', body: <>
        <p>In Brainoid Memory, the topic “The active Workspace is the knowledge boundary” lists “Workspace boundary notes” as its source. Beside the source is the “Open in Notes” link.</p>
        <AppCaptureFigure name="memory"/>
        <Source href={links.product + '#memory'}>Read the Auto-Memory guide</Source>
      </> },
      { id: 'technology', title: 'What stays when you switch models', body: <>
        <p>Brainoid keeps the files and their memory in the workspace on the Mac. A local model can answer there. If you use an allowed cloud model, its provider processes the request and included context. Retention depends on the processing route.</p>
        <Source href={links.security + '#processing'}>See the model and processing options</Source>
      </> },
      { id: 'development', title: 'Alpha availability', body: <>
        <p>The limited alpha runs on Apple silicon Macs with macOS 26 or later. It brings notes, recordings and Chat into one workspace. AI Employees require a supporting build and setup. Team and Automation Studio are planned additions.</p>
        <Source href={links.alpha}>Check alpha requirements and availability</Source>
      </> },
      { id: 'evidence', title: 'Two places to examine the work', body: <>
        <p><strong>A reported deployment.</strong> Brainoid’s Timenix case describes a team teaching experimental AI Employees its procedures, reviewing their work and applying corrections to tasks including product documentation and UX testing.</p>
        <Source href={links.proof + '#companies'}>Read the Timenix account</Source>
        <p><strong>A public experiment.</strong> Brainoid reports that an experimental AI Employee helped mathematicians and developers build a graph-search solver. You can run the solver yourself.</p>
        <Source href={links.demo}>Try the graph-search solver</Source>
        <Source href={links.proof + '#science'}>Read Brainoid’s research account</Source>
      </> },
      { id: 'business', title: 'From personal use to a team licence', body: <>
        <p>Personal use is free. The organisation licence costs <strong>£195 per Brainoid IO user per year</strong>. Optional cloud AI processing is billed separately. Premier adds expert help with automation and AI Employee setup.</p>
        <Source href={links.pricing}>See licence terms and pricing</Source>
      </> },
      { id: 'team', title: 'The company behind Brainoid IO', body: <>
        <p>Brainoid Technologies Ltd is registered in the UK under company number 16778202. Companies House lists Dr Pouya Baniasadi as a director.</p>
        <Source href="https://find-and-update.company-information.service.gov.uk/company/16778202/officers">View the company’s registered officers</Source>
        <Source href="/founder/">Read Brainoid’s vision for project memory</Source>
      </> },
      { id: 'walkthrough', title: 'Investor enquiries', body: <ButtonLink href="/contact/#investors">Request an investor walkthrough</ButtonLink> },
    ],
    cta: <ButtonLink href="/contact/#investors">Request an investor walkthrough</ButtonLink>,
  },
  '/contact/': {
    label: 'Contact / Brainoid',
    title: <>Talk to <em>Brainoid.</em></>,
    deck: 'Request an investor walkthrough, discuss a licence for your organisation, or apply to try the Mac alpha.',
    entries: [
      { id: 'investors', title: 'Investor walkthrough', body: <>
        <p>Email contact@brainoid.co.uk to request a walkthrough of Brainoid IO.</p>
        <ButtonLink href={links.email + '?subject=Brainoid%20IO%20investor%20walkthrough'}>Email about a walkthrough</ButtonLink>
      </> },
      { id: 'founder', title: 'Company and team enquiries', body: <><p>For company enquiries or questions about using Brainoid at work, contact the team directly.</p><ButtonLink href={links.email}>contact@brainoid.co.uk</ButtonLink><Source href={links.enterprise}>Explore Brainoid for organisations</Source></> },
      { id: 'early-access', title: 'Get early access', body: <><p>Apply through Brainoid’s official alpha programme for Apple silicon Macs with macOS 26 or later.</p><ButtonLink href={links.alpha} secondary>Request alpha access</ButtonLink></> },
    ],
  },
}

export const detailPaths = Object.keys(pages)

export function DetailPage({ path }: { path: string }) {
  return <><Header path={path}/><Details path={path}/><Footer/></>
}

function Details({ path }: { path: string }) {
  const page = pages[path]
  if (!page) return <main id="main" className="detail"><h1>Page unavailable</h1><ButtonLink href="/">Return to Brainoid</ButtonLink></main>
  return <main id="main" className={page.introCapture ? 'detail detail-with-intro-capture' : 'detail'}>
    <div className="detail-hero">
      <p className="eyebrow"><span className="index-light"/>{page.label}</p>
      <h1>{page.title}</h1><p className="detail-deck">{page.deck}</p>
      {page.cta}
      {page.introCapture}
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
