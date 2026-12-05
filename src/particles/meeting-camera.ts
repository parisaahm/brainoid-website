import { ramp } from './choreography'

export function createMeetingBackdrop(section: HTMLElement) {
  let start = 0
  let end = 0
  let header = 0

  function measure(inset: number) {
    const bounds = section.getBoundingClientRect()
    header = inset
    start = bounds.top + window.scrollY - inset
    end = start + bounds.height
  }

  function visibility(y: number, viewport: number) {
    const visibleHeight = Math.max(1, viewport - header)
    const entering = start - visibleHeight
    if (end <= start || y <= entering || y >= end) return 1

    // Give the diagram the entire pinned interval, including a clear margin on either side.
    const fadeDistance = visibleHeight * .72
    const outgoing = 1 - ramp(y, entering, entering + fadeDistance)
    const incoming = ramp(y, end - fadeDistance, end)
    return Math.max(outgoing, incoming)
  }

  return { measure, visibility }
}
