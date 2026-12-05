type PlaybackOptions = {
  count: number
  opening: number
  draw: (beat: number) => void
}

// One beat opens one plate. The document only scrolls in response to the reader.
export function createMeetingPlayback({ count, opening, draw }: PlaybackOptions) {
  let physical = 0
  let pose = 0
  let inView = false
  let playing = false
  let armed = true
  let readerPaused = false
  let lastFragment = ''
  let timer = 0
  let frame = 0
  let handoff: { at: number; pose: number } | null = null

  function show(beat: number) {
    pose = beat
    draw(beat)
  }

  function stop() {
    window.clearTimeout(timer)
    cancelAnimationFrame(frame)
    playing = false
  }

  // Anchor manual scrubbing to the pose that was on screen when scrolling resumed.
  function scrub(at: number) {
    if (!handoff) return at
    if (at === handoff.at) return handoff.pose
    if (at < handoff.at) return handoff.pose * at / handoff.at
    return handoff.pose + (count - handoff.pose) * (at - handoff.at) / (count - handoff.at)
  }

  function play(singleLayer?: number) {
    stop()
    armed = false
    readerPaused = false
    playing = true
    const first = singleLayer ?? (pose >= count - 1 + opening ? 0 : Math.floor(pose))

    function open(index: number, from: number) {
      const end = index + opening
      const start = performance.now()
      const duration = Math.max(1, (end - from) / opening * 1150)
      function tick(now: number) {
        const t = Math.min(1, (now - start) / duration)
        show(from + (end - from) * t)
        if (t < 1) {
          frame = requestAnimationFrame(tick)
        } else if (singleLayer !== undefined || index === count - 1) {
          handoff = { at: physical, pose }
          stop()
        } else {
          timer = window.setTimeout(() => open(index + 1, index + 1), 5200)
        }
      }
      frame = requestAnimationFrame(tick)
    }

    const from = singleLayer !== undefined ? first + opening * .52
      : Math.min(first + opening, Math.max(first, pose >= count - 1 + opening ? 0 : pose))
    open(first, from)
  }

  function pause() {
    armed = false
    readerPaused = true
    handoff = { at: physical, pose }
    stop()
  }

  function reset(reenter = false) {
    stop()
    inView = false
    handoff = null
    lastFragment = ''
    if (reenter && !readerPaused) armed = true
  }

  // After playback, native scrolling should continue from the visible layer,
  // even if the reader has watched the whole sequence without scrolling.
  function takeScroll() {
    if (!inView || (!playing && !handoff)) return null
    stop()
    handoff = null
    physical = pose
    return pose
  }

  function sync(raw: number, visible: boolean, fragment: string) {
    const at = Math.max(0, Math.min(count, raw))
    const previous = physical
    physical = at
    if (!visible) {
      if (inView) reset(raw < 0 || raw > count)
      inView = false
      show(at)
      return
    }
    const entered = !inView
    inView = true
    // Fragment alignment, browser chrome and font loading can all shift the page.
    // Only user input takes control of a running presentation.
    if (playing) return
    const moved = Math.abs(at - previous) > .0001
    if (entered || moved || !handoff) show(scrub(at))

    const direct = /^#meeting-layer-([1-5])$/.exec(fragment)
    if (direct) {
      const index = Number(direct[1]) - 1
      if (fragment !== lastFragment && at >= index + opening && at < index + 1) {
        lastFragment = fragment
        window.clearTimeout(timer)
        timer = window.setTimeout(() => play(index), 100)
      }
    } else if (armed && (entered || moved)) {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => play(), 240)
    }
  }

  return { sync, stop, pause, reset, takeScroll }
}
