import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Choices, TextLink } from './components'
import { links } from './content'
import { levels, licence, routes, tour, tourAsset, type TourKey } from './knowledge'
import { cycleEdges, cycleVertices, otherEdges } from './particles/research-graph'

export function AppView({ name }: { name: TourKey }) {
  return (
    <figure className="app-view" key={name}>
      <a href={tourAsset(name)} aria-label={'Open full-size ' + tour[name].label + ' view'}>
        <img
          loading="lazy"
          decoding="async"
          width="1120"
          height="720"
          src={tourAsset(name)}
          alt={tour[name].alt}
        />
      </a>
      <figcaption>
        Fieldwork <span>/</span> Illustrative app view
      </figcaption>
    </figure>
  )
}

export function Fieldwork() {
  const [active, select] = useState(0)
  const keys = ['notes', 'speech', 'chat'] as const
  const selected = keys[active]
  return (
    <div className="exhibit fieldwork">
      <AppView name={selected} />
      <div className="exhibit-foot">
        <Choices
          items={keys.map((k) => tour[k].label)}
          label="Explore the Fieldwork project"
          active={active}
          select={select}
        />
        <p aria-live="polite">{tour[selected].text}</p>
      </div>
    </div>
  )
}

export function Graph() {
  const host = useRef<HTMLElement>(null)
  const [replay, setReplay] = useState(0),
    [phase, setPhase] = useState(1)
  useEffect(() => {
    const policy = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0,
      finished = false
    function start() {
      cancelAnimationFrame(frame)
      if (policy.matches) {
        setPhase(1)
        finished = true
        return
      }
      const began = performance.now()
      function draw(now: number) {
        const t = Math.min(1, (now - began) / 1300)
        setPhase(t)
        if (t < 1) frame = requestAnimationFrame(draw)
        else finished = true
      }
      frame = requestAnimationFrame(draw)
    }
    const seen = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !finished) start()
      else if (!entry.isIntersecting) cancelAnimationFrame(frame)
    })
    seen.observe(host.current!)
    policy.addEventListener('change', start)
    return () => {
      cancelAnimationFrame(frame)
      seen.disconnect()
      policy.removeEventListener('change', start)
    }
  }, [replay])
  const angle = 0.32 + 0.3 * phase
  const points = cycleVertices.map(([x, y, z]) => {
    const depth = z * Math.cos(angle) - x * Math.sin(angle)
    const lens = 6 / (6 - depth * 0.38)
    return [
      160 + 60 * (x * Math.cos(angle) + z * Math.sin(angle)) * lens,
      103 - 51 * (y + 0.33 * depth) * lens,
    ]
  })
  return (
    <figure ref={host} className="graph">
      <svg
        viewBox="0 0 320 206"
        role="img"
        aria-label="Illustration of a cycle visiting eight vertices and returning to its start"
      >
        {[...cycleEdges, ...otherEdges].map(([a, b]) => (
          <line key={a + '-' + b} x1={points[a][0]} y1={points[a][1]} x2={points[b][0]} y2={points[b][1]} />
        ))}
        <polyline
          style={{ strokeDashoffset: 1 - phase }}
          pathLength="1"
          points={[...points, points[0]].map((p) => p.join(',')).join(' ')}
        />
        {points.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="3.4" />
        ))}
      </svg>
      <figcaption>
        Hamiltonian cycle · Illustration{' '}
        <button type="button" onClick={() => setReplay(replay + 1)}>
          Replay ↻
        </button>
      </figcaption>
    </figure>
  )
}

export function Levels() {
  const [i, select] = useState(0)
  return (
    <div className="levels">
      <Choices
        items={levels.map((l) => l.label)}
        active={i}
        select={select}
        label="Levels of autonomous work"
      />
      <div className="level-card" key={i}>
        <div className="steps-art" aria-hidden="true">
          {levels.map((l, j) => (
            <i key={l.label} data-active={j <= i} />
          ))}
        </div>
        <div aria-live="polite">
          <h3>{levels[i].title}</h3>
          <p>{levels[i].detail}</p>
          <TextLink href="/proof/#timenix">Timenix’s experimental deployment</TextLink>
        </div>
      </div>
    </div>
  )
}

const layers = [
  { name: 'Library of Knowledge', view: 'notes', detail: tour.notes.text },
  { name: 'Knowledge Curator and Librarian', view: 'memory', detail: tour.memory.text },
  {
    name: 'Your Choice of Model',
    view: null,
    detail:
      'Set processing rules for each workspace. Its files and memory stay in place when you change model.',
  },
  { name: 'Reactive AI', view: 'chat', detail: tour.chat.text },
  {
    name: 'Autonomous AI',
    view: 'employee',
    detail:
      'With a supporting build and setup, an AI Employee uses workspace knowledge inside its own isolated virtual computer.',
  },
] as const
export function ProductLayers() {
  const [i, select] = useState(0)
  const layer = layers[i]
  return (
    <div className="exhibit">
      <div className="layer-tabs" role="group" aria-label="Product layers">
        {layers.map((l, j) => (
          <button key={l.name} aria-pressed={i === j} onClick={() => select(j)}>
            <span>{String(j + 1).padStart(2, '0')}</span>
            {l.name}
          </button>
        ))}
      </div>
      {layer.view ? (
        <AppView name={layer.view} />
      ) : (
        <WorkspaceDiagram remote={false} destination="Model of your choice" />
      )}
      <p className="caption" aria-live="polite">
        {layer.detail}
      </p>
    </div>
  )
}

