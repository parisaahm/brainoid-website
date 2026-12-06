type ScrollOptions = {
  input?: 'document' | 'stepped'
  nextSection?: HTMLElement | null
  onVisibility?: (visible: boolean) => void
  onPinnedChange?: (pinned: boolean) => void
  onProgress?: (fraction: number) => void
}

export type DocumentScrollReading = { beat: number; flowFraction?: number }

const layoutScroll = 'scroll-layout-adjusted'

export function restoreScrollAfterLayout(stage: HTMLElement, top: number) {
  window.scrollTo({ top, behavior: 'instant' })
  stage.dispatchEvent(new Event(layoutScroll))
}

export function mountScrollSteps(
  stage: HTMLElement, panel: HTMLElement, count: number | (() => number),
  onStep: (index: number) => void, options: ScrollOptions = {},
) {
  const documentScroll = options.input === 'document'
  const readingCaption = documentScroll ? panel.querySelector('figcaption') : null
  let last = 0
  let pinned = false
  let selected = -1
  let offset = 0
  let stride = 1
  let frame = 0
  let lastWheel = -Infinity
  let steppedAt = -Infinity
  let wheelDirection = 0
  let wheelDistance = 0
  let advanced = false
  let documentGestureHandled = false
  let lastWheelDistance = 0
  let stepWheelDistance = 0
  let wheelStopY = 0
  let near = false
  let manualReading: { y: number; beat: number } | null = null
  let viewport: { width: number; height: number; start: number } | null = null
  let naturalHeight = 1
  let lastReading: DocumentScrollReading | null = null
  let crossing: { direction: number; frame: number } | null = null
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

  function cancelCrossing() {
    if (crossing) cancelAnimationFrame(crossing.frame)
    crossing = null
  }

  function crossChapter(top: number) {
    cancelCrossing()
    const from = scrollY
    const distance = top - from
    if (reducedMotion.matches || Math.abs(distance) < 3) {
      window.scrollTo({ top, behavior: 'instant' })
      return
    }
    const motion = { direction: Math.sign(distance), frame: 0 }
    crossing = motion
    const start = performance.now()
    const duration = Math.min(580, 220 + Math.abs(distance) * .42)
    let lastY = from
    function move(now: number) {
      // A scrollbar drag, link or browser navigation takes control immediately.
      if (Math.abs(scrollY - lastY) > 2) { cancelCrossing(); return }
      const t = reducedMotion.matches ? 1 : Math.max(0, Math.min(1, (now - start) / duration))
      const eased = t * t * (3 - 2 * t)
      window.scrollTo({ top: from + distance * eased, behavior: 'instant' })
      lastY = scrollY
      if (t < 1) motion.frame = requestAnimationFrame(move)
      else { crossing = null; wheelStopY = lastY }
    }
    motion.frame = requestAnimationFrame(move)
  }

  function show(index: number) {
    if (selected === index) return
    selected = index
    onStep(index)
  }
  function position() { return offset - stage.getBoundingClientRect().top }
  function beatAt(at: number) {
    return !pinned && manualReading
      ? manualReading.beat + (scrollY - manualReading.y) / stride
      : (at + (documentScroll && pinned ? 1 : 0)) / stride
  }
  function readingAt(at: number, beat: number): DocumentScrollReading | null {
    // The last pinned stop is the beginning of the handoff to the next chapter.
    // A reader already past that stop should keep their normal document position.
    if (at < -2 || at > (pinned ? last * stride + 2 : naturalHeight - 2)) return null
    // The pixel tolerance used to select a stop must not accumulate over resizes.
    const savedBeat = pinned ? Math.max(Math.floor(beat), at / stride) : beat
    return {
      beat: Math.max(0, Math.min(last, savedBeat)),
      flowFraction: pinned ? undefined : Math.max(0, at / naturalHeight),
    }
  }
  function viewportChanged() {
    return !!viewport && (viewport.width !== innerWidth || viewport.height !== innerHeight)
  }
  function getReading() {
    if (!documentScroll || last < 0) return null
    if (viewportChanged()) return lastReading
    const at = position()
    return readingAt(at, beatAt(at))
  }
  function restoreReading(reading: DocumentScrollReading) {
    if (!documentScroll || last < 0) return
    cancelCrossing()
    const beat = Math.max(0, Math.min(last, reading.beat))
    const start = scrollY - position()
    let top = start + beat * stride
    if (!pinned) {
      const caption = stage.querySelector<HTMLElement>(`[data-how-step="${Math.floor(beat)}"]`)
      if (reading.flowFraction !== undefined) top = start + reading.flowFraction * naturalHeight
      else if (beat >= 1 && caption?.getClientRects().length) {
        top = scrollY + caption.getBoundingClientRect().top - offset
      }
      manualReading = { y: Math.round(top), beat }
    }
    restoreScrollAfterLayout(stage, Math.round(top))
  }
  function update() {
    if (last < 0 || (!pinned && !documentScroll) || (documentScroll && viewportChanged())) return
    const at = position()
    const beat = beatAt(at)
    if (documentScroll) lastReading = readingAt(at, beat)
    show(Math.max(0, Math.min(last, documentScroll ? Math.floor(beat) : Math.round(beat))))
    options.onProgress?.(last > 0 ? Math.max(0, Math.min(1, beat / last)) : 1)
  }
  function schedule() {
    if ((pinned || documentScroll) && (near || !documentScroll) && !frame) {
      frame = requestAnimationFrame(() => { frame = 0; update() })
    }
  }
  function measure() {
    const resized = documentScroll && viewportChanged()
    const saved = lastReading
    const firstMeasure = viewport === null
    const previousStride = stride
    const previousNaturalHeight = naturalHeight
    offset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
    stage.toggleAttribute('data-pinned', true)
    last = (typeof count === 'function' ? count() : count) - 1
    if (documentScroll) {
      // Each transition gets one interval. The last step starts at the sticky exit.
      stage.style.setProperty('--scroll-step-travel', Math.max(0, last) * 46 + 'svh')
      const travel = stage.getBoundingClientRect().height - panel.getBoundingClientRect().height
      stride = Math.max(1, travel / Math.max(1, last))
    } else {
      stride = Math.round(Math.max(160, Math.min(380, innerHeight * .45)))
      stage.style.setProperty('--scroll-step-stride', stride + 'px')
      stage.style.setProperty('--scroll-step-travel', stride * Math.max(0, last) + 'px')
    }
    const usableHeight = Math.max(1, innerHeight - offset)
    const wasPinned = pinned
    pinned = last >= 0 && panel.offsetHeight <= usableHeight + 2
    stage.toggleAttribute('data-pinned', pinned)
    if (documentScroll) stage.toggleAttribute('data-natural', !pinned)
    if (pinned !== wasPinned) manualReading = null
    if (documentScroll && !pinned && last >= 0) {
      // Follow the figure as it passes the header. Leave its lower half in
      // view for the last caption, without adding any blank scroll distance.
      // Wrapping a longer live caption must not move its own step boundary.
      const figureHeight = panel.offsetHeight - (readingCaption?.offsetHeight ?? 0)
      const remaining = Math.min(figureHeight * .55, usableHeight * .5)
      stride = Math.max(1, (figureHeight - remaining) / (last + 1))
      naturalHeight = stage.offsetHeight
    }
    const start = documentScroll ? scrollY - position() : 0
    const pinChanged = pinned !== wasPinned
    // Mobile browser chrome can resize the viewport without moving the panel or its stops.
    const reflowed = resized && (Math.abs(start - (viewport?.start ?? start)) > 1 ||
      Math.abs(stride - previousStride) > .5 || naturalHeight !== previousNaturalHeight)
    if (pinChanged || reflowed) cancelCrossing()
    viewport = { width: innerWidth, height: innerHeight, start }
    if (firstMeasure || pinChanged) options.onPinnedChange?.(pinned)
    if (saved && (reflowed || pinChanged)) restoreReading(saved)
    else if (pinned || (documentScroll && last >= 0)) update()
    else { selected = -1; onStep(0) }
  }
  function navigate(index: number) {
    if (index < 0 || index > last) return
    cancelCrossing()
    if (!pinned) {
      if (documentScroll) {
        // In natural flow a click changes the figure in place. Resume
        // relative to that choice when the reader actually scrolls again.
        manualReading = { y: scrollY, beat: index + .5 }
        update()
      }
      return
    }
    const start = scrollY - position()
    const top = Math.round(start + index * stride)
    window.scrollTo({ top, behavior: 'instant' })
    if (documentScroll) {
      update()
    } else show(index)
  }
  function canStep(direction: number) {
    return pinned && position() >= -2 && position() <= last * stride + 2 &&
      selected + direction >= 0 && selected + direction <= last
  }
  function documentStop(direction: number, distance: number) {
    if (!pinned) return
    const at = position()
    const end = last * stride
    // Stop at the chapter boundary even when the incoming delta would cross
    // multiple steps before the next scroll event.
    if (at < -1) return direction > 0 && at + distance >= -1 ? 0 : undefined
    if (at > end + 2) return direction < 0 && at - distance <= end + 2 ? last : undefined

    const current = Math.max(0, Math.min(last, Math.floor((at + 1) / stride)))
    const next = current + direction
    if (next >= 0 && next <= last) return next
    if (direction > 0 && options.nextSection) return 'exit'
  }
  function followStop(stop: number | 'exit', moveFocus = false) {
    if (stop === 'exit') {
      const next = options.nextSection
      if (!next) return
      if (moveFocus) next.focus({ preventScroll: true })
      crossChapter(Math.round(scrollY + next.getBoundingClientRect().top - offset))
    } else if (stop === last && (crossing || position() > last * stride + 2)) {
      if (moveFocus) stage.focus({ preventScroll: true })
      crossChapter(Math.round(scrollY - position() + last * stride))
    } else navigate(stop)
  }
  // Keep the tail of the gesture on its way to the same stop. An opposite
  // gesture turns around from the current frame in the chapter transition.
  function duringCrossing(direction: number, moveFocus = false) {
    if (!crossing) return false
    if (direction !== crossing.direction) followStop(direction > 0 ? 'exit' : last, moveFocus)
    return true
  }
  function isInsideDialog(target: EventTarget | null) {
    return target instanceof Element && target.closest('dialog[open]') !== null
  }
  function documentWheel(event: WheelEvent) {
    if (!pinned || event.defaultPrevented || event.ctrlKey || !event.cancelable || !event.deltaY ||
      Math.abs(event.deltaX) > Math.abs(event.deltaY) || isInsideDialog(event.target)) return

    const direction = Math.sign(event.deltaY)
    const now = performance.now()
    if (duringCrossing(direction)) { lastWheel = now; event.preventDefault(); return }
    const distance = Math.abs(event.deltaY) * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1)
    const gap = now - lastWheel
    const previousDistance = lastWheelDistance
    lastWheelDistance = distance
    if (gap > 160 || direction !== wheelDirection || (documentGestureHandled && Math.abs(scrollY - wheelStopY) > 2)) {
      documentGestureHandled = false
      wheelDistance = 0
    }
    lastWheel = now
    wheelDirection = direction

    if (documentGestureHandled) {
      // A fading trackpad tail stays on this scene. A renewed push or a
      // continuously turning wheel can advance again without going idle.
      if (distance < previousDistance * .85) wheelDistance = 0
      wheelDistance += distance
      const elapsed = now - steppedAt
      const newPush = distance >= 8 && distance > previousDistance * 1.5
      const nextClick = gap >= 65 && distance >= 40 && distance >= previousDistance * .9
      const sustained = elapsed >= 340 && wheelDistance >= 72 && (distance >= stepWheelDistance * .6 || elapsed >= 650)
      if (!(elapsed >= 90 && (newPush || nextClick)) && !sustained) { event.preventDefault(); return }
      documentGestureHandled = false
      wheelDistance = 0
    }
    const stop = documentStop(direction, distance)
    if (stop === undefined) return
    event.preventDefault()
    wheelDistance += distance
    if (stop !== selected && wheelDistance < 8) return
    documentGestureHandled = true
    steppedAt = now
    stepWheelDistance = distance
    wheelDistance = 0
    followStop(stop)
    wheelStopY = scrollY
  }
  function documentKey(event: KeyboardEvent) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || isInsideDialog(event.target)) return
    if (event.target instanceof Element && event.target.closest('input, textarea, select, button, a, [contenteditable="true"]')) return
    const pageKey = event.key === 'PageDown' || event.key === 'PageUp' || event.key === ' '
    const direction = pageKey ? (event.key === 'PageUp' || event.shiftKey ? -1 : 1) :
      event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    if (!direction) return
    if (duringCrossing(direction, true)) { event.preventDefault(); return }
    let stop: number | 'exit' | undefined
    if (pinned) stop = documentStop(direction, pageKey ? innerHeight * .875 : 40)
    else {
      if (event.target !== stage) return
      const { top, bottom } = panel.getBoundingClientRect()
      if (top >= innerHeight || bottom <= offset) return
      const next = selected + direction
      if (next >= 0 && next <= last) stop = next
      else if (direction > 0 && options.nextSection) stop = 'exit'
    }
    if (stop === undefined) return
    event.preventDefault()
    if (!event.repeat) followStop(stop, true)
  }
  function wheel(event: WheelEvent) {
    if (event.ctrlKey || !event.cancelable || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
    const direction = Math.sign(event.deltaY)
    const now = performance.now()
    if (!canStep(direction)) {
      if (advanced && direction === wheelDirection && now - lastWheel < 150 && now - steppedAt < 280) {
        lastWheel = now
        event.preventDefault()
      }
      return
    }
    if (now - lastWheel > 150 || direction !== wheelDirection) { advanced = false; wheelDistance = 0 }
    lastWheel = now
    wheelDirection = direction
    event.preventDefault()
    wheelDistance += Math.abs(event.deltaY) * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1)
    if ((!advanced && wheelDistance >= 8) || (now - steppedAt > 360 && wheelDistance >= 90)) {
      advanced = true
      steppedAt = now
      wheelDistance = 0
      navigate(selected + direction)
    }
  }
  let touchY = 0
  let touchX = 0
  let touchHandled = false
  let touchCrossingDirection = 0
  function touchStart(event: TouchEvent) {
    touchY = event.touches[0].clientY
    touchX = event.touches[0].clientX
    touchHandled = false
    touchCrossingDirection = crossing?.direction ?? 0
  }
  function touchMove(event: TouchEvent) {
    if (!event.cancelable || event.touches.length !== 1) return
    if (documentScroll && isInsideDialog(event.target)) return
    if (event.currentTarget === options.nextSection && !touchCrossingDirection) return
    if (touchHandled) { event.preventDefault(); return }
    const dy = touchY - event.touches[0].clientY
    if (!dy || Math.abs(dy) < Math.abs(touchX - event.touches[0].clientX)) return
    const direction = Math.sign(dy)
    if (documentScroll && (crossing || touchCrossingDirection)) {
      event.preventDefault()
      if (Math.abs(dy) >= 25) {
        if (!duringCrossing(direction) && direction !== touchCrossingDirection) {
          followStop(direction > 0 ? 'exit' : last)
        }
        touchHandled = true
      }
      return
    }
    // The swipe started on the map. Claim its first vertical movement so
    // the browser cannot take over and coast past the entry step.
    const stop = documentScroll ? documentStop(direction, Infinity) :
      canStep(direction) ? selected + direction : undefined
    if (stop === undefined) return
    event.preventDefault()
    if (Math.abs(dy) < 25) return
    touchHandled = true
    followStop(stop)
  }
  const visible = new IntersectionObserver(([entry]) => {
    panel.toggleAttribute('data-in-view', entry.isIntersecting)
    options.onVisibility?.(entry.isIntersecting)
  }, { threshold: .4 })
  visible.observe(panel)
  const observer = new ResizeObserver(measure)
  observer.observe(panel)
  const nearby = new IntersectionObserver(([entry]) => {
    near = entry.isIntersecting
    if (documentScroll) {
      if (!near) manualReading = null
      update()
    }
    else if (near) window.addEventListener('wheel', wheel, { passive: false })
    else window.removeEventListener('wheel', wheel)
  })
  nearby.observe(stage)
  const measureRestored = (event: PageTransitionEvent) => { if (event.persisted) measure() }
  if (documentScroll) {
    window.addEventListener('wheel', documentWheel, { passive: false })
    window.addEventListener('keydown', documentKey)
    window.addEventListener('pageshow', measureRestored)
    stage.addEventListener(layoutScroll, update)
    options.nextSection?.addEventListener('touchstart', touchStart, { passive: true })
    options.nextSection?.addEventListener('touchmove', touchMove, { passive: false })
  }
  stage.addEventListener('touchstart', touchStart, { passive: true })
  stage.addEventListener('touchmove', touchMove, { passive: false })
  // The native scrollbar, accessibility tools and browser restoration own
  // their scroll position. Only observe them to update the displayed scene.
  window.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', measure)
  measure()
  function dispose() {
    cancelCrossing()
    cancelAnimationFrame(frame)
    observer.disconnect()
    visible.disconnect()
    nearby.disconnect()
    stage.removeEventListener('touchstart', touchStart)
    stage.removeEventListener('touchmove', touchMove)
    options.nextSection?.removeEventListener('touchstart', touchStart)
    options.nextSection?.removeEventListener('touchmove', touchMove)
    stage.removeEventListener(layoutScroll, update)
    window.removeEventListener('keydown', documentKey)
    window.removeEventListener('pageshow', measureRestored)
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', measure)
    window.removeEventListener('wheel', wheel)
    window.removeEventListener('wheel', documentWheel)
  }
  return { navigate, measure, getReading, restoreReading, dispose }
}
