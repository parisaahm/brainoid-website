import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { KnowledgeStack } from './KnowledgeStack'
import { createMeetingPlayback } from './meetingPlayback'
import { comparisonLayers } from './fieldworkComparisonData'
import { links } from './content'

// Tool labels follow the numbered stack on Brainoid's site.
const toolIcons = {
  'Text documents': 'M4 2.5h6l2 2V13H4z M6 6.5h4 M6 9h4',
  'Recordings': 'M2 7v2 M5 4v8 M8 2v12 M11 5v6 M14 7v2',
  'Past AI interactions': 'M3 5a5.5 5.5 0 1 1-1 4 M2 2.5V6h3.5 M8 5v3l2 1.5',
  'Auto-Memory': 'M3.5 4.5 8 8l4.5-4 M8 8l3 4.5 M2 4.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0 M11 4a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0 M9.5 12.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0',
  'Free local models': 'M2 3h12v8H2z M8 11v2 M5 13h6',
  'Zero-retention open models': 'M8 1.5 13 4v4c0 3-3 5-5 6-2-1-5-3-5-6V4z M5.5 7.8 7.2 9.5l3.2-3.2',
  'Frontier models': 'M4 11.5a3 3 0 0 1-.3-6A4.2 4.2 0 0 1 11.8 5a3.3 3.3 0 1 1 .2 6.5z',
  'Chat': 'M2.5 2.5h11v8H7l-4.5 3z M5 5.5h6 M5 7.5h4',
  'Code': 'M5 5 2 8l3 3 M11 5l3 3-3 3 M9.5 3l-3 10',
  'AI Employees': 'M3 5h10v7.5H3z M8 5V2.5 M1 7.5v2.5 M15 7.5v2.5 M5.5 8v1 M10.5 8v1',
}
type Tool = keyof typeof toolIcons
type Step = { tools: Tool[]; body: string; sources: string[][] }

const steps: Step[] = [
  {
    tools: ['Text documents', 'Recordings', 'Past AI interactions'],
    body: 'In Brainoid’s illustrative Fieldwork project, the brief lives in Notes. Speech turns the discussion into a transcript.',
    sources: [['Notes', links.product + '#notes'], ['Speech', links.product + '#speech']],
  },
  {
    tools: ['Auto-Memory'],
    body: 'Auto-Memory connects a research priority to the sources it came from.',
    sources: [['Auto-Memory guide', links.product + '#memory']],
  },
  {
    tools: ['Free local models', 'Zero-retention open models', 'Frontier models'],
    body: 'Files and memory stay in the workspace when you switch models. Its rules control where requests go.',
    sources: [['Processing options', links.security + '#processing']],
  },
  {
    tools: ['Chat', 'Code'],
    body: 'Chat can use the project’s memory to help explore a question when memory access is on.',
    sources: [['Chat guide', links.product + '#chat']],
  },
  {
    tools: ['AI Employees'],
    body: 'In the teaching example, a person reviews an AI Employee’s work and gives feedback. A supporting build and setup are required.',
    sources: [['Teaching guide', links.product + '#teaching']],
  },
]

const travelPerLayer = 46
const openingFraction = .65
const stepId = (index: number) => 'meeting-layer-' + (index + 1)
const layerIndex = (progress: number) => Math.max(0, Math.min(steps.length - 1, Math.round(progress)))

function layerFromHash(fragment: string) {
  const match = /^#meeting-layer-([1-5])$/.exec(fragment)
  return match ? Number(match[1]) - 1 : null
}

// Each native-scroll interval opens a layer, then holds its final pose for reading.
function stackProgress(beat: number) {
  const position = Math.max(0, Math.min(steps.length, beat))
  const layer = Math.min(steps.length - 1, Math.floor(position))
  const fraction = Math.min(1, (position - layer) / openingFraction)
  return layer - 1 + fraction * fraction * (3 - 2 * fraction)
}