function WorkspaceDiagram({ remote, destination }: { remote: boolean; destination: string }) {
  return (
    <div
      className="workspace-art"
      role="img"
      aria-label={'Workspace on your Mac, processing destination: ' + destination}
    >
      <div className="workspace-slab">
        <span>Your Mac</span>
        <strong>Workspace memory</strong>
      </div>
      <div className={'route-trace' + (remote ? ' outbound' : '')} />
      <div key={destination} className={'model-slab' + (remote ? ' remote' : '')}>
        {destination}
      </div>
    </div>
  )
}
export function ModelRoutes({ ownership = false }: { ownership?: boolean }) {
  const [i, select] = useState(0)
  return (
    <div className="exhibit">
      <WorkspaceDiagram remote={i !== 0} destination={routes[i].place} />
      <Choices items={routes.map((r) => r.label)} label="Processing route" active={i} select={select} />
      <p aria-live="polite" className="caption">
        {ownership ? 'Your sources and accumulated memory remain in the same workspace. ' : ''}
        {routes[i].detail}
      </p>
    </div>
  )
}

const jobs = [
  [
    'Product Manager',
    'Coordinates requirements and delivery, and flags inconsistencies that need attention.',
  ],
  ['IT Admin', 'Monitors deployed systems and responds within its granted access.'],
  ['Compliance Officer', 'Checks work against relevant obligations and escalates when needed.'],
  ['Project Manager', 'Keeps repository activity, project records and team communication in sync.'],
] as const
export function ProofScene() {
  const [i, select] = useState(0),
    [job, setJob] = useState(0)
  return (
    <div className="exhibit">
      <Choices
        items={['Scientific discovery', 'Timenix']}
        active={i}
        select={select}
        label="Explore the evidence"
      />
      {i === 0 ? (
        <>
          <Graph />
          <TextLink href={links.demo}>Try the live solver</TextLink>
        </>
      ) : (
        <div className="role-scene">
          <p className="kicker">Timenix · Experimental builds</p>
          <h3>Four AI Employees at work.</h3>
          <Choices items={jobs.map((j) => j[0])} active={job} select={setJob} label="Timenix roles" />
          <p aria-live="polite">{jobs[job][1]}</p>
        </div>
      )}
    </div>
  )
}

export function LicenceStack() {
  return (
    <div className="licence-stack" aria-label="Personal and organisation licences">
      <div className="licence-card back">
        <span>Personal licence</span>
        <strong>{licence.personal}</strong>
        <small>For individual use</small>
      </div>
      <div className="licence-card front">
        <span>Organisation licence</span>
        <strong>{licence.organisation}</strong>
        <small>{licence.unit}</small>
      </div>
    </div>
  )
}

const workspaces = [
  {
    label: 'Client: Northwind',
    employee: 'Account manager',
    route: 'Local AI only',
    permission: 'Telegram off',
  },
  {
    label: 'Research',
    employee: 'Research analyst',
    route: 'Zero-retention cloud',
    permission: 'Web search on',
  },
  { label: 'Personal', employee: 'Personal assistant', route: 'Local AI only', permission: 'Telegram on' },
] as const
export function OrganisationScene() {
  const [i, select] = useState(0)
  const space = workspaces[i]
  return (
    <div className="exhibit organisation-scene">
      <Choices
        items={workspaces.map((w) => w.label)}
        active={i}
        select={select}
        label="Illustrative workspace policies"
      />
      <div className="workspace-deck">
        <div className="workspace-sheet" key={space.label}>
          <span>{space.label}</span>
          <h3>{space.employee}</h3>
          <div>
            {space.route}
            <br />
            {space.permission}
          </div>
        </div>
      </div>
      <p className="caption" aria-live="polite">
        Each workspace has its own notes, memory and chats. These are illustrative policies for configured
        employees.
      </p>
      <TextLink href="/security/">Explore workspace boundaries</TextLink>
    </div>
  )
}
const investorViews: {
  label: string
  title: string
  text: string
  href: string
  action: string
  art: ReactNode
}[] = [
  {
    label: 'Product',
    title: 'Knowledge that carries forward.',
    text: 'One Mac workspace keeps sources and memory together across permitted models. A configured AI Employee can learn a recurring process.',
    href: '/product/',
    action: 'Explore the five layers',
    art: <AppView name="memory" />,
  },
  {
    label: 'Evidence',
    title: 'A result you can inspect.',
    text: 'Brainoid’s experimental co-scientist helped its mathematicians and developers design a graph solver. The reported wider benchmark results are unpublished.',
    href: links.demo,
    action: 'Run the public solver',
    art: <Graph />,
  },
  {
    label: 'Business model',
    title: 'From individual use to an organisation licence.',
    text: 'Individuals can use the software free. Organisations license it per person. Premier adds expert support for automation and AI Employee setup.',
    href: '/pricing/',
    action: 'See licence terms and pricing',
    art: <LicenceStack />,
  },
]
export function InvestorScene() {
  const [i, select] = useState(0)
  const item = investorViews[i]
  return (
    <div className="exhibit investor-scene">
      <Choices
        items={investorViews.map((v) => v.label)}
        active={i}
        select={select}
        label="Investor overview"
      />
      <div className="investor-art" key={item.label}>
        {item.art}
      </div>
      <div className="investor-readout" aria-live="polite">
        <h3>{item.title}</h3>
        <p>{item.text}</p>
        <TextLink href={item.href}>{item.action}</TextLink>
      </div>
    </div>
  )
}
