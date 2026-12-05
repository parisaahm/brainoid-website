import { useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'
import { Arrow } from './components'
import { links } from './content'
import { SOURCES } from './knowledge'
import { MemoryStreamGraphic } from './MemoryStreamGraphic'

export const HOW_IT_WORKS_STEPS = [
  { name: 'Connected library', caption: 'Your project sources are already connected in Brainoid IO on your Mac. Auto-Memory and an AI Employee can both work with this workspace.' },
  { name: 'Recall context', caption: 'Auto-Memory curates knowledge from the included sources. When the workspace requests context, it returns the material relevant to that request.' },
  { name: 'Teach an employee', caption: 'Teach a task to an AI Employee in its isolated virtual computer. It can use context from Auto-Memory and the tools you permit.' },
  { name: 'Example applications', caption: 'These are examples of tasks you can teach. Continuous IT monitoring requires an always-on deployment and the relevant connections.' },
] as const

function Diagram({ step, active }: { step: number; active: boolean }) {
  return <div className="how-it-diagram">
    <MemoryStreamGraphic compact={false} step={step} active={active} />
    <MemoryStreamGraphic compact step={step} active={active} />
  </div>
}

function navigateSteps(event: KeyboardEvent<HTMLDivElement>, select: (index: number) => void) {
  if (!(event.target instanceof HTMLButtonElement)) return
  const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
  const current = buttons.indexOf(event.target)
  const last = buttons.length - 1
  const next = event.key === 'ArrowRight' ? (current + 1) % buttons.length
    : event.key === 'ArrowLeft' ? (current + last) % buttons.length
    : event.key === 'Home' ? 0 : event.key === 'End' ? last : undefined
  if (next === undefined) return
  event.preventDefault()
  buttons[next].focus({ preventScroll: true })
  select(next)
}

export function HowItWorksMap({ step, active, onSelect }: { step: number; active: boolean; onSelect: (index: number) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const [expanded, setExpanded] = useState(false)
  const interactive = typeof document !== 'undefined'
  return <div className="how-it-map" data-map-step={step + 1} data-flowing={active || undefined}>
    <div className="how-it-inner">
      <header className="how-it-heading">
        <div><p>How it works</p><h2 id="how-it-works-title">Inside project memory.</h2></div>
        <p className="how-it-privacy">Private by default.<br />Under your control.</p>
      </header>
      <figure className="how-it-figure" aria-labelledby="how-it-works-title">
        <div className="how-it-source-key"><span>Already in your workspace</span>
          <ul aria-label="Connected sources">{SOURCES.map(source =>
            <li key={source.name} style={{ '--source': source.color } as CSSProperties}>{source.name}</li>)}</ul>
        </div>
        <Diagram step={step} active={active && !expanded}/>
        <figcaption className="how-it-footer">
          {interactive && <div role="group" aria-label="Explore the diagram" className="how-it-steps" onKeyDown={event => navigateSteps(event, onSelect)}>
            {HOW_IT_WORKS_STEPS.map(({ name }, index) =>
              <button key={name} type="button" data-step={index} aria-pressed={index === step} aria-controls="how-it-caption" onClick={() => onSelect(index)}>
                <span>0{index + 1}</span>{name}
              </button>)}
          </div>}
          <div className="how-it-description">
            <p id="how-it-caption" aria-live="polite" aria-atomic="true">{HOW_IT_WORKS_STEPS[step].caption}</p>
            <div className="how-it-heading-actions">
              {interactive && <button type="button" className="how-it-enlarge" ref={opener} aria-label="Enlarge diagram" onClick={() => { setExpanded(true); dialog.current?.showModal() }}>
                <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4m4 0h4v4m0 4v4h-4m-4 0H2v-4" fill="none" stroke="currentColor"/></svg><span>Enlarge</span>
              </button>}
              <a href={links.product}>Product guide <Arrow /></a>
              <a className="how-watch-process" href="/media/how-brainoid-works.mp4">Watch animation</a>
            </div>
          </div>
          {!interactive && <details className="how-it-transcript">
            <summary>Read the diagram</summary>
            <p>{HOW_IT_WORKS_STEPS.map(s => s.caption).join(' ')}</p>
            <p>Example applications include Email Assistant, 24/7 IT Monitoring, Customer Service and Co-Scientist.</p>
          </details>}
        </figcaption>
      </figure>
    </div>
    <dialog ref={dialog} className="how-it-dialog" aria-label="Enlarged knowledge library diagram"
      onClose={() => { setExpanded(false); opener.current?.focus({ preventScroll: true }) }}>
      {expanded && <><div className="how-it-dialog-bar"><span>Inside project memory.</span>
        <button type="button" autoFocus onClick={() => dialog.current?.close()}>Close ×</button></div>
        <div className="how-it-pan" tabIndex={0} role="region" aria-label="Enlarged diagram, scroll to explore"><Diagram step={step} active={expanded} /></div></>}
    </dialog>
  </div>
}
