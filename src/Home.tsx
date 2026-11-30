import { useEffect, useRef, type CSSProperties } from 'react'
import { ButtonLink, TextLink } from './components'
import { links } from './content'
import { brainPalette, licence, sources } from './knowledge'
import { Fieldwork, Graph, Levels } from './Visuals'
import { useSound } from './sound'

function Brain() {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let active = true,
      dispose: (() => void) | undefined
    import('./particles/engine').then(({ mountBrain }) => {
      if (active && host.current) dispose = mountBrain(host.current)
    })
    return () => {
      active = false
      dispose?.()
    }
  }, [])
  return (
    <div className="brain" ref={host} aria-label="Knowledge sources connected by Auto-Memory" role="group">
      <canvas aria-hidden="true" />
      <canvas aria-hidden="true" hidden />
      <svg aria-hidden="true">
        <g>
          {sources.map((s) => (
            <path className="leader" key={s.name} />
          ))}
        </g>
        <g>
          {sources.map((s) => (
            <path pathLength="1" className="join" stroke={brainPalette[s.color]} key={s.name} />
          ))}
        </g>
      </svg>
      {sources.map((s, i) => (
        <span
          key={s.name}
          className={'source-label source-' + i}
          style={{ '--tone': brainPalette[s.color] } as CSSProperties}
        >
          {s.name}
        </span>
      ))}
      <span className="memory-core">Auto-Memory</span>
    </div>
  )
}

export function Home() {
  const sound = useSound()
  return (
    <main id="main" className="home">
      <section className="hero" id="living">
        <div className="hero-copy">
          <p className="kicker">
            <i />
            Brainoid IO for Mac
          </p>
          <h1>What if your knowledge was alive?</h1>
          <p>
            Bring notes, recordings and AI conversations together on your Mac. Teach an AI Employee how you
            work.
          </p>
        </div>
        <Brain />
        <div className="hero-actions">
          <div className="cta-row">
            <ButtonLink href={links.alpha}>Request alpha access</ButtonLink>
            <ButtonLink href="#evidence" secondary>
              See the evidence
            </ButtonLink>
          </div>
          <span className="micro">Limited alpha 0.0.1 · Apple silicon · macOS 26 or later</span>
        </div>
        <button
          type="button"
          className="sound-toggle"
          aria-pressed={sound.on}
          disabled={!sound.available}
          onClick={() => void sound.toggle()}
        >
          Sound / {sound.on ? 'On' : 'Off'}
        </button>
      </section>
      <section id="product" className="editorial split">
        <div className="section-copy">
          <p className="kicker">
            <i />
            Product
          </p>
          <h2>
            One project.
            <br />
            Connected context.
          </h2>
          <p>
            In Brainoid’s illustrative Fieldwork project, a written brief and a recorded discussion give the
            next AI conversation its starting point.
          </p>
          <TextLink href="/product/">Explore the five product layers</TextLink>
        </div>
        <Fieldwork />
      </section>
      <section id="evidence" className="editorial proof-section">
        <div className="section-heading">
          <div>
            <p className="kicker">
              <i />
              Proof
            </p>
            <h2>From research to real work.</h2>
          </div>
          <TextLink href="/investors/">Investor overview</TextLink>
        </div>
        <div className="proof-pair">
          <article>
            <p className="kicker">Scientific discovery</p>
            <Graph />
            <h3>A co-scientist for graph search.</h3>
            <p>
              On one difficult graph with 1,002 vertices, Brainoid reports its solver found a cycle in 177,706
              steps. Wider benchmark results are unpublished.
            </p>
            <TextLink href={links.demo}>Try the live solver</TextLink>
          </article>
          <article>
            <p className="kicker">Startup application</p>
            <div className="metric">
              <strong>
                10–20<span>×</span>
              </strong>
              <small>Overall productivity · Timenix’s estimate</small>
            </div>
            <h3>AI Employees at Timenix.</h3>
            <p>
              Timenix uses experimental Brainoid builds in product development and operations. Its team
              estimated this gain from its own experience.
            </p>
            <TextLink href="/proof/#timenix">Read the Timenix case</TextLink>
          </article>
        </div>
      </section>
      <section className="editorial split" id="autonomy">
        <div className="section-copy">
          <p className="kicker">
            <i />
            Autonomous work
          </p>
          <h2>Teach it your way of working.</h2>
          <p>
            Start with routine tasks. Teach repeatable procedures, then use accumulated knowledge to explore
            and test ideas.
          </p>
        </div>
        <Levels />
      </section>
      <section className="editorial access" id="access">
        <div>
          <p className="kicker">
            <i />
            Limited alpha
          </p>
          <h2>Own your intelligence.</h2>
          <p>Try Brainoid IO on an Apple silicon Mac running macOS 26 or later.</p>
        </div>
        <div className="access-options">
          <div>
            <span>Personal</span>
            <strong>{licence.personal}</strong>
            <TextLink href={links.alpha}>Request alpha access</TextLink>
          </div>
          <div>
            <span>Organisations</span>
            <strong>
              {licence.organisation}
              <small> / person / year</small>
            </strong>
            <TextLink href="/enterprise/">Talk to Brainoid</TextLink>
          </div>
        </div>
        <p className="access-note">
          {licence.detail} <a href="/pricing/">See pricing ↗</a>
        </p>
      </section>
    </main>
  )
}
