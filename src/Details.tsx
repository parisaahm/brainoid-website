import type { ReactNode } from 'react'
import { ButtonLink, TextLink } from './components'
import { links } from './content'
import { licence } from './knowledge'
import {
  InvestorScene,
  LicenceStack,
  ModelRoutes,
  OrganisationScene,
  ProductLayers,
  ProofScene,
} from './Visuals'

type Entry = { id: string; title: string; body: ReactNode }
type Page = {
  label: string
  title: string
  deck: string
  action: readonly [string, string]
  art: ReactNode
  entries: Entry[]
}
const pages: Record<string, Page> = {
  '/product/': {
    label: 'Product',
    title: 'One workspace. Five layers.',
    deck: 'Keep your sources on your Mac, let Auto-Memory curate them and choose how they are put to work.',
    action: [links.alpha, 'Request alpha access'],
    art: <ProductLayers />,
    entries: [
      {
        id: 'library',
        title: 'A library built from your work',
        body: (
          <>
            <p>
              Write linked Markdown notes, record or import meetings with Speech, and keep past AI
              conversations beside them. Optional Brainoid Code adds coding session history. You choose the
              sources to include.
            </p>
            <TextLink href={links.product + '#connected'}>See how the tools connect</TextLink>
          </>
        ),
      },
      {
        id: 'memory',
        title: 'Memory you can inspect',
        body: (
          <>
            <p>
              Recall a topic and see its sources. Capture new information, revise what the workspace remembers
              or review what to forget. The underlying notes remain distinct from derived memory.
            </p>
            <TextLink href={links.product + '#memory'}>Explore Auto-Memory</TextLink>
          </>
        ),
      },
      {
        id: 'processing',
        title: 'Choose where processing happens',
        body: (
          <>
            <p>
              Choose local or permitted cloud models within each workspace’s rules. Switching models leaves
              your files and memory in place.
            </p>
            <TextLink href="/security/">Explore processing routes</TextLink>
          </>
        ),
      },
      {
        id: 'reactive',
        title: 'Use your context in Chat',
        body: (
          <>
            <p>
              With memory enabled, Chat can retrieve relevant material. In the illustrative Fieldwork project,
              its brief and meeting notes inform a question about the next research meeting.
            </p>
            <TextLink href={links.product + '#chat'}>See the official Chat example</TextLink>
          </>
        ),
      },
      {
        id: 'agents',
        title: 'Teach an AI Employee',
        body: (
          <>
            <p>
              Give a configured employee a routine, review its attempts and retain corrections. It works in an
              isolated virtual computer with the active workspace and permitted tools. Capabilities depend on
              setup and a supporting build.
            </p>
            <TextLink href={links.product + '#teaching'}>See the teaching example</TextLink>
          </>
        ),
      },
      {
        id: 'access',
        title: 'What is available in the alpha?',
        body: (
          <>
            <p>
              Brainoid IO 0.0.1 is a limited alpha for Apple silicon Macs running macOS 26 or later. Team and
              Automation Studio are planned additions. Places are limited and approved testers receive a
              personal download link.
            </p>
            <TextLink href={links.alpha}>Request access</TextLink>
          </>
        ),
      },
    ],
  },
  '/proof/': {
    label: 'Proof',
    title: 'What has Brainoid helped build?',
    deck: 'Two accounts of experimental Brainoid technology, with a solver you can run and a team describing its own experience.',
    action: [links.demo, 'Try the live solver'],
    art: <ProofScene />,
    entries: [
      {
        id: 'solver',
        title: 'A co-scientist for graph search',
        body: (
          <>
            <p>
              A Hamiltonian cycle visits each vertex once before returning to the start. Brainoid reports that
              an experimental AI Employee contributed to planning, design and implementation alongside its
              mathematicians and developers.
            </p>
            <div className="statline">
              <span>
                <strong>1,002</strong>vertices in one difficult graph
              </span>
              <span>
                <strong>177,706</strong>reported solver steps on that graph
              </span>
            </div>
            <p>
              The diagram illustrates an eight-vertex cycle. The separate live demo lets you test actual
              graphs. The team’s wider benchmark results remain unpublished.
            </p>
            <TextLink href={links.proof + '#science'}>Read Brainoid’s research account</TextLink>
          </>
        ),
      },
      {
        id: 'timenix',
        title: 'A startup using four AI Employees',
        body: (
          <>
            <p>
              Timenix builds a digital protection agent for attention. Its team reports using experimental
              Brainoid builds for product and company operations, including documentation, design and UX
              testing.
            </p>
            <div className="statline">
              <span>
                <strong>10–20×</strong>overall productivity gain, estimated by Timenix
              </span>
            </div>
            <p>
              This is the team’s internal estimate. Its deployment uses experimental builds, distinct from the
              distributed Brainoid IO alpha.
            </p>
            <TextLink href={links.proof + '#companies'}>Read the Timenix account</TextLink>
          </>
        ),
      },
    ],
  },
  '/idea/': {
    label: 'Why it matters',
    title: 'Change the model. Keep your knowledge.',
    deck: 'A model can change. The notes, sources and methods you develop can remain an asset under your control.',
    action: ['/product/', 'Explore the product'],
    art: <ModelRoutes ownership />,
    entries: [
      {
        id: 'ownership',
        title: 'Keep the context behind decisions',
        body: (
          <>
            <p>
              When work is spread across services, continuity depends on their memory, export options and
              terms. A local workspace keeps sources and accumulated memory available as tools change.
            </p>
            <TextLink href={links.idea}>Read Brainoid’s ownership approach</TextLink>
          </>
        ),
      },
      {
        id: 'practice',
        title: 'Develop a way of working',
        body: (
          <>
            <p>
              Build on past decisions, teach a procedure and review attempts. Corrections can become part of a
              workflow that you maintain over time.
            </p>
            <TextLink href={links.product + '#teaching'}>Explore the teaching example</TextLink>
          </>
        ),
      },
    ],
  },
  '/investors/': {
    label: 'Investor overview',
    title: 'The asset is the knowledge.',
    deck: 'Brainoid brings the context people accumulate into a private workspace. Explore the product, the experimental evidence and how the software is licensed.',
    action: ['/proof/', 'Examine the evidence'],
    art: <InvestorScene />,
    entries: [
      {
        id: 'technology',
        title: 'The product thesis',
        body: (
          <>
            <p>
              Founders, scientists and consultants work from knowledge built over time. Brainoid brings
              documents, recordings and AI interactions into one library. Auto-Memory retrieves relevant
              context for the user and configured AI Employees.
            </p>
            <TextLink href="/product/">Explore Brainoid IO</TextLink>
          </>
        ),
      },
      {
        id: 'evidence',
        title: 'Two ways to examine the technology',
        body: (
          <>
            <p>
              The scientific case includes a public graph solver. The operational case describes Timenix’s use
              of experimental AI Employees across product and company work. The published accounts distinguish
              measured solver steps from the startup’s own productivity estimates.
            </p>
            <TextLink href="/proof/">Review both cases</TextLink>
          </>
        ),
      },
      {
        id: 'business',
        title: 'How the software is licensed',
        body: (
          <>
            <p>
              Individual use is free. Teams and organisations license the software at £195 per person per
              year. Premier offers expert help adopting AI workflows. Cloud AI processing is separate.
            </p>
            <TextLink href="/pricing/">Review pricing</TextLink>
          </>
        ),
      },
      {
        id: 'development',
        title: 'Current product stage',
        body: (
          <>
            <p>
              The distributed product is a limited Mac alpha. Some employee capabilities require configuration
              and a supporting build. Team and Automation Studio are listed as planned additions.
            </p>
            <TextLink href={links.product}>Check official product availability</TextLink>
          </>
        ),
      },
    ],
  },
  '/security/': {
    label: 'Security',
    title: 'Your workspace sets the rules.',
    deck: 'Choose which models may receive context from each workspace. Explore the destination and terms of each processing route.',
    action: [links.security, 'Read the security guide'],
    art: <ModelRoutes />,
    entries: [
      {
        id: 'workspace',
        title: 'A boundary around each workspace',
        body: (
          <p>
            Notes, recordings and chats live in workspaces on your computer. Knowledge is kept separate
            between workspaces. Only the active workspace’s AI Employee runs at a time.
          </p>
        ),
      },
      {
        id: 'processing',
        title: 'What leaves the Mac?',
        body: (
          <p>
            Local model processing stays on the device. An allowed cloud route receives the request and
            included context. Zero retention is specific to designated open-model routes. Proprietary models
            and connected accounts follow their providers’ terms.
          </p>
        ),
      },
      {
        id: 'agent',
        title: 'An isolated employee environment',
        body: (
          <>
            <p>
              A configured AI Employee works in its own virtual computer. Tools and destinations must be
              allowed. Scheduled work requires a running employee, and continuous monitoring requires an
              always-on deployment.
            </p>
            <TextLink href={links.security}>Inspect access and processing rules</TextLink>
          </>
        ),
      },
    ],
  },
  '/pricing/': {
    label: 'Pricing',
    title: 'Start personally. License your team.',
    deck: licence.detail,
    action: ['/enterprise/', 'For organisations'],
    art: <LicenceStack />,
    entries: [
      {
        id: 'licences',
        title: 'Compare the options',
        body: (
          <table className="plans">
            <caption className="visually-hidden">Brainoid software licences and support</caption>
            <thead>
              <tr>
                <th>Option</th>
                <th>Price</th>
                <th>Who it serves</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>Personal</th>
                <td>Free</td>
                <td>Individuals, including students, freelancers and sole traders working individually.</td>
              </tr>
              <tr>
                <th>Organisation</th>
                <td>£195 per person per year</td>
                <td>Teams of two or more, and companies or other legal entities of any size.</td>
              </tr>
              <tr>
                <th>Premier</th>
                <td>Contact Brainoid</td>
                <td>Expert support to develop automations and AI Employees with you.</td>
              </tr>
            </tbody>
          </table>
        ),
      },
      {
        id: 'terms',
        title: 'Licence and processing costs',
        body: (
          <>
            <p>
              The organisation licence includes written licensing, invoicing and basic support. Check current
              workspace allowances and offer terms on the official pricing page.
            </p>
            <TextLink href={links.pricing}>See official pricing and terms</TextLink>
          </>
        ),
      },
    ],
  },
  '/enterprise/': {
    label: 'For organisations',
    title: 'An AI that knows your team’s work.',
    deck: 'Give each workspace its own knowledge, processing rules and configured AI Employee. Brainoid offers organisation licensing and expert implementation support.',
    action: [links.enterprise, 'Talk to Brainoid'],
    art: <OrganisationScene />,
    entries: [
      {
        id: 'licensing',
        title: 'Get a licence quote',
        body: (
          <>
            <p>
              Send Brainoid your organisation’s name, the number of people who will use the software and when
              you would like to start. The published organisation licence is £195 per person per year.
            </p>
            <TextLink href={links.email}>contact@brainoid.co.uk</TextLink>
          </>
        ),
      },
      {
        id: 'premier',
        title: 'Work with Premier support',
        body: (
          <>
            <p>
              Brainoid’s experts help design automations, create and deploy AI Employees, and provide
              one-to-one consultation. Describe the work you would like AI to take on.
            </p>
            <TextLink href={links.enterprise}>Explore organisational support</TextLink>
          </>
        ),
      },
    ],
  },
}
export function Details({ path }: { path: string }) {
  const page = pages[path]
  if (!page)
    return (
      <main className="detail" id="main">
        <h1>Page unavailable</h1>
        <ButtonLink href="/">Return home</ButtonLink>
      </main>
    )
  return (
    <main className="detail" id="main">
      <section className="detail-hero">
        <div className="section-copy">
          <p className="kicker">
            <i />
            {page.label}
          </p>
          <h1>{page.title}</h1>
          <p>{page.deck}</p>
          <ButtonLink href={page.action[0]}>{page.action[1]}</ButtonLink>
        </div>
        {page.art}
      </section>
      <div className="detail-grid">
        <nav className="detail-index" aria-label="On this page">
          {page.entries.map((e) => (
            <a key={e.id} href={'#' + e.id}>
              {e.title}
            </a>
          ))}
        </nav>
        <div>
          {page.entries.map((e) => (
            <section className="detail-entry" id={e.id} key={e.id}>
              <h2>{e.title}</h2>
              {e.body}
            </section>
          ))}
        </div>
      </div>
    </main>
  )
}