export function MeetingLayers() {
  const interactive = typeof document !== 'undefined'
  const stage = useRef<HTMLDivElement>(null)
  const initialLayerAligned = useRef(false)
  const [pinned, setPinned] = useState(false)
  const [progress, setProgress] = useState(() => interactive ? layerFromHash(location.hash) ?? 0 : 0)
  const activeIndex = layerIndex(progress)

  useEffect(() => {
    const hold = stage.current!
    const section = hold.parentElement!
    const panel = hold.querySelector<HTMLElement>('.meeting-panel')!
    const nav = hold.querySelector<HTMLElement>('.meeting-index nav')!
    const motion = matchMedia('(prefers-reduced-motion: no-preference)')
    const player = createMeetingPlayback({
      count: steps.length, opening: openingFraction,
      draw: beat => setProgress(stackProgress(beat)),
    })
    let bounds = { start: 0, interval: 1, pin: false }
    let selectedLayer = layerFromHash(location.hash)
    let near = false
    let frame = 0

    function update() {
      if (!bounds.pin) return
      const beat = (window.scrollY - bounds.start) / bounds.interval
      if (!motion.matches) {
        setProgress(selectedLayer ?? layerIndex(Math.floor(beat)))
        return
      }
      const visible = !document.hidden && beat >= -.65 && beat <= steps.length + .12
      player.sync(beat, visible, location.hash)
    }

    function measure() {
      // Stack all facts in one grid cell to test the tallest layer at the current text size.
      section.setAttribute('data-meeting-pinned', '')
      const available = parseFloat(getComputedStyle(panel).minHeight)
      const pin = panel.offsetHeight <= available + 1
      section.toggleAttribute('data-meeting-pinned', pin)
      const header = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
      const fitChanged = bounds.pin !== pin
      bounds = {
        start: scrollY + hold.getBoundingClientRect().top - header,
        interval: Math.max(1, (hold.offsetHeight - panel.offsetHeight) / steps.length),
        pin,
      }
      if (fitChanged && !pin) player.reset(true)
      if (fitChanged && selectedLayer !== null) selectLayer(selectedLayer)
      if (!pin) setProgress(layerIndex)
      setPinned(pin)
      update()
    }
    function schedule() {
      if (near && !frame) frame = requestAnimationFrame(() => { frame = 0; update() })
    }
    function selectLayer(index: number) {
      selectedLayer = index
      if (motion.matches && bounds.pin) player.select(index)
      else setProgress(index)
    }
    function navigate() {
      const index = layerFromHash(location.hash)
      if (index !== null) {
        selectLayer(index)
        if (near) update()
        return
      }
      selectedLayer = null
      player.reset(location.hash === '#meeting-layers')
      if (!bounds.pin && location.hash === '#meeting-layers') setProgress(0)
      if (near) update()
    }
    function selectOnClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null
      const index = link instanceof HTMLAnchorElement ? layerFromHash(link.hash) : null
      if (index !== null) selectLayer(index)
    }
    function motionChange() {
      player.reset(true)
      if (selectedLayer !== null) selectLayer(selectedLayer)
      update()
    }
    function handoffPosition() {
      if (!near || !bounds.pin) return null
      selectedLayer = null
      if (!motion.matches) return null
      const beat = player.takeScroll()
      if (beat === null) return null
      const raw = (window.scrollY - bounds.start) / bounds.interval
      return raw < -.005 || raw > steps.length ? window.scrollY : bounds.start + beat * bounds.interval
    }
    function takeScroll() {
      const top = handoffPosition()
      if (top !== null) window.scrollTo({ top, behavior: 'instant' })
    }
    function wheel(event: WheelEvent) {
      if (!event.cancelable || event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
      const top = handoffPosition()
      if (top === null) return
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
        : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? window.innerHeight : 1
      event.preventDefault()
      window.scrollTo({ top: top + event.deltaY * unit, behavior: 'instant' })
      update()
    }
    function keydown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.target instanceof Element && (event.target.closest('input, textarea, select, [contenteditable="true"]')
        || (event.key === ' ' && event.target.closest('button')))) return
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', ' '].includes(event.key)) takeScroll()
    }
    function pointerdown(event: PointerEvent) {
      if (near && bounds.pin && (event.clientX >= document.documentElement.clientWidth || event.button === 1)) {
        selectedLayer = null
        player.pause()
      }
    }
    function focusReading(event: FocusEvent) {
      if (event.target instanceof Element && event.target.closest('.meeting-sources')) player.pause()
    }
    const proximity = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting
      if (near) {
        window.addEventListener('wheel', wheel, { passive: false })
        measure()
      } else {
        window.removeEventListener('wheel', wheel)
        update()
      }
    }, { rootMargin: '600px 0px' })
    proximity.observe(hold)
    const observer = new ResizeObserver(measure)
    observer.observe(panel)
    const experience = hold.closest('.experience')
    if (experience) observer.observe(experience)
    motion.addEventListener('change', motionChange)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('hashchange', navigate)
    window.addEventListener('touchmove', takeScroll, { passive: true })
    window.addEventListener('keydown', keydown)
    window.addEventListener('pointerdown', pointerdown)
    document.addEventListener('visibilitychange', update)
    panel.addEventListener('focusin', focusReading)
    nav.addEventListener('click', selectOnClick)
    measure()
    navigate()
    return () => {
      cancelAnimationFrame(frame)
      proximity.disconnect()
      observer.disconnect()
      motion.removeEventListener('change', motionChange)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('wheel', wheel)
      window.removeEventListener('touchmove', takeScroll)
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('pointerdown', pointerdown)
      document.removeEventListener('visibilitychange', update)
      panel.removeEventListener('focusin', focusReading)
      nav.removeEventListener('click', selectOnClick)
      player.stop()
    }
  }, [])

  // Fonts above the selector can move the marker after the first anchor jump.
  useEffect(() => {
    if (initialLayerAligned.current) return
    const hash = location.hash
    if (layerFromHash(hash) === null) {
      initialLayerAligned.current = true
      return
    }
    let cancelled = false
    let frame = 0
    function align() {
      if (!cancelled && location.hash === hash) {
        document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'instant', block: 'start' })
      }
    }
    function cancel() {
      initialLayerAligned.current = true
      cancelled = true
      cancelAnimationFrame(frame)
    }
    window.addEventListener('wheel', cancel, { passive: true, once: true })
    window.addEventListener('pointerdown', cancel, { once: true })
    window.addEventListener('touchstart', cancel, { passive: true, once: true })
    window.addEventListener('keydown', cancel, { once: true })
    frame = requestAnimationFrame(align)
    void document.fonts.ready.then(() => {
      if (!cancelled) frame = requestAnimationFrame(() => {
        align()
        initialLayerAligned.current = true
      })
    })
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      window.removeEventListener('wheel', cancel)
      window.removeEventListener('pointerdown', cancel)
      window.removeEventListener('touchstart', cancel)
      window.removeEventListener('keydown', cancel)
    }
  }, [pinned])

  const layout = {
    '--meeting-travel': travelPerLayer * steps.length + 'svh',
    '--meeting-fact-opacity': 1 - .5 * Math.abs(Math.max(0, progress) - activeIndex),
  } as CSSProperties
  return <section id="meeting-layers" className="meeting-layers" data-meeting-active={activeIndex + 1}
    data-meeting-interactive={interactive || undefined} aria-labelledby="hero-title">
    <div ref={stage} className="meeting-stage" style={layout}>
      <div className="meeting-stops" aria-hidden="true">
        {steps.map((_, i) => <span key={i} id={interactive ? stepId(i) : undefined}
          style={{ top: pinned ? `calc(${(i + openingFraction + .07) * travelPerLayer}svh + 3px)` : 0 }}/>)}
      </div>
      <div className="meeting-panel">
        <div className="meeting-index">
          <h3 id="hero-title">Five layers, one app.</h3>
          <nav aria-label="Product layers">
            <ol aria-labelledby="hero-title" role="list">
              {steps.map((_, i) => <li key={i}>
                <a href={'#' + stepId(i)} aria-current={activeIndex === i ? 'step' : undefined}>
                  <span className="meeting-index-number">{String(i + 1).padStart(2, '0')}</span>
                  <span className="meeting-index-name">{comparisonLayers[i].name}</span>
                </a>
              </li>)}
            </ol>
          </nav>
        </div>
        <div className="meeting-visual"><KnowledgeStack activeIndex={activeIndex} progress={progress}/></div>
        <div className="meeting-details">
          {steps.map(({ tools, body, sources }, i) =>
            <article key={i} id={interactive ? undefined : stepId(i)} className="meeting-step" data-meeting-step={i + 1}
              data-meeting-current={activeIndex === i ? '' : undefined} inert={interactive && i !== activeIndex}
              aria-labelledby={'meeting-title-' + (i + 1)}>
              <h4 id={'meeting-title-' + (i + 1)}>{comparisonLayers[i].name}</h4>
              <ul className="meeting-tools" role="list">
                {tools.map(tool => <li key={tool}>
                  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
                    <path d={toolIcons[tool]}/>
                  </svg>
                  <span>{tool}</span>{tool === 'Code' && <small>Optional</small>}
                </li>)}
              </ul>
              <p>{body}</p>
              <div className="meeting-sources">
                {sources.map(([label, href]) => <a key={href} href={href}>{label} <span aria-hidden="true">↗</span></a>)}
                <a href={'#comparison-layer-' + (i + 1)} aria-label={'Compare ' + comparisonLayers[i].name + ' with other tools'}>Compare this layer <span aria-hidden="true">↓</span></a>
              </div>
            </article>
          )}
        </div>
        <a className="meeting-compare-link" href="#compare-by-layer">Compare by layer <span aria-hidden="true">↘</span></a>
      </div>
    </div>
  </section>
}
