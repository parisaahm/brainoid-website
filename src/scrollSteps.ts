type ScrollOptions = {
  input?: 'document' | 'stepped'
  nextSection?: HTMLElement | null
  onVisibility?: (visible: boolean) => void
  onProgress?: (fraction: number) => void
}

export function mountScrollSteps(
  stage: HTMLElement, panel: HTMLElement, count: number | (() => number),
  onStep: (index: number) => void, options: ScrollOptions = {},
) {
  const documentScroll = options.input === 'document'
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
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
  let near = false
  let manualReading: { y: number; beat: number } | null = null

  function show(index: number) {
    if (selected === index) return
    selected = index
    onStep(index)
  }
  function position() { return offset - stage.getBoundingClientRect().top }
  function update() {
    if (last < 0 || (!pinned && !documentScroll)) return
    const beat = !pinned && manualReading
      ? manualReading.beat + (scrollY - manualReading.y) / stride
      : position() / stride
    show(Math.max(0, Math.min(last, documentScroll ? Math.floor(beat) : Math.round(beat))))
    options.onProgress?.(last > 0 ? Math.max(0, Math.min(1, beat / last)) : 1)
  }
  function schedule() {
    if ((pinned || documentScroll) && (near || !documentScroll) && !frame) {
      frame = requestAnimationFrame(() => { frame = 0; update() })
    }
  }
  function measure() {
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
    pinned = last >= 0 && !(documentScroll && reducedMotion.matches) && panel.offsetHeight <= usableHeight + 2
    stage.toggleAttribute('data-pinned', pinned)
    if (pinned !== wasPinned) manualReading = null
    if (documentScroll && !pinned && last >= 0) {
      // Follow the figure as it passes the header. Leave its lower half in
      // view for the last caption, without adding any blank scroll distance.
      // Wrapping a longer live caption must not move its own step boundary.
      const figureHeight = panel.offsetHeight - (readingCaption?.offsetHeight ?? 0)
      const remaining = Math.min(figureHeight * .55, usableHeight * .5)
      stride = Math.max(1, (figureHeight - remaining) / (last + 1))
    }
    if (pinned || (documentScroll && last >= 0)) update()
    else { selected = -1; onStep(0) }
  }
  function navigate(index: number) {
    if (index < 0 || index > last) return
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
    const top = documentScroll ? Math.ceil(start + Math.min(last, index + .2) * stride) : start + index * stride
    window.scrollTo({ top, behavior: 'instant' })
    if (!documentScroll) show(index)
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

    update()
    const next = selected + direction
    if (next >= 0 && next <= last) return next
    if (direction > 0 && options.nextSection) return 'exit'
  }
  function followStop(stop: number | 'exit', moveFocus = false) {
    if (stop === 'exit') {
      if (moveFocus) options.nextSection?.focus({ preventScroll: true })
      options.nextSection?.scrollIntoView({ block: 'start', behavior: 'instant' })
    } else navigate(stop)
  }
  function isInsideDialog(target: EventTarget | null) {
    return target instanceof Element && target.closest('dialog[open]') !== null
  }
  function documentWheel(event: WheelEvent) {
    if (!pinned || event.ctrlKey || !event.cancelable || !event.deltaY ||
      Math.abs(event.deltaX) > Math.abs(event.deltaY) || isInsideDialog(event.target)) return

    const direction = Math.sign(event.deltaY)
    const now = performance.now()
    if (now - lastWheel > 160 || direction !== wheelDirection) {
      documentGestureHandled = false
      wheelDistance = 0
    }
    lastWheel = now
    wheelDirection = direction
    // An inertial tail belongs to the gesture that reached the current stop,
    // including the gesture that just entered or left the chapter.
    if (documentGestureHandled) { event.preventDefault(); return }

    const distance = Math.abs(event.deltaY) * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1)
    const stop = documentStop(direction, distance)
    if (stop === undefined) return
    event.preventDefault()
    wheelDistance += distance
    if (stop !== selected && wheelDistance < 8) return
    documentGestureHandled = true
    followStop(stop)
  }
  function documentKey(event: KeyboardEvent) {
    if (event.target !== stage || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const direction = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    if (!direction) return
    let stop: number | 'exit' | undefined
    if (pinned) stop = documentStop(direction, 0)
    else {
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
  function touchStart(event: TouchEvent) {
    touchY = event.touches[0].clientY
    touchX = event.touches[0].clientX
    touchHandled = false
  }
  function touchMove(event: TouchEvent) {
    if (!event.cancelable || event.touches.length !== 1) return
    if (documentScroll && isInsideDialog(event.target)) return
    if (touchHandled) { event.preventDefault(); return }
    const dy = touchY - event.touches[0].clientY
    if (!dy || Math.abs(dy) < Math.abs(touchX - event.touches[0].clientX)) return
    const direction = Math.sign(dy)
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
  if (documentScroll) {
    reducedMotion.addEventListener('change', measure)
    window.addEventListener('wheel', documentWheel, { passive: false })
    stage.addEventListener('keydown', documentKey)
  }
  stage.addEventListener('touchstart', touchStart, { passive: true })
  stage.addEventListener('touchmove', touchMove, { passive: false })
  window.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', measure)
  measure()
  function dispose() {
    cancelAnimationFrame(frame)
    observer.disconnect()
    visible.disconnect()
    reducedMotion.removeEventListener('change', measure)
    nearby.disconnect()
    stage.removeEventListener('touchstart', touchStart)
    stage.removeEventListener('touchmove', touchMove)
    stage.removeEventListener('keydown', documentKey)
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', measure)
    window.removeEventListener('wheel', wheel)
    window.removeEventListener('wheel', documentWheel)
  }
  return { navigate, measure, dispose }
}
