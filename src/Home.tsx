import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Arrow, ButtonLink, SceneIndex } from './components'
import { actionStages, chapters, choices, links, modelOptions } from './content'
import type { VisualState } from './particles/engine'
import { cycleVertices } from './particles/research-graph'

const storageKey = 'brainoid-experience-memory-v1'
function readChoice() {
  try {
    const stored = Number(localStorage.getItem(storageKey))
    return Number.isInteger(stored) && stored > 0 && stored <= choices.length ? stored : 0
  } catch { return 0 }
}

function Scene({ index, align = 'left', children }: { index: number; align?: 'left' | 'right' | 'center'; children: ReactNode }) {
  return <section className={'scene scene-' + chapters[index][0] + ' align-' + align} id={chapters[index][0]} data-scene={index} aria-labelledby={'title-' + index}>
    <div className="scene-inner"><div className="scene-copy"><SceneIndex index={index}/>{children}</div></div>
  </section>
}

export function Home() {
  const [choice, setChoice] = useState(readChoice)
  const [modelOverride, setModel] = useState<number | null>(null)
  const [scrollModel, setScrollModel] = useState(0)
  const model = modelOverride ?? scrollModel
  const [action, setAction] = useState(0)
  const [scene, setScene] = useState(0)
  const track = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), fallback = useRef<HTMLCanvasElement>(null)
  const invalidate = useRef<(() => void) | undefined>(undefined)
  const state = useRef<VisualState>({ choice, model: modelOptions[model][2], action })
  useEffect(() => {
    state.current = { choice, model: modelOptions[model][2], action }
    invalidate.current?.()
  }, [choice, model, action])
  useEffect(() => {
    let cancelled = false
    let dispose: (() => void) | undefined
    import('./particles/engine').then(({ mountParticleScene }) => {
      if (cancelled || !canvas.current || !fallback.current || !track.current) return
      const mounted = mountParticleScene(canvas.current, fallback.current, track.current, () => state.current, setScene, setScrollModel)
      invalidate.current = mounted.invalidate
      dispose = mounted.dispose
    }).catch(() => { /* The narrative remains accessible when visual resources fail. */ })
    return () => { cancelled = true; dispose?.() }
  }, [])

  function remember(id: number) {
    setChoice(id)
    try {
      if (id) localStorage.setItem(storageKey, String(id))
      else localStorage.removeItem(storageKey)
    } catch { /* The current visit still works in memory. */ }
  }

  return <main id="main" className="experience" ref={track}>
    <div className="world" aria-hidden="true">
      <div className="world-light" />
      <canvas ref={canvas}/>
      <canvas ref={fallback} hidden/>
      <div className="world-grain"/>
      <div className="cycle-labels" hidden>
        {cycleVertices.map((_, index) => <span key={index}>{String(index + 1).padStart(2, '0')}</span>)}
      </div>
    </div>
    <nav className="chapter-rail" aria-label="Jump to a chapter">
      {chapters.map(([id, label], i) => <a href={'#' + id} key={id} aria-label={label} aria-current={scene === i ? 'location' : undefined} title={label}><span/></a>)}
    </nav>
    <section className="hero" id="living" data-scene="0" aria-labelledby="hero-heading">
      <div className="hero-frame" aria-hidden="true">
        <div className="field-scale"><span/><span/><span/><span/><span/></div>
        <div className="field-axes"><i/><i/><i/></div>
        <div className="field-label"><span>FIG. 01</span><span>KNOWLEDGE IN MOTION</span></div>
      </div>
      <div className="hero-copy">
        <SceneIndex index={0}/>
        <h1 id="hero-heading"><span>What if your</span><span>knowledge</span><em>was alive?</em></h1>
        <p>Private memory. Living knowledge.<br className="hero-break"/> Personal intelligence.</p>
      </div>
      <div className="hero-bottom">
        <a className="scroll-link" href="#lifetime"><span className="scroll-icon"><Arrow down/></span> Scroll to discover</a>
        <span className="hero-motto">SAME PARTICLES. NEW FORMS.<br/>NOTHING FORGOTTEN.</span>
      </div>
    </section>

    <Scene index={1} align="right">
      <h2 id="title-1">Everything you know took a <em>lifetime</em> to build.</h2>
      <p>Ideas, decisions and conversations accumulate. Together they hold something no single file can capture: how you think.</p>
      <ul className="fragments" aria-label="Fragments of knowledge">
        {['An idea', 'A discovery', 'A conversation', 'A decision', 'An experience'].map((item) => <li key={item}>{item}</li>)}
      </ul>
    </Scene>

    <Scene index={2}>
      <h2 id="title-2">Your knowledge shouldn’t have to <em>start over.</em></h2>
      <p>Yet so much of it remains scattered across tools, conversations and AI models.</p>
      <fieldset className="choices">
        <legend>What would you never want your AI to forget?</legend>
        <div>{choices.map((label, i) => <button type="button" key={label} aria-pressed={choice === i + 1} onClick={() => remember(i + 1)}>
          <span className={'choice-dot choice-' + i}/>{label}
        </button>)}</div>
        <p className="small">Optional. Saved only in this browser. <button className="text-button" type="button" onClick={() => remember(0)} disabled={!choice}>Clear choice</button></p>
      </fieldset>
    </Scene>

    <Scene index={3}>
      <p className="scene-question">What if it all stayed with you?</p>
      <h2 id="title-3" className="product-reveal">Brainoid<span>.</span></h2>
      <p className="subheading">A private, persistent memory for your AI.</p>
      <p>Connect your knowledge, preserve context and give AI agents access to what you already know.</p>
      <a className="text-link" href="/product/">Meet Brainoid IO <Arrow/></a>
    </Scene>

    <Scene index={4} align="right">
      <h2 id="title-4">Change your AI.<br/><em>Keep your memory.</em></h2>
      <p>Brainoid keeps your workspace and its accumulated context independent of the model you choose.</p>
      <fieldset className="choices">
        <legend>Try a processing route</legend>
        <div>{modelOptions.map(([label], i) => <button type="button" key={label} aria-pressed={model === i} onClick={() => setModel(i)}>{label}</button>)}</div>
        <p className="small control-description" aria-live={modelOverride === null ? 'off' : 'polite'}>{modelOptions[model][1]}</p>
      </fieldset>
    </Scene>

    <Scene index={5}>
      <h2 id="title-5">Remembering is only the <em>beginning.</em></h2>
      <p className="subheading">Knowledge that grows with you and works for you.</p>
      <fieldset className="choices">
        <legend>Timenix · Illustrated workflow</legend>
        <div>{actionStages.map(([label], i) => <button type="button" key={label} aria-pressed={action === i} onClick={() => setAction(i)}>{label}</button>)}</div>
        <p className="control-description" aria-live="polite">{actionStages[action][1]}</p>
        <a className="text-link" href="/research/#timenix">Read the case study <Arrow/></a>
      </fieldset>
    </Scene>

    <Scene index={6} align="center">
      <h2 id="title-6">Your knowledge.<br/>Your memory.<br/>Your intelligence.</h2>
      <p className="ownership-reveal"><em>Always yours.</em></p>
      <p>Your library and memory live on your Mac. Local models process there too. When you allow cloud AI, the selected provider processes the request and relevant context under that route’s terms.</p>
      <a className="text-link" href={links.security}>Read the processing rules <Arrow/></a>
    </Scene>

    <Scene index={7}>
      <h2 id="title-7">A different way to think about <em>intelligence.</em></h2>
      <p className="subheading">Dr Pouya Baniasadi · Founder</p>
      <p>His work spans graph optimisation and computational neuroscience. A question connects both to Brainoid: how can intelligence use experience to do more with less computation?</p>
      <p className="graph-note"><strong>Petersen graph.</strong> Ten vertices, fifteen edges. No closed route visits every vertex exactly once.</p>
      <div className="founder-links">
        <a className="text-link" href="/founder/">Meet the founder <Arrow/></a>
        <a className="text-link" href={links.demo}>Open the VivaArc demo <Arrow/></a>
      </div>
    </Scene>

    <Scene index={8}>
      <h2 id="title-8">Ideas are only the <em>beginning.</em></h2>
      <p className="graph-note"><strong>Hamiltonian cycle illustration.</strong> The highlighted route visits all eight numbered points once and returns to 01.</p>
      <div className="evidence-list">
        <a href="/research/#solver"><span>Experimental research</span><strong>Finding a route through 1,002 vertices</strong><Arrow/></a>
        <a href="/research/#timenix"><span>Company-reported case study</span><strong>AI Employees at Timenix</strong><Arrow/></a>
      </div>
      <a className="text-link" href="/investors/">Explore the investor brief <Arrow/></a>
    </Scene>

    <Scene index={9} align="center">
      <h2 id="title-9">Imagine what your knowledge <em>could become.</em></h2>
      {choice > 0 && <div className="recall" aria-live="polite">
        <p><span className={'choice-dot choice-' + (choice - 1)}/> You kept <strong>{choices[choice - 1]}</strong>.</p>
        <p className="small">A browser memory demonstration. <button className="text-button" type="button" onClick={() => remember(0)}>Clear choice</button></p>
      </div>}
      <p className="final-line">Own your intelligence.</p>
      <div className="cta-row"><ButtonLink href="/contact/">Connect with the founder</ButtonLink><ButtonLink href="/product/" secondary>Explore Brainoid</ButtonLink></div>
    </Scene>
  </main>
}
