import { useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'
import { Arrow } from './components'
import { links } from './content'
import { SOURCES } from './knowledge'
import { MemoryStreamGraphic } from './MemoryStreamGraphic'

export const HOW_IT_WORKS_STEPS = [
  { tab: 'Library', name: 'Your connected library', caption: 'Brainoid IO brings your project sources together in one workspace on your Mac.' },
  { tab: 'Recall', name: 'Recall relevant context', caption: 'Auto-Memory retrieves relevant material from the sources you included and returns it to your workspace.' },
  { tab: 'Training', name: 'Teach an AI Employee', caption: 'Teach a task in an isolated virtual computer. Your AI Employee can use context from Auto-Memory and the tools you permit.' },
  { tab: 'Examples', name: 'Apply what you taught', caption: 'An employee can help with email, IT monitoring, customer service or scientific work. Continuous monitoring needs an always-on deployment and the relevant connections.' },
] as const

function Diagram({ step, active, overview = false, responsive = false, replay }: {
  step: number; active: boolean; overview?: boolean; responsive?: boolean; replay?: number
}) {
  return <div className="how-it-diagram">
    <MemoryStreamGraphic step={step} active={active} overview={overview} replay={replay} />
    {responsive && <MemoryStreamGraphic compact step={step} active={active} overview={overview} replay={replay} />}
  </div>
}

function navigateSteps(event: KeyboardEvent<HTMLDivElement>, select: (index: number) => void) {
  if (!(event.target instanceof HTMLButtonElement)) return
  const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
  const current = buttons.indexOf(event.target)
  const last = buttons.length - 1
  const next = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? (current + 1) % buttons.length
    : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? (current + last) % buttons.length
    : event.key === 'Home' ? 0 : event.key === 'End' ? last : undefined
  if (next === undefined) return
  event.preventDefault()
  buttons[next].focus({ preventScroll: true })
  select(next)
}

export function HowItWorksMap({ step, active, natural = false, onSelect }: {
  step: number; active: boolean; natural?: boolean; onSelect: (index: number) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [replay, setReplay] = useState(0)
  const interactive = typeof document !== 'undefined'
  return <div className="how-it-map" data-map-step={step + 1} data-flowing={active || undefined}>
    <div className="how-it-inner">
      <header className="how-it-heading">
        <div><p>How it works</p><h2 id="how-it-works-title">Inside project memory.</h2></div>
        <p className="how-it-privacy">Private by default.<br />Under your control.</p>
      </header>
      <figure className="how-it-figure" aria-labelledby="how-it-works-title">
        <Diagram step={step} active={active && !expanded} overview={!interactive} responsive replay={replay}/>
        <figcaption className="how-it-footer how-it-narrative">
          {interactive && <div role="group" aria-label="Explore the diagram" className="how-it-steps" onKeyDown={event => navigateSteps(event, onSelect)}>
            {HOW_IT_WORKS_STEPS.map(({ tab, name }, index) =>
              <button key={name} type="button" data-step={index} aria-pressed={index === step} aria-controls="how-it-caption"
                aria-label={`0${index + 1} ${tab}: ${name}`} title={name} onClick={() => {
                  if (index === 2 && index === step) setReplay(value => value + 1)
                  onSelect(index)
                }}>
                <span>0{index + 1}</span>{tab}
              </button>)}
          </div>}
          <div className="how-it-description" id="how-it-caption" aria-live={natural ? undefined : 'polite'} aria-atomic={natural ? undefined : true}>
            {HOW_IT_WORKS_STEPS.map(({ name, caption }, index) =>
              <div key={name} className="how-it-caption-panel" data-how-step={index}
                data-current={step === index || undefined} aria-hidden={!natural && step !== index ? true : undefined}>
                <h3>{name}</h3>
                <p>{caption}</p>
                {index === 0 && <ul className="how-it-source-key" aria-label="Connected sources">{SOURCES.map(source =>
                  <li key={source.name} style={{ '--source': source.color } as CSSProperties}>{source.name}</li>)}</ul>}
              </div>)}
          </div>
          <div className="how-it-heading-actions">
              {interactive && <button type="button" className="how-it-enlarge" ref={opener} aria-label="Enlarge full diagram" onClick={() => { setExpanded(true); dialog.current?.showModal() }}>
                <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4m4 0h4v4m0 4v4h-4m-4 0H2v-4" fill="none" stroke="currentColor"/></svg><span>Full diagram</span>
              </button>}
              <a href={links.product}>Product guide <Arrow /></a>
              <a className="how-watch-process" href="/media/how-brainoid-works.mp4">Watch animation</a>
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
        <div className="how-it-pan" tabIndex={0} role="region" aria-label="Enlarged diagram, scroll to explore"><Diagram step={step} active={expanded} overview /></div></>}
    </dialog>
  </div>
}
