import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { Arrow, ButtonLink } from './components'
import { appCaptures } from './app-captures'
import { FieldworkComparison } from './FieldworkComparison'
import { MeetingLayers } from './MeetingLayers'
import { HowItWorks } from './HowItWorks'
import { links } from './content'
import './fieldwork.css'
import './fieldwork-sources.css'

type ImageKey = keyof typeof appCaptures

const sources = [
  {
    image: 'memory', label: 'Memory',
    description: 'The revised topic cites “Workspace boundary notes”. Open in Notes takes you to the document behind it.',
  },
  {
    image: 'notes', label: 'Notes',
    description: 'In another note, “Workspace Architecture”, the launch checklist and roadmap are links you can follow.',
  },
  {
    image: 'speech', label: 'Recording',
    description: 'The “Planning interview” recording offers Save to Notes. That’s how a spoken discussion can become a written source.',
  },
] as const

// Each close-up uses pixels from the same final GUI capture opened by the button.
const closeups: Partial<Record<ImageKey, { file: string; width: number; height: number; alt: string }>> = {
  versions: { file: 'phase3-memory-versions-detail.webp', width: 170, height: 58, alt: 'The saved version from 1 September at 10:00 reads “The Workspace is the boundary.”' },
  memory: { file: 'phase3-memory-source-detail.webp', width: 163, height: 45, alt: 'Under Sources, Brainoid lists Workspace boundary notes.' },
  notes: { file: 'phase3-notes-links-detail.webp', width: 173, height: 106, alt: 'Workspace Architecture links to Launch Checklist, Roadmap and Missing Note.' },
  speech: { file: 'phase3-speech-controls-detail.webp', width: 276, height: 36, alt: 'The recording has Copy Transcript, Save to Notes and Export controls.' },
}

type OpenImage = (image: ImageKey, trigger: HTMLButtonElement) => void

function ProductImage({ image, onOpen }: { image: ImageKey; onOpen: OpenImage }) {
  const { src, title, alt, width, height } = appCaptures[image]
  const detail = closeups[image]
  return (
    <figure className="fieldwork-figure" data-closeup={detail ? true : undefined}
      style={{ '--capture-width': `${width}px`, '--capture-ratio': width / height } as CSSProperties}>
      <button
        type="button" className="fieldwork-image" onClick={event => onOpen(image, event.currentTarget)}
        aria-label={`Open full capture: ${title}`} aria-haspopup="dialog"
      >
        <span className="fieldwork-image-frame">
          <picture>
            {detail && <source media="(max-width: 759px)" srcSet={'/images/fieldwork/' + detail.file}
              width={detail.width} height={detail.height}/>}
            <img src={src} alt={detail?.alt ?? alt} loading="lazy" decoding="async" width={width} height={height}/>
          </picture>
        </span>
      </button>
      <figcaption>{title}{detail && <span className="fieldwork-crop-caption"> · Detail</span>}</figcaption>
    </figure>
  )
}

