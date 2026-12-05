export interface FieldworkFrame {
  index: number
  start: number
  end: number
  entry: number
  progress: number
  exit: number
}

export function createFieldworkScroll(sections: HTMLElement[]) {
  const scenes = sections.map(section => ({
    section,
    start: 0,
    bottom: 0,
    panelHeight: 0,
    sticky: false,
    entry: NaN,
    progress: NaN,
    exit: NaN,
  }))
  let header = 0
  let measured = false
  let lastY = NaN
  let lastHeight = NaN
  let lastFrame: FieldworkFrame | null = null

  function measure(headerHeight: number) {
    header = Math.max(0, headerHeight)
    const scrollY = window.scrollY
    for (const scene of scenes) {
      const box = scene.section.getBoundingClientRect()
      const panel = scene.section.querySelector<HTMLElement>('.chapter-panel, .fieldwork-panel')
      scene.start = box.top + scrollY - header
      scene.bottom = scene.start + box.height
      scene.panelHeight = panel?.offsetHeight ?? box.height
      scene.sticky = !!panel && window.getComputedStyle(panel).position === 'sticky'
    }
    measured = true
    lastY = NaN
  }

  function fraction(y: number, from: number, to: number) {
    if (to <= from) return y >= to ? 1 : 0
    return Math.max(0, Math.min(1, (y - from) / (to - from)))
  }

  function sample(scrollY: number, viewportHeight: number): FieldworkFrame | null {
    if (!measured || !scenes.length) return null
    if (scrollY === lastY && viewportHeight === lastHeight) return lastFrame
    lastY = scrollY
    lastHeight = viewportHeight
    const visibleHeight = Math.max(1, viewportHeight - header)
    const lastIndex = scenes.length - 1
    const active = scrollY >= scenes[0].start - visibleHeight && scrollY <= scenes[lastIndex].bottom
    let index = 0
    while (index < lastIndex && scrollY >= scenes[index + 1].start) index++

    function frameAt(i: number): FieldworkFrame {
      const scene = scenes[i]
      const start = scene.start
      const end = scenes[i + 1]?.start ?? scene.bottom
      // Adjacent scenes share this transition window, including short, naturally scrolling panels.
      const enterFrom = Math.max(start - visibleHeight, scenes[i - 1]?.start ?? -Infinity)
      const exitFrom = Math.max(start, end - visibleHeight)
      const pinned = scene.sticky && scene.panelHeight <= visibleHeight + 1
      const travel = scene.bottom - start - (pinned ? scene.panelHeight : visibleHeight)
      const progressEnd = travel > 0 ? Math.min(end, start + travel) : end
      return {
        index: i, start, end,
        entry: fraction(scrollY, enterFrom, start),
        progress: fraction(scrollY, start, progressEnd),
        exit: fraction(scrollY, exitFrom, end),
      }
    }

    function applyFrame(frame: FieldworkFrame) {
      const scene = scenes[frame.index]
      for (const name of ['entry', 'progress', 'exit'] as const) {
        const value = Math.round(frame[name] * 10000) / 10000
        if (value === scene[name]) continue
        scene.section.style.setProperty(`--fieldwork-${name}`, String(value))
        scene[name] = value
      }
    }

    const previous = lastFrame?.index
    // Settle panels skipped by a hash jump or by leaving the story in either direction.
    if (previous !== undefined && (!active || previous !== index)) {
      for (let i = Math.max(0, previous - 1); i <= Math.min(lastIndex, previous + 1); i++) {
        if (!active || Math.abs(index - i) > 1) applyFrame(frameAt(i))
      }
    }
    lastFrame = null
    if (active) {
      for (let i = Math.max(0, index - 1); i <= Math.min(lastIndex, index + 1); i++) {
        const frame = frameAt(i)
        applyFrame(frame)
        if (i === index) lastFrame = frame
      }
    }
    return lastFrame
  }

  return { measure, sample }
}
