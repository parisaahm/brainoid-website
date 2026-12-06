import { useEffect, useRef, type ReactNode } from 'react'
import { hasMapHistoryReading } from './HowItWorks'
import { mountScrollSteps } from './scrollSteps'

type Stop = { group: number; first: number; last: number }

export function LayerComparisonStory({ children }: { children: ReactNode }) {
  const stageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const stage = stageRef.current!
    const panel = stage.querySelector<HTMLElement>('.fw-layer-panel')!
    const tables = panel.querySelector<HTMLElement>('.fw-layer-tables')!
    const matrices = [...tables.querySelectorAll<HTMLElement>('[data-comparison-layer]')].map(el => ({
      el, rows: [...el.querySelectorAll<HTMLElement>('tr[data-criterion]')],
    }))
    const ticks = [...panel.querySelectorAll<HTMLElement>('.fw-layer-progress i')]
    const range = panel.querySelector<HTMLElement>('.fw-layer-range')!
    const status = panel.querySelector<HTMLElement>('.fw-layer-status')!
    const previous = panel.querySelector<HTMLButtonElement>('.fw-layer-previous')!
    const next = panel.querySelector<HTMLButtonElement>('.fw-layer-next')!
    let stops: Stop[] = []
    let current = 0
    let destroyed = false
    let frame = 0

    function show(index: number) {
      const stop = stops[index]
      if (!stop) return
      if (index !== current) stage.dataset.direction = index < current ? 'backward' : 'forward'
      current = index
      matrices.forEach(({ el, rows }, group) => {
        const selected = group === stop.group
        el.toggleAttribute('data-current', selected)
        rows.forEach((row, i) => {
          const visible = selected && i >= stop.first && i <= stop.last
          row.toggleAttribute('data-current', visible)
          if (visible) row.style.setProperty('--row-order', String(Math.min(3, i - stop.first)))
        })
        ticks[group].toggleAttribute('data-current', selected)
        ticks[group].toggleAttribute('data-complete', group < stop.group)
      })
      stage.dataset.layer = String(stop.group + 1)
      stage.dataset.stop = String(index + 1)
      previous.setAttribute('aria-disabled', String(index === 0))
      next.setAttribute('aria-disabled', String(index === stops.length - 1))
      const rowCount = matrices[stop.group].rows.length
      const whole = stop.last - stop.first + 1 === rowCount
      const rangeLabel = whole ? '' : stop.first === stop.last
        ? 'Feature ' + (stop.first + 1) + ' of ' + rowCount
        : 'Features ' + (stop.first + 1) + '–' + (stop.last + 1) + ' of ' + rowCount
      if (range.textContent !== rangeLabel) range.textContent = rangeLabel
      const heading = matrices[stop.group].el.querySelector('h3')!.textContent
      const announcement = heading + (rangeLabel ? '. ' + rangeLabel : '')
      if (status.textContent !== announcement) status.textContent = announcement
    }

    function measureStops() {
      // Measure the actual labels, qualifications and status cells, including user font sizes.
      stage.setAttribute('data-measuring', '')
      const header = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
      const available = innerHeight - header - (panel.offsetHeight - tables.offsetHeight) - 3
      const limit = tables.clientWidth <= 650 ? 2 : Infinity
      const result: Stop[] = []
      let tallest = 0
      for (const [group, { el, rows }] of matrices.entries()) {
        const heights = rows.map(row => row.getBoundingClientRect().height)
        const overhead = el.getBoundingClientRect().height - heights.reduce((sum, height) => sum + height, 0)
        const room = available - overhead
        if (heights.some(height => height > room)) {
          result.length = 0
          break
        }
        let first = 0, used = 0
        heights.forEach((height, i) => {
          if (i > first && (used + height > room || i - first >= limit)) {
            result.push({ group, first, last: i - 1 })
            tallest = Math.max(tallest, overhead + used)
            first = i
            used = 0
          }
          used += height
        })
        result.push({ group, first, last: rows.length - 1 })
        tallest = Math.max(tallest, overhead + used)
      }
      stops = result
      stage.style.setProperty('--comparison-page-height', Math.ceil(tallest) + 'px')
      stage.dataset.stops = String(stops.length)
      show(Math.min(current, stops.length - 1))
      stage.removeAttribute('data-measuring')
      return stops.length
    }

    const controller = mountScrollSteps(stage, panel, measureStops, show)

    function go(direction: number) {
      const index = current + direction
      if (!stage.hasAttribute('data-pinned') || index < 0 || index >= stops.length) return false
      if (tables.contains(document.activeElement)) panel.focus({ preventScroll: true })
      controller.navigate(index)
      return true
    }
    const goBack = () => go(-1)
    const goForward = () => go(1)
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest('dialog[open], input, select, textarea, [contenteditable]:not([contenteditable="false"])')) return
      const inPanel = panel.contains(target)
      if (!inPanel && target?.closest('header.header, a[href], button, summary')) return
      const isSpace = event.key === ' ' && !target?.closest('a[href], button, summary')
      const direction = event.key === 'PageDown' || (isSpace && !event.shiftKey) || (inPanel && event.key === 'ArrowDown') ? 1
        : event.key === 'PageUp' || (isSpace && event.shiftKey) || (inPanel && event.key === 'ArrowUp') ? -1 : 0
      if (!direction || !stage.hasAttribute('data-pinned')) return
      const header = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
      if (Math.abs(panel.getBoundingClientRect().top - header) > 2) return
      if (go(direction)) event.preventDefault()
    }
    previous.addEventListener('click', goBack)
    next.addEventListener('click', goForward)
    window.addEventListener('keydown', onKeyDown)

    function alignHash() {
      if (!stage.hasAttribute('data-pinned')) return
      const match = /^#comparison-layer-([1-5])(?:-feature-(\d+)|-title)?$/.exec(location.hash)
      if (!match) return
      const group = Number(match[1]) - 1, row = Number(match[2] || 0)
      const index = stops.findIndex(stop => stop.group === group && row >= stop.first && row <= stop.last)
      if (index >= 0) controller.navigate(index)
    }
    function scheduleAlignment() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(alignHash)
    }
    // A repeated link to the current fragment does not produce a hashchange.
    function repeatLink(event: MouseEvent) {
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null
      if (link && link.origin === location.origin && link.pathname === location.pathname &&
        link.hash === location.hash && link.hash.startsWith('#comparison-layer-')) scheduleAlignment()
    }
    let initialAlignment = !hasMapHistoryReading()
    const cancelInitial = () => { initialAlignment = false }
    window.addEventListener('pointerdown', cancelInitial, { once: true, passive: true })
    window.addEventListener('wheel', cancelInitial, { once: true, passive: true })
    window.addEventListener('keydown', cancelInitial, { once: true })
    window.addEventListener('hashchange', scheduleAlignment)
    document.addEventListener('click', repeatLink)
    if (initialAlignment) scheduleAlignment()
    void document.fonts.ready.then(() => {
      if (destroyed) return
      controller.measure()
      if (initialAlignment) scheduleAlignment()
    })
    return () => {
      destroyed = true
      cancelAnimationFrame(frame)
      controller.dispose()
      previous.removeEventListener('click', goBack)
      next.removeEventListener('click', goForward)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('hashchange', scheduleAlignment)
      document.removeEventListener('click', repeatLink)
      window.removeEventListener('pointerdown', cancelInitial)
      window.removeEventListener('wheel', cancelInitial)
      window.removeEventListener('keydown', cancelInitial)
    }
  }, [])

  return <div ref={stageRef} className="fw-layer-stage">
    <div className="fw-layer-panel" role="group" aria-labelledby="compare-by-layer-title" tabIndex={0}>
      {children}
      <div className="fw-layer-controls">
        <span className="fw-layer-range"/>
        <span className="fw-layer-status visually-hidden" role="status"/>
        <div className="fw-layer-nav" role="group" aria-label="Comparison pages">
          <button className="fw-layer-previous" type="button" aria-controls="comparison-layer-tables" aria-disabled="true">
            <span aria-hidden="true">←</span> Previous
          </button>
          <button className="fw-layer-next" type="button" aria-controls="comparison-layer-tables" aria-disabled="true">
            Next <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </div>
  </div>
}
