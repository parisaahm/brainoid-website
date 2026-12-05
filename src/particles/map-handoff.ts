import { sourceCloudArrivals } from '../SourceParticleCloud'
import { SCENE } from '../content'
import { SOURCES } from '../knowledge'
import { clamp, lerp, ramp } from './choreography'
import { type makeCloud, type Point } from './formations'

type Project = (point: Point) => readonly [number, number]
const atRest = { opacity: 1, settling: false }

export function createMapHandoff(track: HTMLElement, cloud: ReturnType<typeof makeCloud>) {
  const section = track.querySelector<HTMLElement>('#how-it-works')
  if (!section) return null
  const chapter = section
  const heading = [...chapter.querySelectorAll('.how-it-heading h2, .how-it-heading-actions')]
  const svgSources = [...chapter.querySelectorAll<SVGSVGElement>('.how-it-figure .how-it-graphic')]
    .map(graphic => ({
      graphic,
      nodes: [...graphic.querySelectorAll<SVGGElement>('[data-source-cloud]')],
      labels: [...heading, ...graphic.querySelectorAll('.how-it-source text, .how-it-map-legend')],
    }))
  const departures: Point[][] = SOURCES.map(() => [])
  const pose = cloud.poses[SCENE.connected]
  const sharedCenter = cloud.anchors[SCENE.connected][2]
  // Sample the existing shared cluster sparsely and retain each point's source colour.
  for (let i = 2; i < cloud.librarySources.length; i += 19) {
    if (cloud.traits[i * 4] !== 2) continue
    const source = cloud.librarySources[i]
    if (departures[source].length < sourceCloudArrivals[source].length) {
      departures[source].push([pose[i * 3], pose[i * 3 + 1], pose[i * 3 + 2]])
    }
  }

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  canvas.className = 'how-handoff-visual'
  canvas.setAttribute('aria-hidden', 'true')
  canvas.hidden = true
  track.append(canvas)

  let start = 0
  let lastHash = location.hash
  let approach: { phase: number; crossedAt?: number } | null = null
  let settling: { time: number; from: number } | null = null

  function clear() {
    if (canvas.hidden) return
    canvas.hidden = true
    chapter.style.removeProperty('--how-handoff-source-opacity')
  }

  return {
    measure(header: number) {
      start = chapter.getBoundingClientRect().top + scrollY - header
    },
    draw(now: number, y: number, width: number, height: number, header: number, enabled: boolean, project: Project) {
      const travel = Math.max(1, (height - header) * .78)
      const progress = clamp(1 + (y - start) / travel)
      const fragmentChanged = lastHash !== location.hash
      lastHash = location.hash
      if (!enabled || fragmentChanged) approach = null
      else if (y < start) {
        approach = y >= start - travel * 1.28 && progress < .92 ? { phase: progress } : null
      } else if (y - start < 4 && approach) {
        // A wheel tick can reach 01 before the split visibly started. Carry the
        // near approach over that jump without pausing or changing scroll input.
        if (approach.crossedAt === undefined || now - approach.crossedAt < 320) {
          settling = { time: now, from: Math.max(.31, approach.phase) }
        }
        approach = null
      } else if (approach) {
        approach.crossedAt ??= now
        if (now - approach.crossedAt >= 320) approach = null
      }
      if (!enabled || progress < 1 || y - start >= 4 || fragmentChanged) settling = null
      const phase = settling ? lerp(settling.from, 1, ramp(now, settling.time, settling.time + 230)) : progress
      if (!enabled || fragmentChanged || phase <= 0 || phase >= 1) {
        settling = null
        clear()
        return atRest
      }

      const visible = svgSources.find(({ graphic }) => graphic.getBoundingClientRect().width > 0)
      if (!visible || visible.nodes.length !== SOURCES.length) {
        clear()
        return atRest
      }
      const dpr = Math.min(devicePixelRatio || 1, 1.5)
      const pixelWidth = Math.round(width * dpr), pixelHeight = Math.round(height * dpr)
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth
        canvas.height = pixelHeight
      }
      canvas.hidden = false
      ctx.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0)
      ctx.clearRect(0, 0, width, height)
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, width, height)
      for (const label of visible.labels) {
        const rect = label.getBoundingClientRect()
        ctx.rect(rect.left - 3, rect.top - 2, rect.width + 6, rect.height + 4)
      }
      ctx.clip('evenodd')
      ctx.lineCap = 'round'
      const visibility = ramp(phase, .015, .28) * (1 - ramp(phase, .78, 1))
      const [centerX, centerY] = project(sharedCenter)

      for (const [source, node] of visible.nodes.entries()) {
        const target = node.getScreenCTM()
        if (!target) continue
        const color = SOURCES[source].color
        const side = source % 2 === 0 ? -1 : 1
        ctx.fillStyle = color
        ctx.strokeStyle = color
        for (const [index, from] of departures[source].entries()) {
          const [x, y] = project(from)
          const [localX, localY] = sourceCloudArrivals[source][index]
          const depth = (index * .618) % 1
          const delay = source * .034 + depth * .13
          const t = ramp(phase, .07 + delay, .83 + delay * .75)
          const arc = Math.sin(Math.PI * t)
          const spread = 1 - .72 * arc
          const originX = lerp(centerX, x, spread), originY = lerp(centerY, y, spread)
          const targetX = target.e + (target.a * localX + target.c * localY) * spread
          const targetY = target.f + (target.b * localX + target.d * localY) * spread
          const bend = Math.min(width * .07, Math.hypot(targetX - originX, targetY - originY) * .15)
          const lift = .42 + depth * .33
          const px = lerp(originX, targetX, t) + arc * bend * side
          const py = lerp(originY, targetY, t) - arc * bend * lift
          if (index % 3 === source % 3 && arc > .11) {
            const tangent = Math.PI * Math.cos(Math.PI * t) * bend
            const dx = targetX - originX + tangent * side, dy = targetY - originY - tangent * lift
            const tail = arc * lerp(3, 8, depth) / Math.max(1, Math.hypot(dx, dy))
            ctx.globalAlpha = visibility * (.20 + depth * .31)
            ctx.lineWidth = .65 + depth * .3
            ctx.beginPath()
            ctx.moveTo(px - dx * tail, py - dy * tail)
            ctx.lineTo(px, py)
            ctx.stroke()
          }
          ctx.globalAlpha = visibility * (.41 + depth * .55)
          ctx.beginPath()
          ctx.arc(px, py, lerp(.52, 1.55, depth), 0, Math.PI * 2)
          ctx.fill()
        }
      }
      ctx.restore()
      const arrival = 1 - ramp(phase, .18, .48) * (1 - ramp(phase, .72, .99))
      chapter.style.setProperty('--how-handoff-source-opacity', arrival.toFixed(3))
      return { opacity: 1 - ramp(phase, .11, .64), settling: settling !== null }
    },
    reset() {
      settling = null
      approach = null
      clear()
    },
    dispose() {
      clear()
      canvas.remove()
    },
  }
}