function FieldworkSources({ onOpen }: { onOpen: OpenImage }) {
  const section = useRef<HTMLElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const [inFlow, setInFlow] = useState(false)

  // The sticky travel is divided into three equal reading intervals.
  function geometry() {
    const scene = section.current!
    const primary = panel.current!
    const header = parseFloat(getComputedStyle(scene).getPropertyValue('--header'))
    return {
      start: scrollY + scene.getBoundingClientRect().top - header,
      interval: Math.max(1, (scene.offsetHeight - primary.offsetHeight) / sources.length),
      inFlow: getComputedStyle(primary).position !== 'sticky',
      header,
    }
  }

  useEffect(() => {
    const scene = section.current!
    const followups = [...scene.querySelectorAll<HTMLElement>('.fieldwork-source-followup')]
    let bounds = geometry()
    let followupStarts: number[] = []
    let near = false
    let primed = false
    let frame = 0
    function update() {
      const next = bounds.inFlow
        ? followupStarts.filter(start => scrollY >= start - 2).length
        : Math.floor((scrollY - bounds.start) / bounds.interval)
      setIndex(Math.max(0, Math.min(sources.length - 1, next)))
    }
    function measure() {
      bounds = geometry()
      followupStarts = bounds.inFlow
        ? followups.map(stage => scrollY + stage.getBoundingClientRect().top - bounds.header)
        : []
      setInFlow(bounds.inFlow)
      update()
    }
    function schedule() {
      if (near && !frame) frame = requestAnimationFrame(() => {
        frame = 0
        update()
      })
    }
    const proximity = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting
      if (!near) return
      measure()
      if (primed) return
      primed = true
      // Pre-decode the upcoming real captures shortly before the source chapter enters.
      for (const image of scene.querySelectorAll<HTMLImageElement>('.fieldwork-source-followup img')) {
        image.loading = 'eager'
        void image.decode().catch(() => {})
      }
    }, { rootMargin: '100% 0px' })
    proximity.observe(scene)
    const observer = new ResizeObserver(measure)
    observer.observe(scene)
    observer.observe(panel.current!)
    const track = scene.closest('.experience')
    if (track) observer.observe(track)
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    motion.addEventListener('change', measure)
    measure()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      proximity.disconnect()
      observer.disconnect()
      cancelAnimationFrame(frame)
      motion.removeEventListener('change', measure)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', measure)
    }
  }, [])

  function jumpTo(next: number) {
    const { start, interval, inFlow } = geometry()
    if (inFlow) {
      const target = section.current!.querySelector<HTMLElement>(`[data-source-step="${next}"]`)!
      target.scrollIntoView({ block: 'start', behavior: 'instant' })
      if (next > 0) target.focus({ preventScroll: true })
    } else {
      window.scrollTo({ top: start + (next + .25) * interval, behavior: 'instant' })
    }
    setIndex(next)
  }

  const primaryIndex = inFlow ? 0 : index
  const source = sources[primaryIndex]
  return (
    <section ref={section} id="memory" className="chapter fieldwork-section fieldwork-sources" data-source-index={index} aria-labelledby="fieldwork-source-title">
      <div ref={panel} className="chapter-panel fieldwork-panel" data-source-step="0">
        <div className="chapter-copy fieldwork-copy">
          <h2 id="fieldwork-source-title">Follow the source.</h2>
          <div className="fieldwork-source-descriptions">
            {sources.map((item, i) => <p key={item.image} inert={i !== primaryIndex}>{item.description}</p>)}
          </div>
          <div className="fieldwork-options" role="group" aria-label="Explore workspace sources">
            {sources.map((item, i) => (
              <button type="button" key={item.image} aria-pressed={i === index} onClick={() => jumpTo(i)}>{item.label}</button>
            ))}
          </div>
        </div>
        <ProductImage image={source.image} onOpen={onOpen} />
      </div>
      {sources.slice(1).map((item, i) => (
        <article key={item.image} className="fieldwork-panel fieldwork-source-followup" data-source-step={i + 1}
          aria-labelledby={`fieldwork-source-${item.image}`} tabIndex={-1}>
          <div className="chapter-copy fieldwork-copy">
            <h3 id={`fieldwork-source-${item.image}`}>{item.label}</h3>
            <p>{item.description}</p>
          </div>
          <ProductImage image={item.image} onOpen={onOpen} />
        </article>
      ))}
    </section>
  )
}

