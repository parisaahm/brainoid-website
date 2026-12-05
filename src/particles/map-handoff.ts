import { SCENE } from '../content'
import { SOURCES } from '../knowledge'
import { clamp, lerp, ramp } from './choreography'
import { type makeCloud, type Point } from './formations'

type Project = (point: Point) => readonly [number, number]
type Strand = { departure: Point; arrival: readonly [number, number]; depth: number }
const atRest = { opacity: 1, settling: false }
const tau = Math.PI * 2
const strandCount = 192

// The memory field SVG uses this folded surface in its own local coordinates.
function memoryPoint(index: number): Strand['arrival'] {
  const u = (index * .61803398875 % 1) * tau
  const v = (index * .75487766625 % 1) * tau
  const fold = Math.sin(3 * u + v * .49) * .115 + Math.cos(2 * u - v * .87) * .073
  const band = (.32 + fold) * Math.cos(v)
  const x = (.68 + band) * Math.cos(u)
  const y = (.68 + band) * Math.sin(u)
  const z = (.42 + fold) * Math.sin(v) + .135 * Math.sin(2 * u + .3)
  const horizontal = .94 * x - .34 * y
  const along = .34 * x + .94 * y
  return [horizontal * 153 + z * 40, -along * 77 - z * 130 - horizontal * 36]
}

export function createMapHandoff(track: HTMLElement, cloud: ReturnType<typeof makeCloud>) {
  const section = track.querySelector<HTMLElement>('#how-it-works')
  if (!section) return null
  const chapter = section
  const heading = [...chapter.querySelectorAll('.how-it-heading h2, .how-it-heading-actions')]
  const diagrams = [...chapter.querySelectorAll<SVGSVGElement>('.how-it-figure .memory-stream')]
    .map(graphic => ({
      graphic,
      memory: graphic.querySelector<SVGGElement>('[data-memory-field]'),
      labels: [...heading, ...graphic.querySelectorAll('text')],
    }))
  const strands: Strand[][] = SOURCES.map(() => [])
  const pose = cloud.poses[SCENE.connected]
  const sharedCenter = cloud.anchors[SCENE.connected][2]
  // Points from every color share the same landing surface. Color only batches canvas draws.
  let sample = 0
  for (let i = 2; i < cloud.librarySources.length && sample < strandCount; i += 19) {
    if (cloud.traits[i * 4] !== 2) continue
    const source = cloud.librarySources[i]
    const offset = i * 3
    strands[source].push({
      departure: [pose[offset], pose[offset + 1], pose[offset + 2]],
      arrival: memoryPoint(sample),
      depth: cloud.traits[i * 4 + 2],
    })
    sample++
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
        // A wheel tick can reach 01 before the handoff visibly started. Carry the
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

      const visible = diagrams.find(({ graphic }) => graphic.getBoundingClientRect().width > 0)
      const target = visible?.memory?.getScreenCTM()
      if (!visible || !target) {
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
        if (!rect.width || !rect.height) continue
        ctx.rect(rect.left - 3, rect.top - 2, rect.width + 6, rect.height + 4)
      }
      ctx.clip('evenodd')
      ctx.lineCap = 'round'
      const visibility = ramp(phase, .015, .27) * (1 - ramp(phase, .76, 1))
      const [centerX, centerY] = project(sharedCenter)
      const t = ramp(phase, .08, .9)
      const arc = Math.sin(Math.PI * t)
      const pivotX = lerp(centerX, target.e, t)
      const lift = Math.min(height * .075, Math.hypot(target.e - centerX, target.f - centerY) * .13)
      const pivotY = lerp(centerY, target.f, t) - lift * arc
      const axialCompression = 1 - arc * .18
      const rotation = arc * .18
      const cos = Math.cos(rotation)
      const sin = Math.sin(rotation)

      for (const [source, points] of strands.entries()) {
        const color = SOURCES[source].color
        ctx.fillStyle = color
        ctx.strokeStyle = color
        for (const [index, { departure, arrival, depth }] of points.entries()) {
          const [x, y] = project(departure)
          const [localX, localY] = arrival
          const planeX = target.a * localX + target.c * localY
          const planeY = target.b * localX + target.d * localY
          const offsetX = lerp(x - centerX, planeX, t) * axialCompression
          const offsetY = lerp(y - centerY, planeY, t) * axialCompression
          const px = pivotX + cos * offsetX - sin * offsetY
          const py = pivotY + sin * offsetX + cos * offsetY
          if (index % 4 === 0 && arc > .11) {
            const dx = target.e + planeX - x
            const dy = target.f + planeY - y - Math.PI * Math.cos(Math.PI * t) * lift
            const tail = arc * lerp(3, 7, depth) / Math.max(1, Math.hypot(dx, dy))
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
      const memoryOpacity = 1 - ramp(phase, .12, .38) * (1 - ramp(phase, .70, .99))
      chapter.style.setProperty('--how-handoff-source-opacity', memoryOpacity.toFixed(3))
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