export function FieldworkStory() {
  const story = useRef<HTMLDivElement>(null)
  const [activeImage, setActiveImage] = useState<ImageKey | null>(null)
  const [actualSize, setActualSize] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLButtonElement | null>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const dialogTitle = useId()

  // Oversized panels need ordinary document flow, including after a font or source change.
  useEffect(() => {
    if (!story.current) return
    const panels = story.current.querySelectorAll<HTMLElement>('.chapter-panel')
    function fitPanels() {
      panels.forEach(panel => {
        const available = parseFloat(getComputedStyle(panel).minHeight)
        panel.parentElement?.toggleAttribute('data-flow', panel.offsetHeight > available + 1)
      })
    }
    const observer = new ResizeObserver(fitPanels)
    panels.forEach(panel => observer.observe(panel))
    fitPanels()
    window.addEventListener('resize', fitPanels)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fitPanels)
    }
  }, [])

  const openImage: OpenImage = (image, trigger) => {
    opener.current = trigger
    setActualSize(false)
    setActiveImage(image)
    dialog.current?.showModal()
    viewport.current?.scrollTo(0, 0)
  }

  function toggleSize() {
    setActualSize(current => !current)
    viewport.current?.scrollTo(0, 0)
  }

  return (
    <div className="fieldwork-story" ref={story}>
      <HowItWorks />
      <section id="brainoid" className="chapter fieldwork-section fieldwork-answer" tabIndex={-1} aria-labelledby="fieldwork-answer-title">
        <div className="chapter-panel fieldwork-panel">
          <div className="chapter-copy fieldwork-copy">
            <h2 id="fieldwork-answer-title">What changed in this memory?</h2>
            <p>The revision spells out which project’s material the AI can use. Brainoid keeps the earlier wording alongside it.</p>
            <dl className="fieldwork-revisions" aria-label="Two versions of the same memory topic">
              <div><dt>1 Sept</dt><dd>The Workspace is the boundary.</dd></div>
              <div><dt>14 Sept</dt><dd>The <strong>active Workspace</strong> is the knowledge boundary.</dd></div>
            </dl>
            <a className="fieldwork-text-link" href={links.alpha}>Request alpha access <Arrow /></a>
          </div>
          <ProductImage image="versions" onOpen={openImage} />
        </div>
      </section>

      <FieldworkSources onOpen={openImage} />

      <section id="practice" className="chapter fieldwork-section fieldwork-teaching" aria-labelledby="fieldwork-teaching-title">
        <div className="chapter-panel fieldwork-panel">
          <div className="chapter-copy fieldwork-copy">
            <h2 id="fieldwork-teaching-title">Teach it the way you work.</h2>
            <p>At Timenix, the team gives its AI Employees examples and corrects their attempts. It applies that process to competitor analysis and UX testing.</p>
            <a className="fieldwork-text-link" href={links.proof + '#companies'}>Read the Timenix case study <Arrow /></a>
            <p className="fieldwork-note">Brainoid reports this work from experimental builds. AI Employees require a supporting build and setup.</p>
          </div>
          <figure className="fieldwork-figure fieldwork-case">
            <figcaption>Timenix · Product Manager AI Employee</figcaption>
            <blockquote cite={links.proof + '#companies'}>
              “Follows up on ambiguities and detects issues or inconsistencies in AI coding.”
            </blockquote>
            <p>From Brainoid’s account of the role</p>
          </figure>
        </div>
      </section>

      <section id="ownership" className="chapter fieldwork-section fieldwork-policy" aria-labelledby="fieldwork-policy-title">
        <div className="chapter-panel fieldwork-panel">
          <div className="chapter-copy fieldwork-copy">
            <h2 id="fieldwork-policy-title">Switch models. Keep the memory.</h2>
            <p>Your files and memory stay on your Mac. The workspace rules decide where a request is processed.</p>
            <dl className="fieldwork-routes">
              <div><dt>On your Mac</dt><dd>A local model processes the question on your device.</dd></div>
              <div><dt>In the cloud</dt><dd>An allowed provider receives your question and its context. Retention depends on the route.</dd></div>
            </dl>
            <div className="fieldwork-secondary-links">
              <a className="fieldwork-text-link" href={links.security + '#processing'}>Read the processing options <Arrow /></a>
              <a className="fieldwork-text-link" href="#meeting-layers">Explore the layers <Arrow /></a>
            </div>
          </div>
          <ProductImage image="security" onOpen={openImage} />
        </div>
      </section>

      <div data-layer-sequence>
        <MeetingLayers />

        <section id="compare" className="fieldwork-appendix" aria-label="Feature comparison appendix">
          <FieldworkComparison />
        </section>
      </div>

      <section id="closing" className="chapter fieldwork-section fieldwork-closing" aria-labelledby="fieldwork-closing-title">
        <div className="chapter-panel fieldwork-panel">
          <div className="chapter-copy fieldwork-copy">
            <h2 id="fieldwork-closing-title"><span>Design and own your AI.</span>{' '}<span>Don’t just rent it.</span></h2>
          </div>
          <div className="fieldwork-cloud-window" aria-hidden="true" />
          <div className="closing-actions">
            <div className="closing-alpha">
              <ButtonLink href={links.alpha}>Request alpha access</ButtonLink>
              <p className="closing-availability">Limited alpha 0.0.1 · Apple silicon, macOS 26 or later</p>
            </div>
            <a className="closing-support" href={links.enterprise}>Building a startup? Explore collaboration and setup support <Arrow /></a>
          </div>
        </div>
      </section>

      <dialog ref={dialog} className="fieldwork-dialog" aria-labelledby={dialogTitle}
        onClose={() => {
          setActiveImage(null)
          opener.current?.focus({ preventScroll: true })
        }}
      >
        <div className="fieldwork-dialog-bar">
          <span id={dialogTitle}>{activeImage && appCaptures[activeImage].title}</span>
          <div className="fieldwork-dialog-actions">
            <button type="button" onClick={toggleSize} aria-pressed={actualSize}>{actualSize ? 'Fit image' : 'Actual size'}</button>
            <button type="button" autoFocus onClick={() => dialog.current?.close()}>Close</button>
          </div>
        </div>
        <div className="fieldwork-image-viewport" data-size={actualSize ? 'actual' : 'fit'} ref={viewport}
          tabIndex={actualSize ? 0 : -1} role="region" aria-label="Image detail">
          {activeImage && <img src={appCaptures[activeImage].src} alt={appCaptures[activeImage].alt} />}
        </div>
      </dialog>
    </div>
  )
}
